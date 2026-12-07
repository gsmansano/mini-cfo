import { Pool, PoolClient } from 'pg';
import { AsyncLocalStorage } from 'async_hooks';
import fs from 'fs';

const isDocker = fs.existsSync('/.dockerenv');
const defaultHost = isDocker ? 'db' : '127.0.0.1';
const defaultPort = 5432;

export const pool = new Pool({
  user: process.env.DB_APP_USER || 'app_user',
  password: process.env.DB_APP_PASSWORD || 'app_local',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || defaultHost,
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : defaultPort,
});

function logConnectionError(error: Error) {
  console.error(`Database connection lost: ${error.message}`);
}

pool.on('error', logConnectionError);

export type Identity = {
  userId: string;
  businessId: string;
};

const requestClient = new AsyncLocalStorage<PoolClient>();

export function db(): Pick<Pool, 'query'> {
  return requestClient.getStore() ?? pool;
}

export async function withIdentity<T>(identity: Identity, fn: () => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let lost: Error | undefined;
  const onLost = (error: Error) => {
    lost = error;
    logConnectionError(error);
  };
  client.on('error', onLost);
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.business_id', $2, true)`,
      [identity.userId, identity.businessId]
    );
    const result = await requestClient.run(client, fn);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.off('error', onLost);
    client.release(lost);
  }
}
