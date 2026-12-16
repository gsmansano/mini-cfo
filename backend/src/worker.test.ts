import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './worker';

const ctx = { waitUntil: () => {} };
const request = () => new Request('https://api.example.test/');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('worker entry', () => {
  it('refuses every request in production without a real session secret', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'production');
    for (const secret of ['', 'short', 'dev-only-session-secret-never-use-in-production']) {
      vi.stubEnv('SESSION_SECRET', secret);
      const response = await worker.fetch(request(), {}, ctx);
      expect(response.status).toBe(500);
      const body = await response.json();
      expect(body.error.code).toBe('INTERNAL_ERROR');
      expect(JSON.stringify(body)).not.toMatch(/SESSION_SECRET/);
    }
  });

  it('goes on to the database once the secret is set', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', 'a-real-random-secret-with-more-than-32-characters');
    await expect(worker.fetch(request(), {}, ctx)).rejects.toThrow(/HYPERDRIVE binding or DATABASE_URL/);
  });
});
