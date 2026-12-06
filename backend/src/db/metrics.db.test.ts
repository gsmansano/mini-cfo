import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { deleteTestCategories, insertTestCategory } from './categories.fixture';
import { pool, withIdentity } from './client';
import { fetchMetricItems, fetchMetricPayments } from './metrics';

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
};

type Row = {
  key: string;
  business: string;
  category: string;
  createdBy: string;
  type: 'inflow' | 'outflow';
  amount: string;
  competence: string;
  paidOn: string | null;
  status?: 'pending' | 'approved' | 'rejected';
  deleted?: boolean;
};

const rows: Row[] = [
  { key: 'sale', business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '100.10', competence: '2026-06-01', paidOn: '2026-06-01' },
  { key: 'pending', business: ids.businessA, category: ids.salesA, createdBy: ids.staffA, type: 'inflow', amount: '999.00', competence: '2026-06-01', paidOn: '2026-06-01', status: 'pending' },
  { key: 'rejected', business: ids.businessA, category: ids.salesA, createdBy: ids.staffA, type: 'inflow', amount: '777.00', competence: '2026-06-01', paidOn: '2026-06-01', status: 'rejected' },
  { key: 'deleted', business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '555.00', competence: '2026-06-01', paidOn: '2026-06-01', deleted: true },
  { key: 'dueInRange', business: ids.businessA, category: ids.billsA, createdBy: ids.ownerA, type: 'outflow', amount: '200.00', competence: '2026-06-10', paidOn: null },
  { key: 'overdue', business: ids.businessA, category: ids.billsA, createdBy: ids.ownerA, type: 'outflow', amount: '60.00', competence: '2026-05-20', paidOn: null },
  { key: 'paidLater', business: ids.businessA, category: ids.billsA, createdBy: ids.ownerA, type: 'outflow', amount: '30.00', competence: '2026-05-28', paidOn: '2026-06-05' },
  { key: 'nextMonth', business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '40.00', competence: '2026-07-02', paidOn: '2026-07-02' },
  { key: 'dueLater', business: ids.businessA, category: ids.salesA, createdBy: ids.ownerA, type: 'inflow', amount: '25.00', competence: '2026-07-10', paidOn: null },
  { key: 'otherBusiness', business: ids.businessB, category: ids.salesB, createdBy: ids.ownerB, type: 'inflow', amount: '1000.00', competence: '2026-06-01', paidOn: '2026-06-01' },
];

const groups = new Map<string, string>();

const payments: { key: string; method: string; amount: string; deleted?: boolean }[] = [
  { key: 'sale', method: 'Pix', amount: '100.10' },
  { key: 'sale', method: 'Dinheiro', amount: '5.00', deleted: true },
  { key: 'pending', method: 'Pix', amount: '999.00' },
  { key: 'paidLater', method: 'Boleto', amount: '30.00' },
  { key: 'nextMonth', method: 'Pix', amount: '40.00' },
  { key: 'otherBusiness', method: 'Pix', amount: '1000.00' },
];

const asOwnerA = <T>(run: () => Promise<T>) => withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, run);
const range = { from: '2026-06-01', to: '2026-06-30' };

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Metrics A'), ($2, 'Metrics B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Metrics user')`, [userId, `${userId}@metrics.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, businessId, createdBy, direction, name, group] of [
    [ids.salesA, ids.businessA, ids.ownerA, 'inflow', 'Consulta', 'Serviços'],
    [ids.billsA, ids.businessA, ids.ownerA, 'outflow', 'Aluguel', 'Imóvel'],
    [ids.salesB, ids.businessB, ids.ownerB, 'inflow', 'Consulta', 'Serviços'],
  ]) {
    await insertTestCategory(admin, {
      id: categoryId,
      businessId,
      name,
      direction,
      group,
      createdBy,
      expenseType: direction === 'outflow' ? 'fixed' : null,
    });
  }
  for (const row of rows) {
    const id = randomUUID();
    groups.set(row.key, id);
    await admin.query(
      `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
         payment_method, competence_date, payment_date, approval_status, created_by_user_id, deleted_at, expense_type)
       VALUES ($1, $1, $2, $3, 'Metrics entry', $4, $5::text, 'Pix', $6, $7, $8, $9, $10, CASE WHEN $5::text = 'outflow' THEN 'fixed' END)`,
      [id, row.business, row.category, row.amount, row.type, row.competence, row.paidOn, row.status ?? 'approved', row.createdBy, row.deleted ? new Date() : null]
    );
  }
  for (const line of payments) {
    const row = rows.find((candidate) => candidate.key === line.key)!;
    await admin.query(
      `INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id, deleted_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.business, groups.get(line.key), line.method, line.amount, row.createdBy, line.deleted ? new Date() : null]
    );
  }
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCategories(admin, businesses);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@metrics.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('metric facts', () => {
  it('returns approved, live lines paid in the range by payment date, and open lines due in the range or overdue', async () => {
    const items = await asOwnerA(() => fetchMetricItems({ businessId: ids.businessA, ...range, today: '2026-06-15' }));
    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
    expect(sorted).toEqual([
      {
        entry_group_id: groups.get('overdue'),
        entry_type: 'outflow',
        amount: '60.00',
        date: '2026-05-20',
        paid: false,
        category_id: ids.billsA,
        category_name: 'Aluguel',
        category_group_id: expect.any(String),
        category_group: 'Imóvel',
        expense_type: 'fixed',
      },
      {
        entry_group_id: groups.get('sale'),
        entry_type: 'inflow',
        amount: '100.10',
        date: '2026-06-01',
        paid: true,
        category_id: ids.salesA,
        category_name: 'Consulta',
        category_group_id: expect.any(String),
        category_group: 'Serviços',
        expense_type: null,
      },
      expect.objectContaining({ entry_group_id: groups.get('paidLater'), date: '2026-06-05', paid: true }),
      expect.objectContaining({ entry_group_id: groups.get('dueInRange'), date: '2026-06-10', paid: false }),
    ]);
  });

  it('returns the live payment lines of approved groups paid in the range', async () => {
    const lines = await asOwnerA(() => fetchMetricPayments({ businessId: ids.businessA, ...range }));
    expect([...lines].sort((a, b) => a.date.localeCompare(b.date))).toEqual([
      { entry_group_id: groups.get('sale'), entry_type: 'inflow', payment_method: 'Pix', amount: '100.10', date: '2026-06-01', card_fee_amount: null, saved_card_id: null, saved_card_nickname: null },
      { entry_group_id: groups.get('paidLater'), entry_type: 'outflow', payment_method: 'Boleto', amount: '30.00', date: '2026-06-05', card_fee_amount: null, saved_card_id: null, saved_card_nickname: null },
    ]);
  });

  it('never returns another business, even when asked for it', async () => {
    expect(await asOwnerA(() => fetchMetricItems({ businessId: ids.businessB, ...range, today: '2026-06-15' }))).toEqual([]);
    expect(await asOwnerA(() => fetchMetricPayments({ businessId: ids.businessB, ...range }))).toEqual([]);
  });
});
