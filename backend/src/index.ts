import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { metricsRoute } from './routes/metrics';
import { ledgersRoute } from './routes/ledgers';

const app = new Hono();

app.use('*', cors());

app.get('/', (c) => c.text('Personal CFO API Running'));
app.route('/metrics', metricsRoute);
app.route('/ledgers', ledgersRoute);

serve({
  fetch: app.fetch,
  port: 8000
}, (info) => {
  console.log(`API running on http://localhost:${info.port}`);
});
