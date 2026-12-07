import { Context, Next } from 'hono';
import { isOwner } from '../core/finance/permissions';
import { topUpRecurringSeries } from '../db/series';
import { serverToday } from '../utils/today';

export const recurringTopUp = async (c: Context, next: Next) => {
  const user = c.get('user');
  if (c.req.method === 'GET' && isOwner(user?.role)) {
    await topUpRecurringSeries(user.businessId, user.userId, serverToday());
  }
  await next();
};
