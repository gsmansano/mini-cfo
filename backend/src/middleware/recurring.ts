import { Context, Next } from 'hono';
import { topUpRecurringSeries } from '../db/series';
import { serverToday } from '../utils/today';

export const recurringTopUp = async (c: Context, next: Next) => {
  const user = c.get('user');
  if (c.req.method === 'GET' && user?.role === 'owner') {
    await topUpRecurringSeries(user.businessId, user.userId, serverToday());
  }
  await next();
};
