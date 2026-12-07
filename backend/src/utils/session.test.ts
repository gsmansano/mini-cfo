import { afterEach, describe, expect, it, vi } from 'vitest';
import { sign } from 'hono/jwt';
import { readSession, sessionSecret, SESSION_SECONDS, signSession } from './session';

const USER = '22222222-bbbb-2222-bbbb-222222222222';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('session tokens', () => {
  it('reads back a signed session', async () => {
    const token = await signSession({ userId: USER, version: 3 });
    await expect(readSession(token)).resolves.toEqual({ userId: USER, version: 3 });
  });

  it('refuses a missing, tampered, expired or foreign-signed token', async () => {
    const token = await signSession({ userId: USER, version: 1 });
    const [header, payload, signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'someone-else', sv: 1, exp: 9999999999 })).toString('base64url');
    const expired = await signSession({ userId: USER, version: 1 }, Math.floor(Date.now() / 1000) - SESSION_SECONDS - 10);
    const foreign = await sign({ sub: USER, sv: 1, exp: 9999999999 }, 'another-secret-that-is-long-enough-to-pass', 'HS256');

    await expect(readSession(undefined)).resolves.toBeNull();
    await expect(readSession('not-a-token')).resolves.toBeNull();
    await expect(readSession(`${header}.${forged}.${signature}`)).resolves.toBeNull();
    await expect(readSession(`${header}.${payload}.x${signature}`)).resolves.toBeNull();
    await expect(readSession(expired)).resolves.toBeNull();
    await expect(readSession(foreign)).resolves.toBeNull();
  });

  it('refuses to run in production without a real secret', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => sessionSecret()).toThrow(/SESSION_SECRET/);
    vi.stubEnv('SESSION_SECRET', 'short');
    expect(() => sessionSecret()).toThrow(/SESSION_SECRET/);
    vi.stubEnv('SESSION_SECRET', 'a-real-random-secret-with-more-than-32-characters');
    expect(sessionSecret()).toBe('a-real-random-secret-with-more-than-32-characters');
  });
});
