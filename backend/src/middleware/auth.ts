import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { resolveIdentity, type SessionMembership } from '../core/auth/identity';
import { fetchSessionMemberships } from '../db/auth';
import { withIdentity } from '../db/client';
import { isId } from '../utils/ids';
import { createError } from '../utils/errors';
import { readSession, SESSION_COOKIE } from '../utils/session';

export type SessionUser = {
  userId: string;
  role: string;
  businessId: string;
};

declare module 'hono' {
  interface ContextVariableMap {
    user: SessionUser;
    membership: SessionMembership;
    actingAsStaff: boolean;
  }
}

const unauthorized = (c: Context) => c.json(createError('UNAUTHORIZED', 'Log in to continue'), 401);

export const authMiddleware = async (c: Context, next: Next) => {
  const session = await readSession(getCookie(c, SESSION_COOKIE));
  if (!session || !isId(session.userId)) return unauthorized(c);

  const memberships = await fetchSessionMemberships(session.userId, session.version);
  const resolved = resolveIdentity(session.userId, memberships, {
    businessId: c.req.header('X-Business-Id'),
    actAs: c.req.header('X-Act-As'),
  });

  if (!resolved.ok) {
    if (resolved.reason === 'no_session') return unauthorized(c);
    const message =
      resolved.reason === 'act_as_refused'
        ? 'Switching views is only available on a demo business'
        : 'User is not a member of this business';
    return c.json(createError('FORBIDDEN', message), 403);
  }

  const { identity, membership } = resolved;

  await withIdentity({ userId: identity.userId, businessId: identity.businessId }, async () => {
    c.set('user', { userId: identity.userId, role: identity.role, businessId: identity.businessId });
    c.set('membership', membership);
    c.set('actingAsStaff', identity.actingAsStaff);
    await next();
    if (c.error) {
      throw c.error;
    }
  });
};
