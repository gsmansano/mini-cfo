import { Hono } from 'hono';
import { z } from 'zod';
import {
  insertLedgerEntry,
  fetchPendingLedgers,
  fetchActiveCategory,
  reviewPendingLedger,
  fetchLedgerEntryState,
} from '../db/client';
import { determineInitialApprovalStatus, canReviewEntries } from '../core/finance/permissions';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import {
  createLedgerEntrySchema,
  CreateLedgerEntryInput,
  reviewLedgerEntrySchema,
  ReviewLedgerEntryInput,
} from './ledgers.schema';

export const ledgersRoute = new Hono();

const forbidden = () => createError('FORBIDDEN', 'Only the owner can do this');

ledgersRoute.get('/', async (c) => {
  const user = c.get('user');
  if (!canReviewEntries(user.role)) {
    return c.json(forbidden(), 403);
  }
  const pendingEntries = await fetchPendingLedgers(user.businessId);
  return c.json(pendingEntries);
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
  async (c, next) => {
    if (!canReviewEntries(c.get('user').role)) {
      return c.json(forbidden(), 403);
    }
    await next();
  },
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
