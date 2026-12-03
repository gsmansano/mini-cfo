import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { metricsRoute } from './routes/metrics';
import { ledgersRoute } from './routes/ledgers';
import { categoriesRoute } from './routes/categories';
import { calendarRoute } from './routes/calendar';
import { authMiddleware } from './middleware/auth';
import { createError } from './utils/errors';

const app = new Hono();

app.use('*', cors());
app.use('*', authMiddleware);

app.get('/', (c) => c.text('Personal CFO API Running'));
app.route('/metrics', metricsRoute);
app.route('/ledgers', ledgersRoute);
app.route('/categories', categoriesRoute);
app.route('/calendar', calendarRoute);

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
