import { Pool } from 'pg';
import { app } from './app';
import { logConnectionError, withPool } from './db/client';
import { createError } from './utils/errors';
import { sessionSecret } from './utils/session';

type WorkerEnv = {
  HYPERDRIVE?: { connectionString: string };
  DATABASE_URL?: string;
  ASSETS?: { fetch(request: Request): Promise<Response> };
};

type WorkerContext = {
  waitUntil(promise: Promise<unknown>): void;
};

export const API_PREFIX = '/api';

export function connectionString(env: WorkerEnv): string {
  const value = env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL;
  if (!value) throw new Error('A HYPERDRIVE binding or DATABASE_URL must be set');
  return value;
}

export function apiPath(pathname: string): string | null {
  if (pathname === API_PREFIX) return '/';
  if (!pathname.startsWith(`${API_PREFIX}/`)) return null;
  return pathname.slice(API_PREFIX.length);
}

function notConfigured(error: unknown): Response {
  console.error(error);
  return Response.json(createError('INTERNAL_ERROR', 'Unexpected server error'), { status: 500 });
}

function notFound(): Response {
  return Response.json(createError('NOT_FOUND', 'Route not found'), { status: 404 });
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: WorkerContext): Promise<Response> {
    const url = new URL(request.url);
    const path = apiPath(url.pathname);
    if (path === null) return env.ASSETS ? env.ASSETS.fetch(request) : notFound();

    try {
      sessionSecret();
    } catch (error) {
      return notConfigured(error);
    }
    url.pathname = path;
    const pool = new Pool({ connectionString: connectionString(env), max: 2 });
    pool.on('error', logConnectionError);
    try {
      return await withPool(pool, async () => app.fetch(new Request(url, request), env));
    } finally {
      ctx.waitUntil(pool.end());
    }
  },
};
