import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { pool, withIdentity } from './client';
import { fetchCalendarTotals, type CalendarTotalsFilter } from './calendar';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const ids = {
  businessA: randomUUID(),
  businessB: randomUUID(),
  ownerA: randomUUID(),
  staffA: randomUUID(),
  ownerB: randomUUID(),
  salesA: randomUUID(),
  billsA: randomUUID(),
  salesB: randomUUID(),
  groupA: randomUUID(),
};

type Row = {
  business: string;
  category: string;
  createdBy: string;
  type: 'inflow' | 'outflow';
  amount: string;
  date: string;
  paid: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  deleted?: boolean;
  group?: string;
};

const rows: Row[] = [
  { business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '100.10', date: '2026-06-01', paid: true },
  { business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '50.05', date: '2026-06-01', paid: true },
  { business: ids.businessA, category: ids.billsA, createdBy: ids.ownerA, type: 'outflow', amount: '30.00', date: '2026-06-01', paid: true },
  { business: ids.businessA, category: ids.salesA, createdBy: ids.staffA, type: 'inflow', amount: '999.00', date: '2026-06-01', paid: true, status: 'pending' },
  { business: ids.businessA, category: ids.salesA, createdBy: ids.staffA, type: 'inflow', amount: '777.00', date: '2026-06-01', paid: true, status: 'rejected' },
  { business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '555.00', date: '2026-06-01', paid: true, deleted: true },
  { business: ids.businessA, category: ids.billsA, createdBy: ids.ownerA, type: 'outflow', amount: '200.00', date: '2026-06-10', paid: false, group: ids.groupA },
  { business: ids.businessA, category: ids.billsA, createdBy: ids.ownerA, type: 'outflow', amount: '50.00', date: '2026-06-10', paid: false, group: ids.groupA },
  { business: ids.businessA, category: ids.billsA, createdBy: ids.staffA, type: 'outflow', amount: '80.00', date: '2026-06-10', paid: false, status: 'pending' },
  { business: ids.businessA, category: ids.billsA, createdBy: ids.staffA, type: 'outflow', amount: '70.00', date: '2026-06-10', paid: false, status: 'rejected' },
  { business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '40.00', date: '2026-07-02', paid: true },
  { business: ids.businessB, category: ids.salesB, createdBy: ids.ownerB, type: 'inflow', amount: '1000.00', date: '2026-06-01', paid: false },
];

const totals = (overrides: Partial<CalendarTotalsFilter> = {}, businessId = ids.businessA) =>
  withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, () =>
    fetchCalendarTotals({ businessId, from: '2026-06-01', to: '2026-07-31', by: 'day', ...overrides })
  );

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Calendar A'), ($2, 'Calendar B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Calendar user')`, [userId, `${userId}@calendar.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, businessId, createdBy, direction] of [
    [ids.salesA, ids.businessA, ids.ownerA, 'inflow'],
    [ids.billsA, ids.businessA, ids.ownerA, 'outflow'],
    [ids.salesB, ids.businessB, ids.ownerB, 'inflow'],
  ]) {
    await admin.query(
      `INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id, approval_status, expense_type)
       VALUES ($1, $2, 'Calendar', $3::text, 'Calendar', $4, 'approved', CASE WHEN $3::text = 'outflow' THEN 'variable' END)`,
      [categoryId, businessId, direction, createdBy]
    );
  }
  for (const row of rows) {
    const id = randomUUID();
    await admin.query(
      `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
         payment_method, competence_date, payment_date, approval_status, created_by_user_id, deleted_at, expense_type)
       VALUES ($1, $2, $3, $4, 'Calendar entry', $5, $6::text, 'Pix', $7, $8, $9, $10, $11, CASE WHEN $6::text = 'outflow' THEN 'variable' END)`,
      [
        id,
        row.group ?? id,
        row.business,
        row.category,
        row.amount,
        row.type,
        row.date,
        row.paid ? row.date : null,
        row.status ?? 'approved',
        row.createdBy,
        row.deleted ? new Date() : null,
      ]
    );
  }
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM financial_categories WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@calendar.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('calendar totals', () => {
  it('sums approved entries per day by entry date, paid and unpaid, and counts live and open groups, pending ones included', async () => {
    expect(await totals()).toEqual([
      { period: '2026-06-01', inflow: '150.15', outflow: '30.00', entry_count: 4, open_count: 0 },
      { period: '2026-06-10', inflow: '0.00', outflow: '250.00', entry_count: 2, open_count: 2 },
      { period: '2026-07-02', inflow: '40.00', outflow: '0.00', entry_count: 1, open_count: 0 },
    ]);
  });

  it('groups by month', async () => {
    expect(await totals({ by: 'month' })).toEqual([
      { period: '2026-06', inflow: '150.15', outflow: '280.00', entry_count: 6, open_count: 2 },
      { period: '2026-07', inflow: '40.00', outflow: '0.00', entry_count: 1, open_count: 0 },
    ]);
  });

  it('keeps to the range, both ends included', async () => {
    expect((await totals({ from: '2026-06-10', to: '2026-06-10' })).map((row) => row.period)).toEqual(['2026-06-10']);
    expect(await totals({ from: '2026-06-02', to: '2026-06-09' })).toEqual([]);
  });

  it('never returns another business, even when asked for it', async () => {
    expect(await totals({}, ids.businessB)).toEqual([]);
  });
});
