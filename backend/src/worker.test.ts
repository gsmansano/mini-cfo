import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { apiPath } from './worker';

const ctx = { waitUntil: () => {} };
const request = (path = '/api/') => new Request(`https://ellie.example.test${path}`);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('apiPath', () => {
  it('strips the /api prefix from API paths', () => {
    expect(apiPath('/api')).toBe('/');
    expect(apiPath('/api/')).toBe('/');
    expect(apiPath('/api/auth/login')).toBe('/auth/login');
    expect(apiPath('/api/calendar')).toBe('/calendar');
  });

  it('leaves web pages and look-alike paths to the static files', () => {
    for (const path of ['/', '/calendar', '/apiary', '/ledger/api', '/_next/static/app.js']) {
      expect(apiPath(path)).toBeNull();
    }
  });
});

describe('worker entry', () => {
  it('refuses every API request in production without a real session secret', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'production');
    for (const secret of ['', 'short', 'dev-only-session-secret-never-use-in-production']) {
      vi.stubEnv('SESSION_SECRET', secret);
      const response = await worker.fetch(request('/api/auth/me'), {}, ctx);
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.error.code).toBe('INTERNAL_ERROR');
      expect(JSON.stringify(body)).not.toMatch(/SESSION_SECRET/);
    }
  });

  it('goes on to the database once the secret is set', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', 'a-real-random-secret-with-more-than-32-characters');
    await expect(worker.fetch(request('/api/'), {}, ctx)).rejects.toThrow(/HYPERDRIVE binding or DATABASE_URL/);
  });

  it('hands API requests to the app without the /api prefix, body included', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', 'a-real-random-secret-with-more-than-32-characters');
    const env = { DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/none' };

    const root = await worker.fetch(request('/api/'), env, ctx);
    expect(await root.text()).toBe('Ellie API running');

    const login = new Request('https://ellie.example.test/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: '', password: 'x' }),
    });
    const response = await worker.fetch(login, env, ctx);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('serves web pages from the static files without touching the database', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    const assets = { fetch: vi.fn(async () => new Response('page')) };
    const response = await worker.fetch(request('/calendar'), { ASSETS: assets }, ctx);
    expect(await response.text()).toBe('page');
    expect(assets.fetch).toHaveBeenCalledOnce();
  });
});

describe('daily keep-alive', () => {
  it('fails the scheduled run when the demo business or owner is not set', async () => {
    vi.stubEnv('KEEPALIVE_BUSINESS_ID', '');
    vi.stubEnv('KEEPALIVE_USER_ID', ' ');
    const env = { DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/none' };
    await expect(worker.scheduled({}, env)).rejects.toThrow(/KEEPALIVE_BUSINESS_ID and KEEPALIVE_USER_ID/);
  });
});
