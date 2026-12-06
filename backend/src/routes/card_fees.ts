import { Context, Hono } from 'hono';
import { z } from 'zod';
import {
  fetchFeeChanges,
  fetchFeeSettings,
  fetchLiveFeeTables,
  insertFeeTable,
  lockFeeSettings,
  lockFeeTable,
  saveFeeSettings,
  softDeleteFeeTable,
  updateFeeTable,
} from '../db/card_fees';
import { isUniqueViolation } from '../db/categories';
import { collapseSpaces } from '../core/finance/categories';
import { COPIED_TABLE_NAME, interpolateCreditRates, typedCreditRates } from '../core/finance/card_fees';
import { ownerOnly } from '../middleware/owner';
import { validateBody, validateQuery } from '../middleware/validate';
import { createError } from '../utils/errors';
import type { Failure } from './entry_checks';
import { versionOnlySchema, type VersionOnlyInput } from './categories.schema';
import {
  feeChangesQuerySchema,
  feeModeSchema,
  feeTableSchema,
  simpleRatesSchema,
  updateFeeTableSchema,
  type FeeChangesQuery,
  type FeeModeInput,
  type FeeTableBody,
  type SimpleRatesInput,
  type UpdateFeeTableInput,
} from './card_fees.schema';

export const cardFeesRoute = new Hono();

const SIMPLE_TABLE_NAME = 'Simples';

const isId = (id: string | undefined): id is string => z.guid().safeParse(id).success;

const fail = (c: Context, failure: Failure) => c.json(failure.body, failure.status);

const tableNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Fee table not found') });
const nameTaken = (): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'A fee table with this name already exists', { field: 'name', reason: 'name_taken' }),
});
const changed = (updatedAt: Date | null): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'Card fee settings changed since they were loaded', {
    reason: 'changed',
    updated_at: updatedAt,
  }),
});
const noRates = (): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'Enter the card fees before turning this mode on', { field: 'mode', reason: 'no_rates' }),
});

async function settingsView(businessId: string, role: string) {
  const [settings, tables] = await Promise.all([fetchFeeSettings(businessId), fetchLiveFeeTables(businessId)]);
  const mode = settings?.mode ?? 'off';
  const defaultTableId = settings?.default_fee_table_id ?? null;
  if (role !== 'owner') {
    return {
      mode,
      default_fee_table_id: defaultTableId,
      tables: mode === 'full' ? tables.filter((table) => table.kind === 'full').map(({ id, name }) => ({ id, name })) : [],
    };
  }
  return { mode, default_fee_table_id: defaultTableId, updated_at: settings?.updated_at ?? null, tables };
}

async function respondWithSettings(c: Context, status: 200 | 201 = 200) {
  const user = c.get('user');
  return c.json(await settingsView(user.businessId, user.role), status);
}

const isSecondSimpleTable = (error: unknown) =>
  (error as { constraint?: string }).constraint === 'uq_card_fee_tables_one_live_simple';

async function withNameCheck(c: Context, write: () => Promise<Response>): Promise<Response> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error) && isSecondSimpleTable(error)) {
      return fail(c, changed(null));
    }
    if (isUniqueViolation(error)) {
      return fail(c, nameTaken());
    }
    throw error;
  }
}

async function lockFullTable(
  businessId: string,
  id: string | undefined,
  version: string
): Promise<{ ok: true; id: string } | { ok: false; failure: Failure }> {
  const locked = isId(id) ? await lockFeeTable(businessId, id, version) : null;
  if (!locked || locked.row.deleted_at || locked.row.kind !== 'full') {
    return { ok: false, failure: tableNotFound() };
  }
  if (!locked.versionMatches) {
    return { ok: false, failure: changed(locked.row.updated_at) };
  }
  return { ok: true, id: locked.row.id };
}

cardFeesRoute.get('/', async (c) => respondWithSettings(c));

cardFeesRoute.get('/changes', ownerOnly, validateQuery(feeChangesQuerySchema), async (c) => {
  const { limit } = c.get('validatedQuery') as FeeChangesQuery;
  return c.json(await fetchFeeChanges(c.get('user').businessId, limit));
});

