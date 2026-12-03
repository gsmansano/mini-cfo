import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { pool, withIdentity } from './client';
import { countDuplicateGroups, fetchPendingGroups, type DuplicateGroupCheck } from './entry_groups';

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
  otherStaffA: randomUUID(),
  ownerB: randomUUID(),
  salesA: randomUUID(),
  otherSalesA: randomUUID(),
  billsA: randomUUID(),
  salesB: randomUUID(),
  ownerBread: randomUUID(),
  staffBread: randomUUID(),
  staffMeal: randomUUID(),
  otherRent: randomUUID(),
  staffRent: randomUUID(),
  rejected: randomUUID(),
  deleted: randomUUID(),
  breadB: randomUUID(),
  visit: randomUUID(),
  visitAgain: randomUUID(),
  visitPart: randomUUID(),
};

const DATE = '2026-06-01';

const as = <T>(userId: string, businessId: string, fn: () => Promise<T>) => withIdentity({ userId, businessId }, fn);

type CheckOverrides = Partial<Omit<DuplicateGroupCheck, 'items'>> & {
  amount?: string;
  categoryId?: string;
  items?: DuplicateGroupCheck['items'];
};

const check = ({ amount, categoryId, items, ...overrides }: CheckOverrides): DuplicateGroupCheck => ({
  businessId: ids.businessA,
  onlyCreatedBy: null,
  entryType: 'inflow',
  competenceDate: DATE,
  description: 'Pão Francês',
  items: items ?? [{ categoryId: categoryId ?? ids.salesA, amount: amount ?? '150.00' }],
  ...overrides,
});

const ownerCount = (overrides: CheckOverrides) =>
  as(ids.ownerA, ids.businessA, () => countDuplicateGroups(check(overrides)));

const staffCount = (overrides: CheckOverrides) =>
  as(ids.staffA, ids.businessA, () => countDuplicateGroups(check({ onlyCreatedBy: ids.staffA, ...overrides })));

async function insertEntry(
  id: string,
  businessId: string,
  categoryId: string,
  createdBy: string,
  entry: { amount: string; type: 'inflow' | 'outflow'; description: string; status: string; deleted?: boolean },
  groupId = id
) {
  await admin.query(
    `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
       payment_method, competence_date, approval_status, created_by_user_id, deleted_at, expense_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7::text, 'Pix', $8, $9, $10, $11, CASE WHEN $7::text = 'outflow' THEN 'variable' END)`,
    [id, groupId, businessId, categoryId, entry.description, entry.amount, entry.type, DATE, entry.status, createdBy, entry.deleted ? new Date() : null]
  );
}

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Dup A'), ($2, 'Dup B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.otherStaffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Dup test user')`, [userId, `${userId}@dup.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, businessId, createdBy, direction, name] of [
    [ids.salesA, ids.businessA, ids.ownerA, 'inflow', 'Vendas'],
    [ids.otherSalesA, ids.businessA, ids.ownerA, 'inflow', 'Outras entradas'],
    [ids.billsA, ids.businessA, ids.ownerA, 'outflow', 'Contas'],
    [ids.salesB, ids.businessB, ids.ownerB, 'inflow', 'Vendas'],
  ]) {
    await admin.query(
      `INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id, approval_status, expense_type)
       VALUES ($1, $2, $3, $4::text, 'Dup', $5, 'approved', CASE WHEN $4::text = 'outflow' THEN 'variable' END)`,
      [categoryId, businessId, name, direction, createdBy]
    );
  }
  const inflow = 'inflow' as const;
  const outflow = 'outflow' as const;
  await insertEntry(ids.ownerBread, ids.businessA, ids.salesA, ids.ownerA, { amount: '150', type: inflow, description: 'Pão Francês', status: 'approved' });
  await insertEntry(ids.staffBread, ids.businessA, ids.salesA, ids.staffA, { amount: '150', type: inflow, description: 'pao  frances', status: 'pending' });
  await insertEntry(ids.staffMeal, ids.businessA, ids.salesA, ids.staffA, { amount: '20', type: inflow, description: 'Marmita', status: 'pending' });
  await insertEntry(ids.otherRent, ids.businessA, ids.billsA, ids.otherStaffA, { amount: '1200', type: outflow, description: 'Aluguel junho', status: 'pending' });
  await insertEntry(ids.staffRent, ids.businessA, ids.billsA, ids.staffA, { amount: '1200', type: outflow, description: 'aluguel', status: 'pending' });
  await insertEntry(ids.rejected, ids.businessA, ids.salesA, ids.ownerA, { amount: '30', type: inflow, description: 'Rejeitado', status: 'rejected' });
  await insertEntry(ids.deleted, ids.businessA, ids.salesA, ids.ownerA, { amount: '40', type: inflow, description: 'Apagado', status: 'approved', deleted: true });
  await insertEntry(ids.breadB, ids.businessB, ids.salesB, ids.ownerB, { amount: '150', type: inflow, description: 'Pão Francês', status: 'approved' });
  const visit = { type: inflow, description: 'Consulta e vacina', status: 'approved' };
  await insertEntry(randomUUID(), ids.businessA, ids.salesA, ids.ownerA, { ...visit, amount: '120' }, ids.visit);
  await insertEntry(randomUUID(), ids.businessA, ids.otherSalesA, ids.ownerA, { ...visit, amount: '50' }, ids.visit);
  await insertEntry(randomUUID(), ids.businessA, ids.otherSalesA, ids.staffA, { ...visit, amount: '50', status: 'pending' }, ids.visitAgain);
  await insertEntry(randomUUID(), ids.businessA, ids.salesA, ids.staffA, { ...visit, amount: '120', status: 'pending' }, ids.visitAgain);
  await insertEntry(randomUUID(), ids.businessA, ids.salesA, ids.otherStaffA, { ...visit, amount: '120', status: 'pending' }, ids.visitPart);
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM financial_categories WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@dup.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('description matching', () => {
  it('ignores case, accents and extra spaces', async () => {
    expect(await ownerCount({ description: '  PÃO   FRANCÊS ' })).toBe(2);
    expect(await ownerCount({ description: 'pao frances' })).toBe(2);
  });

  it('tolerates a small typo', async () => {
    expect(await ownerCount({ description: 'Pão Francess' })).toBe(2);
    expect(await ownerCount({ amount: '20.00', description: 'Marmmita' })).toBe(1);
  });

  it('does not match a different description on an inflow', async () => {
    expect(await ownerCount({ description: 'Pão de queijo' })).toBe(0);
  });

  it('ignores the description on an outflow', async () => {
    expect(await ownerCount({ amount: '1200.00', entryType: 'outflow', categoryId: ids.billsA, description: 'Internet' })).toBe(2);
  });

  it('needs the same category, amount and date', async () => {
    expect(await ownerCount({ categoryId: ids.otherSalesA })).toBe(0);
    expect(await ownerCount({ amount: '150.01' })).toBe(0);
    expect(await ownerCount({ competenceDate: '2026-06-02' })).toBe(0);
  });

  it('does not count rejected or deleted entries', async () => {
    expect(await ownerCount({ amount: '30.00', description: 'Rejeitado' })).toBe(0);
    expect(await ownerCount({ amount: '40.00', description: 'Apagado' })).toBe(0);
  });
});

