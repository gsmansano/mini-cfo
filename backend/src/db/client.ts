import { Pool, PoolClient, PoolConfig } from 'pg';
import { AsyncLocalStorage } from 'async_hooks';

export function poolConfig(env: NodeJS.ProcessEnv = process.env): PoolConfig {
  if (env.DATABASE_URL) return { connectionString: env.DATABASE_URL };
  return {
    user: env.DB_APP_USER || 'app_user',
    password: env.DB_APP_PASSWORD || 'app_local',
    database: env.DB_NAME || 'postgres',
    host: env.DB_HOST || '127.0.0.1',
    port: env.DB_PORT ? parseInt(env.DB_PORT, 10) : 5432,
  };
}

export function logConnectionError(error: Error) {
  console.error(`Database connection lost: ${error.message}`);
}

export const pool = new Pool(poolConfig());

pool.on('error', logConnectionError);

export type Identity = {
  userId: string;
  businessId: string;
};

const requestPool = new AsyncLocalStorage<Pool>();
const requestClient = new AsyncLocalStorage<PoolClient>();

function currentPool(): Pool {
  return requestPool.getStore() ?? pool;
}

export function withPool<T>(scoped: Pool, fn: () => Promise<T>): Promise<T> {
  return requestPool.run(scoped, fn);
}

export function db(): Pick<Pool, 'query'> {
  return requestClient.getStore() ?? currentPool();
}

export async function withIdentity<T>(identity: Identity, fn: () => Promise<T>): Promise<T> {
  const client = await currentPool().connect();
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
