import { Context, Next } from 'hono';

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

import { fetchUserMembership } from '../db/client';
import { createError } from '../utils/errors';

export const authMiddleware = async (c: Context, next: Next) => {
  const headerBusinessId = c.req.header('X-Business-Id');
  const headerUserId = c.req.header('X-User-Id');
  
  // Fallback to .env mock IDs only if headers are absent (local testing)
  const businessId = headerBusinessId || process.env.BUSINESS_ID || '00000000-0000-0000-0000-000000000001';
  let userId = headerUserId;

  if (!userId) {
    const roleHeader = c.req.header('X-User-Role') || 'staff';
    if (roleHeader === 'admin') {
      userId = process.env.MOCK_USER_ADMIN_ID || '11111111-aaaa-1111-aaaa-111111111111';
    } else if (roleHeader === 'owner') {
      userId = process.env.MOCK_USER_OWNER_ID || '22222222-bbbb-2222-bbbb-222222222222';
    } else {
      userId = process.env.MOCK_USER_STAFF_ID || '33333333-cccc-3333-cccc-333333333333';
    }
  }

  const membership = await fetchUserMembership(userId, businessId);

  if (!membership) {
    return c.json(
      createError('FORBIDDEN', 'User is not a member of this business'),
      403
    );
  }

  const user: SessionUser = {
    userId,
    role: membership.role,
    businessId
  };

  c.set('user', user);
  await next();
};
