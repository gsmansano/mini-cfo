import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/calendar', () => ({ fetchCalendarTotals: vi.fn() }));

import { fetchCalendarTotals } from '../db/calendar';
import { calendarRoute } from './calendar';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';

function get(path: string, role = 'owner') {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('user', { userId: '22222222-bbbb-2222-bbbb-222222222222', role, businessId: BUSINESS_ID });
    await next();
  });
  app.route('/calendar', calendarRoute);
  return app.request(path);
}

beforeEach(() => {
  vi.mocked(fetchCalendarTotals).mockReset();
  vi.mocked(fetchCalendarTotals).mockResolvedValue([
    { period: '2026-06-01', inflow: '150.00', outflow: '0.00', entry_count: 1, open_count: 0 },
  ]);
});

describe('GET /calendar/totals', () => {
  it('forbids staff', async () => {
    const res = await get('/calendar/totals?from=2026-06-01&to=2026-06-30', 'staff');
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
    expect(fetchCalendarTotals).not.toHaveBeenCalled();
  });

  it('returns per-day totals for the caller business by default', async () => {
    const res = await get('/calendar/totals?from=2026-06-01&to=2026-06-30');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      from: '2026-06-01',
      to: '2026-06-30',
      by: 'day',
      totals: [{ period: '2026-06-01', inflow: '150.00', outflow: '0.00', entry_count: 1, open_count: 0 }],
    });
    expect(fetchCalendarTotals).toHaveBeenCalledWith({ businessId: BUSINESS_ID, from: '2026-06-01', to: '2026-06-30', by: 'day' });
  });

  it('groups by month for a whole year, leap years included', async () => {
    const res = await get('/calendar/totals?from=2028-01-01&to=2028-12-31&by=month');
    expect(res.status).toBe(200);
    expect(fetchCalendarTotals).toHaveBeenCalledWith({ businessId: BUSINESS_ID, from: '2028-01-01', to: '2028-12-31', by: 'month' });
  });

  it.each([
    ['a missing range', '/calendar/totals'],
    ['a missing end', '/calendar/totals?from=2026-06-01'],
    ['an invalid date', '/calendar/totals?from=2026-02-30&to=2026-03-01'],
    ['a start after the end', '/calendar/totals?from=2026-06-30&to=2026-06-01'],
    ['a range over a year', '/calendar/totals?from=2026-01-01&to=2027-01-03'],
    ['an unknown grouping', '/calendar/totals?from=2026-06-01&to=2026-06-30&by=week'],
    ['an unknown parameter', '/calendar/totals?from=2026-06-01&to=2026-06-30&business_id=x'],
  ])('rejects %s', async (_case, path) => {
    const res = await get(path);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    expect(fetchCalendarTotals).not.toHaveBeenCalled();
  });
});
