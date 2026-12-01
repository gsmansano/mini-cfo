import { describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/client', () => ({
  fetchLedgerEntries: vi.fn().mockResolvedValue([]),
  fetchCalendarExceptions: vi.fn().mockResolvedValue([]),
}));

import { fetchCalendarExceptions, fetchLedgerEntries } from '../db/client';
import { metricsRoute } from './metrics';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';

function get(role: string) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('user', { userId: '22222222-bbbb-2222-bbbb-222222222222', role, businessId: BUSINESS_ID });
    await next();
  });
  app.route('/metrics', metricsRoute);
  return app.request('/metrics?startDate=2026-01-01&endDate=2026-01-31');
}

describe('GET /metrics', () => {
  it('forbids staff', async () => {
    const res = await get('staff');
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
    expect(fetchLedgerEntries).not.toHaveBeenCalled();
  });

  it('scopes queries to the caller business for the owner', async () => {
    const res = await get('owner');
    expect(res.status).toBe(200);
    expect(fetchLedgerEntries).toHaveBeenCalledWith(BUSINESS_ID, '2026-01-01', '2026-01-31');
    expect(fetchCalendarExceptions).toHaveBeenCalledWith(BUSINESS_ID, '2026-01-01', '2026-01-31');
  });
});
