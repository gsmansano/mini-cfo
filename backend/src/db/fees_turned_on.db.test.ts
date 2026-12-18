import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { pool, withIdentity } from './client';
import { fetchFeesTurnedOnDays } from './metrics';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const businessId = randomUUID();
const userId = randomUUID();

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Fees turned on')`, [businessId]);
  await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Fees owner')`, [userId, `${userId}@feeson.test`]);
  await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, 'owner')`, [userId, businessId]);
  await admin.query(
    `INSERT INTO card_fee_changes (business_id, subject, old_values, new_values, changed_by_user_id, changed_at)
     VALUES ($1, 'settings', NULL, '{"mode": "full"}', $2, '2026-03-11T01:30:00Z')`,
    [businessId, userId]
  );
});

afterAll(async () => {
  await admin.query(`DELETE FROM card_fee_changes WHERE business_id = $1`, [businessId]);
  await admin.query(`DELETE FROM memberships WHERE business_id = $1`, [businessId]);
  await admin.query(`DELETE FROM users WHERE id = $1`, [userId]);
  await admin.query(`DELETE FROM businesses WHERE id = $1`, [businessId]);
  await admin.end();
  await pool.end();
});

describe('fetchFeesTurnedOnDays', () => {
  it('dates a late-evening switch on the business day, not the UTC day', async () => {
    const days = (from: string, to: string) =>
      withIdentity({ userId, businessId }, () => fetchFeesTurnedOnDays({ businessId, from, to }));
    expect(await days('2026-03-01', '2026-03-10')).toEqual(['2026-03-10']);
    expect(await days('2026-03-11', '2026-03-31')).toEqual([]);
  });
});
