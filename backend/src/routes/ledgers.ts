import { Hono } from 'hono';
import { insertLedgerEntry, updateLedgerApproval, fetchPendingLedgers } from '../db/client';
import { determineInitialApprovalStatus, canReviewEntries } from '../core/finance/permissions';

export const ledgersRoute = new Hono();

ledgersRoute.get('/', async (c) => {
  const role = c.req.header('X-User-Role');
  if (!canReviewEntries(role)) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  const pendingEntries = await fetchPendingLedgers();
  return c.json(pendingEntries);
});

ledgersRoute.post('/', async (c) => {
  const role = c.req.header('X-User-Role');
  const body = await c.req.json();
  
  const approval_status = determineInitialApprovalStatus(role);
  
  const entryToInsert = {
    ...body,
    approval_status,
    created_at: new Date(),
    updated_at: new Date()
  };

  const newEntry = await insertLedgerEntry(entryToInsert);
  
  return c.json(newEntry, 201);
});

ledgersRoute.patch('/:id/review', async (c) => {
  const role = c.req.header('X-User-Role');
  const userId = c.req.header('X-User-Id') || 'system';
  const id = c.req.param('id');
  const body = await c.req.json();

  if (!canReviewEntries(role)) {
    return c.json({ error: 'Forbidden: Insufficient privileges' }, 403);
  }

  const status = body.status;
  if (status !== 'approved' && status !== 'rejected') {
    return c.json({ error: 'Invalid status' }, 400);
  }

  const updatedEntry = await updateLedgerApproval(id, status, userId);

  return c.json(updatedEntry);
});
