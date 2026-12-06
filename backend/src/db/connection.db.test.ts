import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { db, pool, withIdentity } from './client';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const identity = { userId: randomUUID(), businessId: randomUUID() };

async function terminate(pid: number) {
  await admin.query('SELECT pg_terminate_backend($1)', [pid]);
}

async function waitFor(check: () => boolean) {
  for (let attempt = 0; attempt < 50 && !check(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

afterAll(async () => {
  await admin.end();
});

describe('dropped database connections', () => {
  it('survives an idle pooled connection being dropped and serves the next request', async () => {
    const pid = await withIdentity(identity, async () => {
      const result = await pool.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      return result.rows[0].pid;
    });
    const idleBefore = pool.idleCount;
    expect(idleBefore).toBeGreaterThan(0);

    await terminate(pid);
    await waitFor(() => pool.idleCount < idleBefore);

    const value = await withIdentity(identity, async () => (await pool.query<{ one: number }>('SELECT 1 AS one')).rows[0].one);
    expect(value).toBe(1);
  });

  it('fails only the request whose connection drops, then serves the next one on a fresh connection', async () => {
    let droppedPid = 0;
    const failed = withIdentity(identity, async () => {
      const result = await db().query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      droppedPid = result.rows[0].pid;
      await terminate(droppedPid);
      await db().query('SELECT 1');
    });
    await expect(failed).rejects.toThrow();

    const pid = await withIdentity(identity, async () => {
      return (await db().query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    });
    expect(pid).not.toBe(droppedPid);
  });
});
