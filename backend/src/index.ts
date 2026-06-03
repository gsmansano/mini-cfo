import { serve } from '@hono/node-server';
import { Hono } from 'hono';

const app = new Hono();

app.get('/', (c) => c.text('Personal CFO API Running'));

serve({
  fetch: app.fetch,
  port: 8000
}, (info) => {
  console.log(`API running on http://localhost:${info.port}`);
});
