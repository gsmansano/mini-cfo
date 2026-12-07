import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/auth', () => ({
  fetchLoginCredentials: vi.fn(),
  recordLogin: vi.fn(),
  fetchSessionMemberships: vi.fn(),
  fetchBusinessProfile: vi.fn(),
  fetchTeam: vi.fn(),
}));

vi.mock('../db/client', () => ({
  withIdentity: vi.fn(async (_identity: unknown, fn: () => Promise<unknown>) => fn()),
}));

import { fetchBusinessProfile, fetchLoginCredentials, fetchSessionMemberships, fetchTeam, recordLogin } from '../db/auth';
import { withIdentity } from '../db/client';
import { authMiddleware } from '../middleware/auth';
import { hashPassword } from '../utils/password';
import { signSession } from '../utils/session';
import { authRoute } from './auth';
import { businessRoute } from './business';

const OWNER = '22222222-bbbb-2222-bbbb-222222222222';
const STAFF = '33333333-cccc-3333-cccc-333333333333';
const BUSINESS = '00000000-0000-0000-0000-000000000001';

const membership = (overrides = {}) => ({
  businessId: BUSINESS,
  businessName: 'Demo',
  role: 'owner',
  isDemo: true,
  demoStaffUserId: STAFF,
  fullName: 'Dona',
  username: 'dono',
  ...overrides,
});

function buildApp() {
  const app = new Hono();
  const open = new Set(['/auth/login', '/auth/logout']);
  app.use('*', (c, next) => (open.has(c.req.path) ? next() : authMiddleware(c, next)));
  app.route('/auth', authRoute);
  app.route('/business', businessRoute);
  app.get('/probe', (c) => c.json(c.get('user')));
  return app;
}

const login = (body: unknown, url = 'http://localhost/auth/login') =>
  buildApp().request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function cookieFor(userId = OWNER, version = 1) {
  return `ellie_session=${await signSession({ userId, version })}`;
}

const get = async (path: string, headers: Record<string, string> = {}) =>
  buildApp().request(`http://localhost${path}`, { headers: { Cookie: await cookieFor(), ...headers } });

let storedHash: string;

beforeEach(async () => {
  vi.clearAllMocks();
  storedHash ??= await hashPassword('dono-local', 1000);
  vi.mocked(fetchLoginCredentials).mockResolvedValue({
    user_id: OWNER,
    password_hash: storedHash,
    session_version: 1,
    locked_until: null,
  });
  vi.mocked(fetchSessionMemberships).mockResolvedValue([membership()]);
});

describe('POST /auth/login', () => {
  it('logs in and sets an HttpOnly, SameSite=Lax session cookie', async () => {
    const res = await login({ username: ' Dono ', password: 'dono-local' });

    expect(res.status).toBe(200);
    expect(fetchLoginCredentials).toHaveBeenCalledWith('dono');
    expect(recordLogin).toHaveBeenCalledWith(OWNER, true);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^ellie_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).not.toMatch(/Secure/);
    expect(await res.json()).toEqual({
      user: { full_name: 'Dona', username: 'dono' },
      business: { id: BUSINESS, name: 'Demo', is_demo: true },
      role: 'owner',
      can_act_as_staff: true,
      acting_as_staff: false,
    });
  });

  it('marks the cookie Secure over https', async () => {
    const res = await login({ username: 'dono', password: 'dono-local' }, 'https://api.example.com/auth/login');
    expect(res.headers.get('set-cookie')).toMatch(/Secure/);
  });

  it('gives the same answer for a wrong password and an unknown username', async () => {
    const wrong = await login({ username: 'dono', password: 'nope' });
    expect(recordLogin).toHaveBeenCalledWith(OWNER, false);

    vi.mocked(fetchLoginCredentials).mockResolvedValue(null);
    const unknown = await login({ username: 'ninguem', password: 'nope' });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
    expect(wrong.headers.get('set-cookie')).toBeNull();
  });

  it('refuses a locked username without checking the password', async () => {
    const lockedUntil = new Date(Date.now() + 60_000);
    vi.mocked(fetchLoginCredentials).mockResolvedValue({
      user_id: OWNER,
      password_hash: storedHash,
      session_version: 1,
      locked_until: lockedUntil,
    });

    const res = await login({ username: 'dono', password: 'dono-local' });

    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: { code: 'TOO_MANY_ATTEMPTS', details: { locked_until: lockedUntil.toISOString() } } });
    expect(recordLogin).not.toHaveBeenCalled();
  });

  it('refuses a login with no business and bad bodies', async () => {
    vi.mocked(fetchSessionMemberships).mockResolvedValue([]);
    expect((await login({ username: 'dono', password: 'dono-local' })).status).toBe(403);
    expect((await login({ username: 'dono' })).status).toBe(400);
    expect((await login({ username: 'dono', password: 'x', role: 'owner' })).status).toBe(400);
    expect((await login({ username: '', password: 'x' })).status).toBe(400);
  });
});

