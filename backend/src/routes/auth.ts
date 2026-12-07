import { Context, Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { canActAsStaff, type SessionMembership } from '../core/auth/identity';
import { fetchLoginCredentials, fetchSessionMemberships, recordLogin } from '../db/auth';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import { UNKNOWN_USER_HASH, verifyPassword } from '../utils/password';
import { isProduction, SESSION_COOKIE, SESSION_SECONDS, signSession } from '../utils/session';
import { loginSchema, type LoginInput } from './auth.schema';

export const authRoute = new Hono();

const badLogin = (c: Context) => c.json(createError('UNAUTHORIZED', 'Wrong username or password'), 401);

function cookieOptions(c: Context) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax' as const,
    secure: isProduction() || new URL(c.req.url).protocol === 'https:',
  };
}

export function sessionView(membership: SessionMembership, actingAsStaff: boolean) {
  return {
    user: { full_name: membership.fullName, username: membership.username },
    business: { id: membership.businessId, name: membership.businessName, is_demo: membership.isDemo },
    role: membership.role,
    can_act_as_staff: canActAsStaff(membership),
    acting_as_staff: actingAsStaff,
  };
}

authRoute.post('/login', validateBody(loginSchema), async (c) => {
  const { username, password } = c.get('validatedBody') as LoginInput;
  const credentials = await fetchLoginCredentials(username);

  if (!credentials) {
    await verifyPassword(password, UNKNOWN_USER_HASH);
    return badLogin(c);
  }
  if (credentials.locked_until && credentials.locked_until.getTime() > Date.now()) {
    return c.json(
      createError('TOO_MANY_ATTEMPTS', 'Too many wrong attempts, try again later', {
        locked_until: credentials.locked_until.toISOString(),
      }),
      429
    );
  }

  const matches = await verifyPassword(password, credentials.password_hash);
  await recordLogin(credentials.user_id, matches);
  if (!matches) return badLogin(c);

  const memberships = await fetchSessionMemberships(credentials.user_id, credentials.session_version);
  if (memberships.length === 0) {
    return c.json(createError('FORBIDDEN', 'This login is not linked to a business'), 403);
  }

  const token = await signSession({ userId: credentials.user_id, version: credentials.session_version });
  setCookie(c, SESSION_COOKIE, token, { ...cookieOptions(c), maxAge: SESSION_SECONDS });
  return c.json(sessionView(memberships[0], false));
});

authRoute.post('/logout', (c) => {
  deleteCookie(c, SESSION_COOKIE, cookieOptions(c));
  return c.json({ ok: true });
});

authRoute.get('/me', (c) => c.json(sessionView(c.get('membership'), c.get('actingAsStaff'))));