cardFeesRoute.put('/simple', ownerOnly, validateBody(simpleRatesSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as SimpleRatesInput;
  const tables = await fetchLiveFeeTables(user.businessId);
  const simple = tables.find((table) => table.kind === 'simple');
  if (simple) {
    const locked = input.updated_at ? await lockFeeTable(user.businessId, simple.id, input.updated_at) : null;
    if (!locked || locked.row.deleted_at || !locked.versionMatches) {
      return fail(c, changed(locked?.row.updated_at ?? simple.updated_at));
    }
  } else if (input.updated_at) {
    return fail(c, changed(null));
  }
  const rates = {
    debitRate: input.debit_rate,
    creditRates: interpolateCreditRates(input.credit_1x_rate, input.credit_12x_rate),
  };

  return withNameCheck(c, async () => {
    if (simple) {
      await updateFeeTable(user.businessId, simple.id, user.userId, { name: simple.name, ...rates });
    } else {
      await insertFeeTable(user.businessId, user.userId, { name: SIMPLE_TABLE_NAME, kind: 'simple', ...rates });
    }
    return respondWithSettings(c);
  });
});

cardFeesRoute.post('/tables', ownerOnly, validateBody(feeTableSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as FeeTableBody;
  return withNameCheck(c, async () => {
    await insertFeeTable(user.businessId, user.userId, {
      name: collapseSpaces(input.name),
      kind: 'full',
      debitRate: input.debit_rate,
      creditRates: typedCreditRates(input.credit_rates),
    });
    return respondWithSettings(c, 201);
  });
});

cardFeesRoute.patch('/tables/:id', ownerOnly, validateBody(updateFeeTableSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as UpdateFeeTableInput;
  const locked = await lockFullTable(user.businessId, c.req.param('id'), input.updated_at);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  return withNameCheck(c, async () => {
    await updateFeeTable(user.businessId, locked.id, user.userId, {
      name: collapseSpaces(input.name),
      debitRate: input.debit_rate,
      creditRates: typedCreditRates(input.credit_rates),
    });
    return respondWithSettings(c);
  });
});

cardFeesRoute.delete('/tables/:id', ownerOnly, validateBody(versionOnlySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as VersionOnlyInput;
  const locked = await lockFullTable(user.businessId, c.req.param('id'), input.updated_at);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  const [settings, tables] = await Promise.all([fetchFeeSettings(user.businessId), fetchLiveFeeTables(user.businessId)]);
  const others = tables.filter((table) => table.kind === 'full' && table.id !== locked.id);
  if (settings?.mode === 'full' && others.length === 0) {
    return fail(c, {
      status: 409,
      body: createError('CONFLICT', 'The last fee table cannot be deleted while fees are on', { reason: 'last_table' }),
    });
  }

  await softDeleteFeeTable(user.businessId, locked.id, user.userId);
  if (settings && settings.default_fee_table_id === locked.id) {
    await saveFeeSettings(user.businessId, user.userId, settings.mode, others[0]?.id ?? null);
  }
  return respondWithSettings(c);
});

cardFeesRoute.put('/mode', ownerOnly, validateBody(feeModeSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as FeeModeInput;
  if (!(await lockFeeSettings(user.businessId, input.updated_at))) {
    const current = await fetchFeeSettings(user.businessId);
    return fail(c, changed(current?.updated_at ?? null));
  }
  const [settings, tables] = await Promise.all([fetchFeeSettings(user.businessId), fetchLiveFeeTables(user.businessId)]);
  const simple = tables.find((table) => table.kind === 'simple');
  let defaultTableId = settings?.default_fee_table_id ?? null;

  if (input.mode === 'simple' && !simple) {
    return fail(c, noRates());
  }

  if (input.mode === 'full') {
    let fullIds = tables.filter((table) => table.kind === 'full').map((table) => table.id);
    const requested = input.default_fee_table_id?.toLowerCase() ?? null;
    if (requested && !fullIds.includes(requested)) {
      return fail(c, {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Fee table not found', {
          field: 'default_fee_table_id',
          reason: 'table_not_found',
        }),
      });
    }
    if (fullIds.length === 0) {
      if (!simple) {
        return fail(c, noRates());
      }
      const copiedId = await insertFeeTable(user.businessId, user.userId, {
        name: COPIED_TABLE_NAME,
        kind: 'full',
        debitRate: simple.debit_rate,
        creditRates: simple.credit_rates,
      });
      fullIds = [copiedId];
    }
    if (simple) {
      await softDeleteFeeTable(user.businessId, simple.id, user.userId);
    }
    defaultTableId = requested ?? (defaultTableId && fullIds.includes(defaultTableId) ? defaultTableId : fullIds[0]);
  }

  await saveFeeSettings(user.businessId, user.userId, input.mode, defaultTableId);
  return respondWithSettings(c);
});
