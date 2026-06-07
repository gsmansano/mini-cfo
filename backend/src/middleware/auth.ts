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

export const authMiddleware = async (c: Context, next: Next) => {
  const roleHeader = c.req.header('X-User-Role') || 'staff';
  
  let userId = process.env.MOCK_USER_STAFF_ID || '33333333-cccc-3333-cccc-333333333333';
  if (roleHeader === 'admin') {
    userId = process.env.MOCK_USER_ADMIN_ID || '11111111-aaaa-1111-aaaa-111111111111';
  } else if (roleHeader === 'owner') {
    userId = process.env.MOCK_USER_OWNER_ID || '22222222-bbbb-2222-bbbb-222222222222';
  }

  const businessId = process.env.BUSINESS_ID || '00000000-0000-0000-0000-000000000001';

  const user: SessionUser = {
    userId,
    role: roleHeader,
    businessId
  };

  c.set('user', user);
  await next();
};
