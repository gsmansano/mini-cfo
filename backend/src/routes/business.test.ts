import { describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/auth', () => ({
  fetchBusinessProfile: vi.fn(async () => ({ name: 'Clínica', is_demo: false, created_at: new Date('2026-12-18T01:30:00Z') })),
  fetchTeam: vi.fn(async () => [
    { user_id: 'u1', full_name: 'Dona', username: 'dona', role: 'owner', member_since: new Date('2027-01-01T02:00:00Z') },
  ]),
}));

import { businessRoute } from './business';

describe('GET /business', () => {
  it('shows the start days in the business time zone, not in UTC', async () => {
    const app = new Hono();
    app.use('*', async (c, next) => {
      c.set('user', { userId: 'u1', role: 'owner', businessId: 'b1' });
      await next();
    });
    app.route('/business', businessRoute);

    const body = await (await app.request('/business')).json();
    expect(body.created_on).toBe('2026-12-17');
    expect(body.members[0].member_since).toBe('2026-12-31');
  });
});
