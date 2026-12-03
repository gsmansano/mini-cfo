import { Context, Hono, Next } from 'hono';
import { z } from 'zod';
import {
  insertEntryGroup,
  fetchEntryGroup,
  fetchPendingGroups,
  fetchLedgerPage,
  fetchOwnRecentGroups,
  fetchActiveCategories,
  countDuplicateGroups,
  lockEntryGroup,
  reviewEntryGroup,
  replaceEntryGroup,
  softDeleteEntryGroup,
  setEntryGroupPaymentDate,
  GroupTarget,
  LockedGroup,
} from '../db/entry_groups';
import { determineInitialApprovalStatus, canReviewEntries, entryChangeAccess } from '../core/finance/permissions';
import {
  centsToDecimal,
  itemPaymentMethod,
  paymentsMatchItems,
  resolveExpenseTypes,
  samePayments,
  sumCents,
  type ExpenseType,
  type TypedItem,
} from '../core/finance/entry_group';
import { validateBody, validateQuery } from '../middleware/validate';
import { createError } from '../utils/errors';
import {
  createEntryGroupSchema,
  CreateEntryGroupInput,
  updateEntryGroupSchema,
  UpdateEntryGroupInput,
  reviewEntryGroupSchema,
  ReviewEntryGroupInput,
  deleteEntryGroupSchema,
  DeleteEntryGroupInput,
  entryPaymentDateSchema,
  EntryPaymentDateInput,
  recentEntriesQuerySchema,
  RecentEntriesQuery,
  duplicateCheckSchema,
  DuplicateCheckInput,
  ledgerListQuerySchema,
  LedgerListQuery,
} from './ledgers.schema';

export const ledgersRoute = new Hono();

type User = { userId: string; role: string; businessId: string };
type Failure = { status: 400 | 403 | 404 | 409; body: ReturnType<typeof createError> };

const forbidden = () => createError('FORBIDDEN', 'Only the owner can do this');
const entryNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Entry not found') });

const isGroupId = (id: string | undefined): id is string => z.guid().safeParse(id).success;

const ownerOnly = async (c: Context, next: Next) => {
  if (!canReviewEntries(c.get('user').role)) {
    return c.json(forbidden(), 403);
  }
  await next();
};

type ItemTypes = { ok: true; types: (ExpenseType | null)[] } | { ok: false; failure: Failure };

async function checkCategories(
  businessId: string,
  entryType: 'inflow' | 'outflow',
  items: TypedItem[]
): Promise<ItemTypes> {
  const wanted = [...new Set(items.map((item) => item.category_id.toLowerCase()))];
  const found = await fetchActiveCategories(businessId, wanted);
  if (found.length !== wanted.length) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Category not found or not active', { field: 'items' }),
      },
    };
  }
  if (found.some((category) => category.direction !== entryType)) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Entry type does not match the category direction', {
          field: 'entry_type',
        }),
      },
    };
  }
  const categoryTypes = new Map(found.map((category) => [category.id.toLowerCase(), category.expense_type]));
  const types = resolveExpenseTypes(entryType, items, categoryTypes);
  if (!types) {
    return {
      ok: false,
      failure: {
        status: 400,
        body: createError('VALIDATION_ERROR', 'Only expense items carry an expense type', { field: 'items' }),
      },
    };
  }
  return { ok: true, types };
}

function checkTotals(input: { items: { amount: number }[]; payments: { payment_method: string; amount: number }[] }): Failure | null {
  if (paymentsMatchItems(input.items, input.payments)) {
    return null;
  }
  return {
    status: 400,
    body: createError('VALIDATION_ERROR', 'Payments must add up to the items total', {
      field: 'payments',
      items_total: centsToDecimal(sumCents(input.items)),
      payments_total: centsToDecimal(sumCents(input.payments)),
    }),
  };
}

async function checkGroupChange(
  id: string | undefined,
  user: User,
  version: string,
  mustBePending = false
): Promise<{ ok: true; locked: LockedGroup; target: GroupTarget } | { ok: false; failure: Failure }> {
  if (!isGroupId(id)) {
    return { ok: false, failure: entryNotFound() };
  }
  const locked = await lockEntryGroup(user.businessId, id, version);
  if (!locked) {
    return { ok: false, failure: entryNotFound() };
  }
  const access = entryChangeAccess(user.role, user.userId, {
    created_by_user_id: locked.createdByUserId,
    approval_status: locked.approvalStatus,
  });
  if (access === 'not_found') {
    return { ok: false, failure: entryNotFound() };
  }
  if (access === 'forbidden') {
    return { ok: false, failure: { status: 403, body: createError('FORBIDDEN', 'You cannot change this entry') } };
  }
  if (access === 'locked' || (mustBePending && locked.approvalStatus !== 'pending')) {
    return {
      ok: false,
      failure: {
        status: 409,
        body: createError('CONFLICT', 'Entry was already reviewed', {
          approval_status: locked.approvalStatus,
          updated_at: locked.updatedAt,
        }),
      },
    };
  }
  if (!locked.versionMatches) {
    return {
      ok: false,
      failure: {
        status: 409,
        body: createError('CONFLICT', 'Entry changed since it was loaded', {
          approval_status: locked.approvalStatus,
          updated_at: locked.updatedAt,
        }),
      },
    };
  }
  return { ok: true, locked, target: { businessId: user.businessId, groupId: id, userId: user.userId } };
}

async function respondWithGroup(c: Context, target: GroupTarget) {
  const group = await fetchEntryGroup(target.businessId, target.groupId);
  return group ? c.json(group) : c.json(entryNotFound().body, 404);
}

