import { Context, Next } from 'hono';
import { z } from 'zod';
import { fetchUserMembership, withIdentity } from '../db/client';
import { createError } from '../utils/errors';

export type SessionUser = {
  userId: string;
  role: string;
  businessId: string;
};

declare module 'hono' {
  interface ContextVariableMap {
    user: SessionUser;
  }
}

const isGuid = (value: string) => z.guid().safeParse(value).success;

function resolveMockUserId(roleHeader: string | undefined): string {
  if (roleHeader === 'owner') {
    return process.env.MOCK_USER_OWNER_ID || '22222222-bbbb-2222-bbbb-222222222222';
  }
  return process.env.MOCK_USER_STAFF_ID || '33333333-cccc-3333-cccc-333333333333';
}

export const authMiddleware = async (c: Context, next: Next) => {
  const businessId =
    c.req.header('X-Business-Id') || process.env.BUSINESS_ID || '00000000-0000-0000-0000-000000000001';
  const userId = c.req.header('X-User-Id') || resolveMockUserId(c.req.header('X-User-Role'));

  const notMember = () => c.json(createError('FORBIDDEN', 'User is not a member of this business'), 403);

  if (!isGuid(businessId) || !isGuid(userId)) {
    return notMember();
  }

  let denied: Response | undefined;

  await withIdentity({ userId, businessId }, async () => {
    const membership = await fetchUserMembership(userId, businessId);
    if (!membership) {
      denied = notMember();
      return;
    }
    c.set('user', { userId, role: membership.role, businessId });
    await next();
    if (c.error) {
      throw c.error;
    }
  });

  if (denied) {
    return denied;
  }
};
