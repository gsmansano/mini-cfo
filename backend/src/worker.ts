import { Pool } from 'pg';
import { app } from './app';
import { logConnectionError, withPool } from './db/client';
import { createError } from './utils/errors';
import { sessionSecret } from './utils/session';

type WorkerEnv = {
  HYPERDRIVE?: { connectionString: string };
  DATABASE_URL?: string;
};

type WorkerContext = {
  waitUntil(promise: Promise<unknown>): void;
};

export function connectionString(env: WorkerEnv): string {
  const value = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (!value) throw new Error('A HYPERDRIVE binding or DATABASE_URL must be set');
  return value;
}

function notConfigured(error: unknown): Response {
  console.error(error);
  return Response.json(createError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 });
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: WorkerContext): Promise<Response> {
    try {
      sessionSecret();
    } catch (error) {
      return notConfigured(error);
    }
    const pool = new Pool({ connectionString: connectionString(env), max: 2 });
    pool.on('error', logConnectionError);
    try {
      return await withPool(pool, async () => app.fetch(request, env));
    } finally {
      ctx.waitUntil(pool.end());
    }
  },
};
