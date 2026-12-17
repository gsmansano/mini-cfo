import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { deleteTestCategories } from './categories.fixture';
import { pool } from './client';
import { KEEP_ALIVE_CATEGORY, KEEP_ALIVE_SOURCE, runKeepAlive } from '../jobs/keep_alive';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const ids = {
  demo: randomUUID(),
  real: randomUUID(),
  demoOwner: randomUUID(),
  demoStaff: randomUUID(),
  realOwner: randomUUID(),
};

const day = '2026-03-10';

beforeAll(async () => {
  await admin.query(
    `INSERT INTO businesses (id, name, is_demo) VALUES ($1, 'Keep-alive demo', true), ($2, 'Keep-alive real', false)`,
    [ids.demo, ids.real]
  );
  for (const [userId, businessId, role] of [
    [ids.demoOwner, ids.demo, 'owner'],
    [ids.demoStaff, ids.demo, 'staff'],
    [ids.realOwner, ids.real, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Keep-alive user')`, [userId, `${userId}@keepalive.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
});

afterAll(async () => {
  const businesses = [ids.demo, ids.real];
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCategories(admin, businesses);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@keepalive.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

async function entryRows(businessId: string) {
  const result = await admin.query(
    `SELECT le.source, le.amount::text, le.payment_date::text, le.approval_status, fc.name AS category
     FROM ledger_entries le JOIN financial_categories fc ON fc.id = le.category_id
     WHERE le.business_id = $1 ORDER BY le.created_at`,
    [businessId]
  );
  return result.rows;
}

describe('daily keep-alive', () => {
  it('adds one small paid sale to the demo business as its owner, reusing its category', async () => {
    const first = await runKeepAlive({ businessId: ids.demo, userId: ids.demoOwner }, day);
    expect(first).toMatchObject({ business_id: ids.demo, entry_type: 'inflow', payment_date: day, approval_status: 'approved' });
    await runKeepAlive({ businessId: ids.demo, userId: ids.demoOwner }, day);

    const rows = await entryRows(ids.demo);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row).toEqual({ source: KEEP_ALIVE_SOURCE, amount: '1.00', payment_date: day, approval_status: 'approved', category: KEEP_ALIVE_CATEGORY });
    }
    const categories = await admin.query(
      `SELECT count(*)::int AS count FROM financial_categories WHERE business_id = $1 AND deleted_at IS NULL`,
      [ids.demo]
    );
    expect(categories.rows[0].count).toBe(1);
  });

  it('never writes to a business that is not a demo, nor as a staff member or an outsider', async () => {
    const attempts = [
      { businessId: ids.real, userId: ids.realOwner },
      { businessId: ids.demo, userId: ids.demoStaff },
      { businessId: ids.demo, userId: ids.realOwner },
    ];
    const before = (await entryRows(ids.demo)).length;
    for (const attempt of attempts) {
      await expect(runKeepAlive(attempt, day)).rejects.toThrow(/only to a demo business, as its owner/);
    }
    expect(await entryRows(ids.real)).toHaveLength(0);
    expect(await entryRows(ids.demo)).toHaveLength(before);
  });
});