describe('POST /auth/logout', () => {
  it('clears the cookie', async () => {
    const res = await buildApp().request('http://localhost/auth/logout', { method: 'POST' });
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toMatch(/ellie_session=;.*Max-Age=0/);
  });
});

describe('session check on every other route', () => {
  it('returns 401 without a cookie or with a bad one', async () => {
    const app = buildApp();
    expect((await app.request('http://localhost/probe')).status).toBe(401);
    expect((await app.request('http://localhost/probe', { headers: { Cookie: 'ellie_session=x.y.z' } })).status).toBe(401);
    expect(fetchSessionMemberships).not.toHaveBeenCalled();
  });

  it('ignores the old fake identity headers', async () => {
    const res = await buildApp().request('http://localhost/probe', {
      headers: { 'X-User-Id': OWNER, 'X-Business-Id': BUSINESS, 'X-User-Role': 'owner' },
    });
    expect(res.status).toBe(401);
  });

  it('returns 401 for a session from before a password reset', async () => {
    vi.mocked(fetchSessionMemberships).mockResolvedValue([]);
    const res = await get('/probe');
    expect(res.status).toBe(401);
    expect(fetchSessionMemberships).toHaveBeenCalledWith(OWNER, 1);
  });

  it('runs the request with the identity from the cookie', async () => {
    const res = await get('/probe');
    expect(await res.json()).toEqual({ userId: OWNER, role: 'owner', businessId: BUSINESS });
    expect(withIdentity).toHaveBeenCalledWith({ userId: OWNER, businessId: BUSINESS }, expect.any(Function));
  });

  it('refuses a business the user is not a member of', async () => {
    const res = await get('/probe', { 'X-Business-Id': '00000000-0000-0000-0000-000000000009' });
    expect(res.status).toBe(403);
    expect(withIdentity).not.toHaveBeenCalled();
  });

  it('switches a demo owner to the staff member, and refuses it elsewhere', async () => {
    const switched = await get('/probe', { 'X-Act-As': 'staff' });
    expect(await switched.json()).toEqual({ userId: STAFF, role: 'staff', businessId: BUSINESS });
    const me = await get('/auth/me', { 'X-Act-As': 'staff' });
    expect(await me.json()).toMatchObject({ role: 'owner', acting_as_staff: true });

    vi.mocked(fetchSessionMemberships).mockResolvedValue([membership({ isDemo: false, demoStaffUserId: null })]);
    expect((await get('/probe', { 'X-Act-As': 'staff' })).status).toBe(403);

    vi.mocked(fetchSessionMemberships).mockResolvedValue([membership({ role: 'staff', demoStaffUserId: null })]);
    expect((await get('/probe', { 'X-Act-As': 'staff' })).status).toBe(403);
  });
});

describe('GET /business', () => {
  it('returns the business and its team to the owner', async () => {
    vi.mocked(fetchBusinessProfile).mockResolvedValue({ name: 'Demo', is_demo: true, created_at: new Date('2026-12-01T12:00:00Z') });
    vi.mocked(fetchTeam).mockResolvedValue([
      { user_id: OWNER, full_name: 'Dona', username: 'dono', role: 'owner', member_since: new Date('2026-12-01T12:00:00Z') },
      { user_id: STAFF, full_name: 'Recepção', username: null, role: 'staff', member_since: null },
    ]);

    const res = await get('/business');

    expect(res.status).toBe(200);
    expect(fetchTeam).toHaveBeenCalledWith(BUSINESS);
    expect(await res.json()).toEqual({
      name: 'Demo',
      is_demo: true,
      created_on: '2026-12-01',
      members: [
        { full_name: 'Dona', username: 'dono', role: 'owner', member_since: '2026-12-01' },
        { full_name: 'Recepção', username: null, role: 'staff', member_since: null },
      ],
    });
  });

  it('refuses staff, including the demo staff view', async () => {
    expect((await get('/business', { 'X-Act-As': 'staff' })).status).toBe(403);
    expect(fetchTeam).not.toHaveBeenCalled();
  });
});
