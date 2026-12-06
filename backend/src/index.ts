import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { metricsRoute } from './routes/metrics';
import { ledgersRoute } from './routes/ledgers';
import { categoriesRoute } from './routes/categories';
import { categoryGroupsRoute } from './routes/category_groups';
import { calendarRoute } from './routes/calendar';
import { seriesRoute } from './routes/series';
import { cardFeesRoute } from './routes/card_fees';
import { savedCardsRoute } from './routes/saved_cards';
import { authMiddleware } from './middleware/auth';
import { recurringTopUp } from './middleware/recurring';
import { createError } from './utils/errors';

const app = new Hono();

app.use('*', cors());
app.use('*', authMiddleware);
app.use('*', recurringTopUp);

app.get('/', (c) => c.text('Personal CFO API Running'));
app.route('/metrics', metricsRoute);
app.route('/ledgers', ledgersRoute);
app.route('/categories', categoriesRoute);
app.route('/category-groups', categoryGroupsRoute);
app.route('/calendar', calendarRoute);
app.route('/series', seriesRoute);
app.route('/card-fees', cardFeesRoute);
app.route('/saved-cards', savedCardsRoute);

app.notFound((c) => c.json(createError('NOT_FOUND', 'Route not found'), 404));
app.onError((err, c) => {
  console.error(err);
  return c.json(createError('INTERNAL_ERROR', 'Unexpected server error'), 500);
});

serve({
  fetch: app.fetch,
  port: 8000
}, (info) => {
  console.log(`API running on http://localhost:${info.port}`);
});
