import { Hono } from 'hono';
import { insertLedgerEntry, updateLedgerApproval, fetchPendingLedgers } from '../db/client';
import { determineInitialApprovalStatus, canReviewEntries } from '../core/finance/permissions';
export const ledgersRoute = new Hono();
ledgersRoute.get('/', async (c) => {
    const user = c.get('user');
    if (!canReviewEntries(user.role)) {
        return c.json({ error: 'Forbidden' }, 403);
    }
    const pendingEntries = await fetchPendingLedgers();
    return c.json(pendingEntries);
});
ledgersRoute.post('/', async (c) => {
    const user = c.get('user');
    const body = await c.req.json();
    const approval_status = determineInitialApprovalStatus(user.role);
    const entryToInsert = {
        ...body,
        approval_status,
        created_at: new Date(),
        updated_at: new Date(),
        created_by_user_id: user.userId,
        business_id: user.businessId
    };
    const newEntry = await insertLedgerEntry(entryToInsert);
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
