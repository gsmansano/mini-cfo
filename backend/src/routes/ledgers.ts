import { Context, Hono, Next } from 'hono';
import { z } from 'zod';
import {
  insertLedgerEntry,
  fetchPendingLedgers,
  fetchLedgerPage,
  fetchActiveCategory,
  reviewPendingLedger,
  fetchLedgerEntryState,
  fetchOwnRecentEntries,
  countPossibleDuplicates,
  fetchEntryForChange,
  updateLedgerEntry,
  softDeleteLedgerEntry,
  EntryForChange,
  EditableEntryColumn,
} from '../db/client';
import { determineInitialApprovalStatus, canReviewEntries, entryChangeAccess } from '../core/finance/permissions';
import { validateBody, validateQuery } from '../middleware/validate';
import { createError } from '../utils/errors';
import {
  createLedgerEntrySchema,
  CreateLedgerEntryInput,
  reviewLedgerEntrySchema,
  ReviewLedgerEntryInput,
  updateLedgerEntrySchema,
  UpdateLedgerEntryInput,
  deleteLedgerEntrySchema,
  DeleteLedgerEntryInput,
  recentEntriesQuerySchema,
  RecentEntriesQuery,
  duplicateCheckQuerySchema,
  DuplicateCheckQuery,
  ledgerListQuerySchema,
  LedgerListQuery,
} from './ledgers.schema';

export const ledgersRoute = new Hono();

const forbidden = () => createError('FORBIDDEN', 'Only the owner can do this');
const entryNotFound = () => createError('NOT_FOUND', 'Entry not found');

const isEntryId = (id: string | undefined): id is string => z.guid().safeParse(id).success;

type ChangeCheck =
  | { ok: true; entry: EntryForChange }
  | { ok: false; status: 403 | 404 | 409; body: ReturnType<typeof createError> };

async function checkEntryChange(
  id: string | undefined,
  user: { userId: string; role: string; businessId: string }
): Promise<ChangeCheck> {
  if (!isEntryId(id)) {
    return { ok: false, status: 404, body: entryNotFound() };
  }
  const entry = await fetchEntryForChange(id, user.businessId);
  if (!entry) {
    return { ok: false, status: 404, body: entryNotFound() };
  }
  const access = entryChangeAccess(user.role, user.userId, entry);
  if (access === 'not_found') {
    return { ok: false, status: 404, body: entryNotFound() };
  }
  if (access === 'forbidden') {
    return { ok: false, status: 403, body: createError('FORBIDDEN', 'You cannot change this entry') };
  }
  if (access === 'locked') {
    return {
      ok: false,
      status: 409,
      body: createError('CONFLICT', 'Entry was already reviewed', { approval_status: entry.approval_status }),
    };
  }
  return { ok: true, entry };
}

async function versionConflict(id: string, businessId: string) {
  const current = await fetchLedgerEntryState(id, businessId);
  if (!current) {
    return { status: 404 as const, body: entryNotFound() };
  }
  return {
    status: 409 as const,
    body: createError('CONFLICT', 'Entry changed since it was loaded', {
      approval_status: current.approval_status,
      updated_at: current.updated_at,
    }),
  };
}

const ownerOnly = async (c: Context, next: Next) => {
  if (!canReviewEntries(c.get('user').role)) {
    return c.json(forbidden(), 403);
  }
  await next();
};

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
    includeDeleted: query.include_deleted,
  });
  return c.json(page);
});

ledgersRoute.get('/pending', ownerOnly, async (c) => {
  const pendingEntries = await fetchPendingLedgers(c.get('user').businessId);
  return c.json(pendingEntries);
});

ledgersRoute.get('/mine', validateQuery(recentEntriesQuerySchema), async (c) => {
  const user = c.get('user');
  const { limit } = c.get('validatedQuery') as RecentEntriesQuery;
  const entries = await fetchOwnRecentEntries(user.businessId, user.userId, limit);
  return c.json(entries);
});

ledgersRoute.get('/duplicates', validateQuery(duplicateCheckQuerySchema), async (c) => {
  const user = c.get('user');
  const query = c.get('validatedQuery') as DuplicateCheckQuery;
  const count = await countPossibleDuplicates({
    businessId: user.businessId,
    onlyCreatedBy: user.role === 'owner' ? null : user.userId,
    amount: query.amount.toFixed(2),
    entryType: query.entry_type,
    competenceDate: query.competence_date,
    categoryId: query.category_id,
    description: query.description,
  });
  return c.json({ count });
});

