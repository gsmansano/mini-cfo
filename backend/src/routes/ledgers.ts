import { Context, Hono, Next } from 'hono';
import { z } from 'zod';
import {
  insertEntryGroup,
  fetchEntryGroup,
  fetchPendingGroups,
  fetchLedgerPage,
  fetchOwnRecentGroups,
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
import { centsToDecimal, itemPaymentMethod, samePayments } from '../core/finance/entry_group';
import { storedFeeCents } from '../core/finance/card_fees';
import { checkCategories, checkTotals, type Failure } from './entry_checks';
import { checkPaymentCards, forRole, priceEntryPayments } from './card_checks';
import { createScheduledEntry, scheduleFailure } from './scheduled_entries';
import { lockPendingPlan, markOccurrenceEdited } from '../db/series';
import { serverToday } from '../utils/today';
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

const forbidden = () => createError('FORBIDDEN', 'Only the owner can do this');
const entryNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Entry not found') });

const isGroupId = (id: string | undefined): id is string => z.guid().safeParse(id).success;

const ownerOnly = async (c: Context, next: Next) => {
  if (!canReviewEntries(c.get('user').role)) {
    return c.json(forbidden(), 403);
  }
  await next();
};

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
  return group ? c.json(forRole(c.get('user').role, group)) : c.json(entryNotFound().body, 404);
}

const toFields = (input: CreateEntryGroupInput | UpdateEntryGroupInput) => ({
  description: input.description,
  entryType: input.entry_type,
  competenceDate: input.competence_date,
  paymentDate: input.payment_date ?? null,
  itemPaymentMethod: itemPaymentMethod(input.payments),
});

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
  const groups = await fetchOwnRecentGroups(user.businessId, user.userId, limit);
  return c.json(groups.map((group) => forRole(user.role, group)));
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
  if (input.schedule) {
    const failure = scheduleFailure(user, input, input.schedule);
    if (failure) {
      return c.json(failure.body, failure.status);
    }
  }
  const categories = await checkCategories(user.businessId, input.entry_type, input.items);
  if (!categories.ok) {
    return c.json(categories.failure.body, categories.failure.status);
  }
  const cards = await checkPaymentCards(user.businessId, input.entry_type, input.payments);
  if (cards) {
    return c.json(cards.body, cards.status);
  }
  const priced = await priceEntryPayments(user.businessId, input.entry_type, input.payments);
  if (!priced.ok) {
    return c.json(priced.failure.body, priced.failure.status);
  }

  if (input.schedule) {
    const first = await createScheduledEntry(user, input, input.schedule, categories.types, serverToday());
    return c.json(forRole(user.role, first), 201);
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
    payments: priced.payments,
  });
  return c.json(forRole(user.role, created), 201);
});

ledgersRoute.patch('/:id/review', ownerOnly, validateBody(reviewEntryGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as ReviewEntryGroupInput;

  const id = c.req.param('id');
  const plan = isGroupId(id) ? await lockPendingPlan(user.businessId, id, input.updated_at) : null;
  if (plan && isGroupId(id)) {
    if (!plan.versionMatches) {
      return c.json(
        createError('CONFLICT', 'Entry changed since it was loaded', {
          approval_status: 'pending',
          updated_at: plan.updatedAt,
        }),
        409
      );
    }
    for (const groupId of plan.groupIds) {
      await reviewEntryGroup({ businessId: user.businessId, groupId, userId: user.userId }, input.status);
    }
    return respondWithGroup(c, { businessId: user.businessId, groupId: id, userId: user.userId });
  }

  const check = await checkGroupChange(id, user, input.updated_at, true);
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

  const categories = await checkCategories(
    user.businessId,
    input.entry_type,
    input.items,
    check.locked.rows.map((row) => row.category_id)
  );
  if (!categories.ok) {
    return c.json(categories.failure.body, categories.failure.status);
  }

  const cards = await checkPaymentCards(
    user.businessId,
    input.entry_type,
    input.payments,
    check.locked.payments.map((payment) => payment.saved_card_id)
  );
  if (cards) {
    return c.json(cards.body, cards.status);
  }

  const lockedPayments = check.locked.payments.map((payment) => ({ ...payment, amount: Number(payment.amount) }));
  let payments = null;
  if (!samePayments(lockedPayments, input.payments)) {
    const priced = await priceEntryPayments(user.businessId, input.entry_type, input.payments, {
      createdAt: check.locked.createdAt,
      lines: check.locked.payments,
    });
    if (!priced.ok) {
      return c.json(priced.failure.body, priced.failure.status);
    }
    const oldFee = storedFeeCents(check.locked.payments);
    if (user.role === 'owner' && priced.feeCents !== oldFee && !input.confirm_fee_change) {
      return c.json(
        createError('CONFLICT', 'The card fee would change', {
          reason: 'fee_change',
          old_fee: centsToDecimal(oldFee),
          new_fee: centsToDecimal(priced.feeCents),
        }),
        409
      );
    }
    payments = priced.payments;
  }
  await replaceEntryGroup(check.target, check.locked, {
    fields: toFields(input),
    items: input.items.map((item, index) => ({
      id: item.id?.toLowerCase(),
      categoryId: item.category_id,
      amount: item.amount.toFixed(2),
      expenseType: categories.types[index],
    })),
    payments,
  });
  if (user.role === 'owner') {
    await markOccurrenceEdited(user.businessId, check.target.groupId);
  }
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