describe('who sees what', () => {
  it('checks staff only against their own entries', async () => {
    expect(await staffCount({})).toBe(1);
    expect(await staffCount({ amount: '1200.00', entryType: 'outflow', categoryId: ids.billsA })).toBe(1);
  });

  it('keeps other people rows hidden from staff even without the user filter', async () => {
    expect(await staffCount({ onlyCreatedBy: null })).toBe(1);
  });

  it('never counts another business', async () => {
    const count = await as(ids.ownerA, ids.businessA, () =>
      countDuplicateGroups(check({ businessId: ids.businessB, categoryId: ids.salesB }))
    );
    expect(count).toBe(0);
  });
});

describe('grouped entries', () => {
  const visitItems = [
    { categoryId: ids.otherSalesA, amount: '50.00' },
    { categoryId: ids.salesA, amount: '120.00' },
  ];

  it('matches a whole group, whatever the item order', async () => {
    expect(await ownerCount({ description: 'consulta e vacina', items: visitItems })).toBe(2);
    expect(await ownerCount({ description: 'consulta e vacina', items: [...visitItems].reverse() })).toBe(2);
  });

  it('does not match a group that shares only some items', async () => {
    expect(await ownerCount({ description: 'Consulta e vacina', amount: '120.00' })).toBe(1);
    expect(
      await ownerCount({ description: 'Consulta e vacina', items: [...visitItems, { categoryId: ids.salesA, amount: '1.00' }] })
    ).toBe(0);
  });
});

describe('review queue', () => {
  it('flags pending groups against every live group of the business', async () => {
    const rows = await as(ids.ownerA, ids.businessA, () => fetchPendingGroups(ids.businessA));
    const flags = Object.fromEntries(rows.map((row) => [row.entry_group_id, row.possible_duplicates]));
    expect(flags).toEqual({
      [ids.staffBread]: 1,
      [ids.staffMeal]: 0,
      [ids.otherRent]: 1,
      [ids.staffRent]: 1,
      [ids.visitAgain]: 1,
      [ids.visitPart]: 0,
    });
  });
});
