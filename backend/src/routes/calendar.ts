import { Hono } from 'hono';
import { fetchCalendarTotals } from '../db/calendar';
import { canReadReports } from '../core/finance/permissions';
import { validateQuery } from '../middleware/validate';
import { createError } from '../utils/errors';
import { calendarTotalsQuerySchema, CalendarTotalsQuery } from './calendar.schema';

export const calendarRoute = new Hono();

calendarRoute.use('*', async (c, next) => {
  if (!canReadReports(c.get('user').role)) {
    return c.json(createError('FORBIDDEN', 'Only the owner can do this'), 403);
  }
  await next();
});

calendarRoute.get('/totals', validateQuery(calendarTotalsQuerySchema), async (c) => {
  const user = c.get('user');
  const query = c.get('validatedQuery') as CalendarTotalsQuery;
  const totals = await fetchCalendarTotals({ businessId: user.businessId, ...query });
  return c.json({ from: query.from, to: query.to, by: query.by, totals });
});