ledgersRoute.post('/', validateBody(createLedgerEntrySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as CreateLedgerEntryInput;

  const category = await fetchActiveCategory(input.category_id, user.businessId);
  if (!category) {
    return c.json(
      createError('VALIDATION_ERROR', 'Category not found or not active', { field: 'category_id' }),
      400
    );
  }
  if (category.direction !== input.entry_type) {
    return c.json(
      createError('VALIDATION_ERROR', 'Entry type does not match the category direction', {
        field: 'entry_type',
        expected: category.direction,
      }),
      400
    );
  }

  const newEntry = await insertLedgerEntry({
    business_id: user.businessId,
    category_id: input.category_id,
    description: input.description,
    amount: input.amount.toFixed(2),
    entry_type: input.entry_type,
    payment_method: input.payment_method,
    competence_date: input.competence_date,
    payment_date: input.payment_date ?? null,
    approval_status: determineInitialApprovalStatus(user.role),
    created_by_user_id: user.userId,
  });

  return c.json(newEntry, 201);
});

ledgersRoute.patch(
  '/:id/review',
  ownerOnly,
  validateBody(reviewLedgerEntrySchema),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id') ?? '';
    const input = c.get('validatedBody') as ReviewLedgerEntryInput;
    const notFound = createError('NOT_FOUND', 'Entry not found');

    if (!z.guid().safeParse(id).success) {
      return c.json(notFound, 404);
    }

    const reviewed = await reviewPendingLedger({
      id,
      businessId: user.businessId,
      status: input.status,
      version: input.updated_at,
      reviewerId: user.userId,
    });
    if (reviewed) {
      return c.json(reviewed);
    }

    const current = await fetchLedgerEntryState(id, user.businessId);
    if (!current) {
      return c.json(notFound, 404);
    }

    const message =
      current.approval_status === 'pending'
        ? 'Entry changed since it was loaded'
        : 'Entry was already reviewed';
    return c.json(
      createError('CONFLICT', message, {
        approval_status: current.approval_status,
        updated_at: current.updated_at,
      }),
      409
    );
  }
);

ledgersRoute.patch('/:id', validateBody(updateLedgerEntrySchema), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const input = c.get('validatedBody') as UpdateLedgerEntryInput;

  const check = await checkEntryChange(id, user);
  if (!check.ok) {
    return c.json(check.body, check.status);
  }

  const categoryId = input.category_id ?? check.entry.category_id;
  const entryType = input.entry_type ?? check.entry.entry_type;
  if (input.category_id !== undefined || input.entry_type !== undefined) {
    const category = await fetchActiveCategory(categoryId, user.businessId);
    if (!category) {
      return c.json(
        createError('VALIDATION_ERROR', 'Category not found or not active', { field: 'category_id' }),
        400
      );
    }
    if (category.direction !== entryType) {
      return c.json(
        createError('VALIDATION_ERROR', 'Entry type does not match the category direction', {
          field: 'entry_type',
          expected: category.direction,
        }),
        400
      );
    }
  }

  const changes: Partial<Record<EditableEntryColumn, string | null>> = {};
  if (input.category_id !== undefined) changes.category_id = input.category_id;
  if (input.description !== undefined) changes.description = input.description;
  if (input.amount !== undefined) changes.amount = input.amount.toFixed(2);
  if (input.entry_type !== undefined) changes.entry_type = input.entry_type;
  if (input.payment_method !== undefined) changes.payment_method = input.payment_method;
  if (input.competence_date !== undefined) changes.competence_date = input.competence_date;
  if (input.payment_date !== undefined) changes.payment_date = input.payment_date;

  const updated = await updateLedgerEntry(
    {
      id: id as string,
      businessId: user.businessId,
      userId: user.userId,
      version: input.updated_at,
      onlyOwnPending: user.role !== 'owner',
    },
    changes
  );
  if (updated) {
    return c.json(updated);
  }
  const conflict = await versionConflict(id as string, user.businessId);
  return c.json(conflict.body, conflict.status);
});

ledgersRoute.delete('/:id', validateBody(deleteLedgerEntrySchema), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const input = c.get('validatedBody') as DeleteLedgerEntryInput;

  const check = await checkEntryChange(id, user);
  if (!check.ok) {
    return c.json(check.body, check.status);
  }

  const deleted = await softDeleteLedgerEntry({
    id: id as string,
    businessId: user.businessId,
    userId: user.userId,
    version: input.updated_at,
    onlyOwnPending: user.role !== 'owner',
  });
  if (deleted) {
    return c.json(deleted);
  }
  const conflict = await versionConflict(id as string, user.businessId);
  return c.json(conflict.body, conflict.status);
});