const toFields = (input: CreateEntryGroupInput | UpdateEntryGroupInput) => ({
  description: input.description,
  entryType: input.entry_type,
  competenceDate: input.competence_date,
  paymentDate: input.payment_date ?? null,
  itemPaymentMethod: itemPaymentMethod(input.payments),
});

const toPayments = (payments: { payment_method: string; amount: number }[]) =>
  payments.map((payment) => ({ paymentMethod: payment.payment_method, amount: payment.amount.toFixed(2) }));

ledgersRoute.get('/', ownerOnly, validateQuery(ledgerListQuerySchema), async (c) => {
  const user = c.get('user');
  const query = c.get('validatedQuery') as LedgerListQuery;
  const page = await fetchLedgerPage({
    businessId: user.businessId,
    limit: query.limit,
    offset: query.offset,
    from: query.from ?? null,
    to: query.to ?? null,
    text: query.q ?? null,
    categoryId: query.category_id ?? null,
    entryType: query.entry_type ?? null,
    status: query.status ?? null,
    payment: query.payment ?? null,
    order: query.order,
    includeDeleted: query.include_deleted,
  });
  return c.json(page);
});

ledgersRoute.get('/pending', ownerOnly, async (c) => {
  return c.json(await fetchPendingGroups(c.get('user').businessId));
});

ledgersRoute.get('/mine', validateQuery(recentEntriesQuerySchema), async (c) => {
  const user = c.get('user');
  const { limit } = c.get('validatedQuery') as RecentEntriesQuery;
  return c.json(await fetchOwnRecentGroups(user.businessId, user.userId, limit));
});

ledgersRoute.post('/duplicates', validateBody(duplicateCheckSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as DuplicateCheckInput;
  const count = await countDuplicateGroups({
    businessId: user.businessId,
    onlyCreatedBy: user.role === 'owner' ? null : user.userId,
    entryType: input.entry_type,
    competenceDate: input.competence_date,
    description: input.description,
    items: input.items.map((item) => ({ categoryId: item.category_id, amount: item.amount.toFixed(2) })),
  });
  return c.json({ count });
});

ledgersRoute.post('/', validateBody(createEntryGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as CreateEntryGroupInput;

  const totals = checkTotals(input);
  if (totals) {
    return c.json(totals.body, totals.status);
  }
  const categories = await checkCategories(user.businessId, input.entry_type, input.items);
  if (!categories.ok) {
    return c.json(categories.failure.body, categories.failure.status);
  }

  const created = await insertEntryGroup({
    businessId: user.businessId,
    userId: user.userId,
    approvalStatus: determineInitialApprovalStatus(user.role),
    fields: toFields(input),
    items: input.items.map((item, index) => ({
      categoryId: item.category_id,
      amount: item.amount.toFixed(2),
      expenseType: categories.types[index],
    })),
    payments: toPayments(input.payments),
  });
  return c.json(created, 201);
});

ledgersRoute.patch('/:id/review', ownerOnly, validateBody(reviewEntryGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as ReviewEntryGroupInput;

  const check = await checkGroupChange(c.req.param('id'), user, input.updated_at, true);
  if (!check.ok) {
    return c.json(check.failure.body, check.failure.status);
  }

  await reviewEntryGroup(check.target, input.status);
  return respondWithGroup(c, check.target);
});

ledgersRoute.patch('/:id/payment', validateBody(entryPaymentDateSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as EntryPaymentDateInput;

  const check = await checkGroupChange(c.req.param('id'), user, input.updated_at);
  if (!check.ok) {
    return c.json(check.failure.body, check.failure.status);
  }

  await setEntryGroupPaymentDate(check.target, input.payment_date);
  return respondWithGroup(c, check.target);
});

ledgersRoute.patch('/:id', validateBody(updateEntryGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as UpdateEntryGroupInput;

  const totals = checkTotals(input);
  if (totals) {
    return c.json(totals.body, totals.status);
  }

  const check = await checkGroupChange(c.req.param('id'), user, input.updated_at);
  if (!check.ok) {
    return c.json(check.failure.body, check.failure.status);
  }

  const groupRowIds = new Set(check.locked.rows.map((row) => row.id.toLowerCase()));
  if (input.items.some((item) => item.id && !groupRowIds.has(item.id.toLowerCase()))) {
    return c.json(
      createError('VALIDATION_ERROR', 'An item does not belong to this entry', { field: 'items' }),
      400
    );
  }

  const categories = await checkCategories(user.businessId, input.entry_type, input.items);
  if (!categories.ok) {
    return c.json(categories.failure.body, categories.failure.status);
  }

  const lockedPayments = check.locked.payments.map((payment) => ({
    payment_method: payment.payment_method,
    amount: Number(payment.amount),
  }));
  await replaceEntryGroup(check.target, check.locked, {
    fields: toFields(input),
    items: input.items.map((item, index) => ({
      id: item.id?.toLowerCase(),
      categoryId: item.category_id,
      amount: item.amount.toFixed(2),
      expenseType: categories.types[index],
    })),
    payments: samePayments(lockedPayments, input.payments) ? null : toPayments(input.payments),
  });
  return respondWithGroup(c, check.target);
});

ledgersRoute.delete('/:id', validateBody(deleteEntryGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as DeleteEntryGroupInput;

  const check = await checkGroupChange(c.req.param('id'), user, input.updated_at);
  if (!check.ok) {
    return c.json(check.failure.body, check.failure.status);
  }

  await softDeleteEntryGroup(check.target);
  return c.json({ entry_group_id: check.target.groupId, deleted: true });
});
