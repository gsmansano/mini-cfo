import { sign, verify } from 'hono/jwt';

export const SESSION_COOKIE = 'ellie_session';
export const SESSION_DAYS = 30;
export const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

const DEV_SECRET = 'dev-only-session-secret-never-use-in-production';
const MIN_SECRET_LENGTH = 32;

export type Session = { userId: string; version: number };

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= MIN_SECRET_LENGTH && secret !== DEV_SECRET) return secret;
  if (isProduction()) {
    throw new Error(`SESSION_SECRET must be set to a random value of at least ${MIN_SECRET_LENGTH} characters`);
  }
  return DEV_SECRET;
}

export async function signSession(session: Session, now = Math.floor(Date.now() / 1000)): Promise<string> {
  return sign({ sub: session.userId, sv: session.version, iat: now, exp: now + SESSION_SECONDS }, sessionSecret(), 'HS256');
}

export async function readSession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const payload = await verify(token, sessionSecret(), 'HS256');
    const { sub, sv } = payload;
    if (typeof sub !== 'string' || typeof sv !== 'number' || !Number.isInteger(sv)) return null;
    return { userId: sub, version: sv };
  } catch {
    return null;
  }
}
