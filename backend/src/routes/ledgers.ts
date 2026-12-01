import { Hono } from 'hono';
import { insertLedgerEntry, updateLedgerApproval, fetchPendingLedgers, fetchActiveCategory } from '../db/client';
import { determineInitialApprovalStatus, canReviewEntries } from '../core/finance/permissions';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import { createLedgerEntrySchema, CreateLedgerEntryInput } from './ledgers.schema';

export const ledgersRoute = new Hono();

ledgersRoute.get('/', async (c) => {
  const user = c.get('user');
  if (!canReviewEntries(user.role)) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const pendingEntries = await fetchPendingLedgers();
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

ledgersRoute.patch('/:id/review', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json();

  if (!canReviewEntries(user.role)) {
    return c.json({ error: 'Forbidden: Insufficient privileges' }, 403);
  }

  const status = body.status;
  if (status !== 'approved' && status !== 'rejected') {
    return c.json({ error: 'Invalid status' }, 400);
  }

  const updatedEntry = await updateLedgerApproval(id, status, user.userId);

  return c.json(updatedEntry);
});
