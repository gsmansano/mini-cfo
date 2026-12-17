import { existsSync } from 'fs';
import { serve } from '@hono/node-server';
import { sessionSecret } from './utils/session';

async function main() {
  if (!process.env.DB_HOST && !process.env.DATABASE_URL && existsSync('/.dockerenv')) {
    process.env.DB_HOST = 'db';
  }
  sessionSecret();
  const { app } = await import('./app');
  serve({ fetch: app.fetch, port: 8000 }, (info) => {
    console.log(`API running on http://localhost:${info.port}`);
  });
}

main();
