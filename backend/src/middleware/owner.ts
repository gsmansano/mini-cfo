import { Context, Next } from 'hono';
import { canReviewEntries } from '../core/finance/permissions';
import { createError } from '../utils/errors';

export const ownerOnly = async (c: Context, next: Next) => {
  if (!canReviewEntries(c.get('user').role)) {
    return c.json(createError('FORBIDDEN', 'Only the owner can do this'), 403);
  }
  await next();
};
