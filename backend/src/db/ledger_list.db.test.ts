import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { db, pool, withIdentity } from './client';
import { fetchLedgerPage, setEntryGroupPaymentDate, type LedgerListFilter } from './entry_groups';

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
  bread: randomUUID(),
  cake: randomUUID(),
  rent: randomUUID(),
  power: randomUUID(),
  rejected: randomUUID(),
  deleted: randomUUID(),
  percent: randomUUID(),
  breadB: randomUUID(),
};

const NAMES: Record<string, string> = {
  [ids.ownerA]: 'Dona A',
  [ids.staffA]: 'Balcão A',
  [ids.ownerB]: 'Dona B',
};

type Seed = [string, string, string, string, string, 'inflow' | 'outflow', string, string, string, boolean?];

const entries: Seed[] = [
  [ids.bread, ids.businessA, ids.salesA, ids.ownerA, 'Pão Francês', 'inflow', '150', '2026-06-01', 'approved'],
  [ids.cake, ids.businessA, ids.salesA, ids.staffA, 'Bolo de cenoura', 'inflow', '45', '2026-06-03', 'pending'],
  [ids.rent, ids.businessA, ids.billsA, ids.ownerA, 'Aluguel junho', 'outflow', '1200', '2026-06-05', 'approved'],
  [ids.power, ids.businessA, ids.billsA, ids.ownerA, 'Energia', 'outflow', '300', '2026-06-05', 'approved'],
  [ids.rejected, ids.businessA, ids.salesA, ids.staffA, 'Venda errada', 'inflow', '10', '2026-06-02', 'rejected'],
  [ids.deleted, ids.businessA, ids.salesA, ids.ownerA, 'Pão apagado', 'inflow', '40', '2026-06-02', 'approved', true],
  [ids.percent, ids.businessA, ids.salesA, ids.ownerA, 'Desconto 10%', 'inflow', '90', '2026-06-04', 'approved'],
  [ids.breadB, ids.businessB, ids.salesB, ids.ownerB, 'Pão Francês', 'inflow', '150', '2026-06-01', 'approved'],
];

const list = (overrides: Partial<LedgerListFilter> = {}, businessId = ids.businessA, userId = ids.ownerA) =>
  withIdentity({ userId, businessId: ids.businessA }, () =>
    fetchLedgerPage({
      businessId,
      limit: 50,
      offset: 0,
      from: null,
      to: null,
      text: null,
      categoryId: null,
      entryType: null,
      status: null,
      payment: null,
      order: 'newest',
      includeDeleted: false,
      ...overrides,
    })
  );

const idsOf = async (overrides: Partial<LedgerListFilter> = {}) =>
  (await list(overrides)).items.map((row) => row.entry_group_id);

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'List A'), ($2, 'List B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, $3)`, [userId, `${userId}@list.test`, NAMES[userId]]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, businessId, createdBy, direction, name] of [
    [ids.salesA, ids.businessA, ids.ownerA, 'inflow', 'Vendas balcão'],
    [ids.billsA, ids.businessA, ids.ownerA, 'outflow', 'Contas da casa'],
    [ids.salesB, ids.businessB, ids.ownerB, 'inflow', 'Vendas balcão'],
  ]) {
    await admin.query(
      `INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id, approval_status, expense_type)
       VALUES ($1, $2, $3, $4::text, 'List', $5, 'approved', CASE WHEN $4::text = 'outflow' THEN 'variable' END)`,
      [categoryId, businessId, name, direction, createdBy]
    );
  }
  for (const [id, businessId, categoryId, createdBy, description, type, amount, date, status, deleted] of entries) {
    await admin.query(
      `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
         payment_method, competence_date, approval_status, created_by_user_id, deleted_at, expense_type)
       VALUES ($1, $1, $2, $3, $4, $5, $6::text, 'Pix', $7, $8, $9, $10, CASE WHEN $6::text = 'outflow' THEN 'variable' END)`,
      [id, businessId, categoryId, description, amount, type, date, status, createdBy, deleted ? new Date() : null]
    );
  }
  await admin.query(
    `UPDATE ledger_entries SET approval_status = 'approved', approved_by_user_id = $2, approved_at = NOW(),
       updated_by_user_id = $2, updated_at = NOW() WHERE id = $1`,
    [ids.bread, ids.ownerA]
  );
  await admin.query(`UPDATE ledger_entries SET deleted_by_user_id = $2 WHERE id = $1`, [ids.deleted, ids.ownerA]);
  await admin.query(`UPDATE ledger_entries SET updated_by_user_id = $2, updated_at = NOW() WHERE id = $1`, [ids.cake, ids.staffA]);
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM financial_categories WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@list.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('owner ledger list', () => {
  it('lists every live entry of the business, newest first, with any status', async () => {
    const page = await list();
    expect(page.total).toBe(6);
    expect(page.items.map((row) => row.competence_date)).toEqual([
      '2026-06-05',
      '2026-06-05',
      '2026-06-04',
      '2026-06-03',
      '2026-06-02',
      '2026-06-01',
    ]);
    expect(page.items.map((row) => row.entry_group_id)).not.toContain(ids.deleted);
    expect(page.items.map((row) => row.entry_group_id)).toContain(ids.rejected);
    expect(page.items[0]).toMatchObject({ total: expect.any(String), items: [{ category_name: expect.any(String) }] });
  });

  it('pages with a stable order and a total that ignores the page', async () => {
    const all = await idsOf();
    const first = await list({ limit: 4 });
    const second = await list({ limit: 4, offset: 4 });
    expect(first.total).toBe(6);
    expect(second.total).toBe(6);
    expect([...first.items, ...second.items].map((row) => row.entry_group_id)).toEqual(all);
    const beyond = await list({ offset: 100 });
    expect(beyond).toMatchObject({ items: [], total: 6 });
  });

  it('filters by date range, including a single day', async () => {
    expect(new Set(await idsOf({ from: '2026-06-02', to: '2026-06-04' }))).toEqual(
      new Set([ids.rejected, ids.percent, ids.cake])
    );
    expect(new Set(await idsOf({ from: '2026-06-05', to: '2026-06-05' }))).toEqual(new Set([ids.rent, ids.power]));
    expect(await idsOf({ from: '2026-06-05' })).toHaveLength(2);
    expect(await idsOf({ to: '2026-06-01' })).toEqual([ids.bread]);
  });

  it('filters by category, type and status', async () => {
    expect(new Set(await idsOf({ categoryId: ids.billsA }))).toEqual(new Set([ids.rent, ids.power]));
    expect(await idsOf({ entryType: 'outflow', status: 'approved' })).toHaveLength(2);
    expect(await idsOf({ status: 'pending' })).toEqual([ids.cake]);
    expect(await idsOf({ status: 'rejected' })).toEqual([ids.rejected]);
  });

  it('searches the description and category name without case or accents', async () => {
    expect(await idsOf({ text: 'PAO' })).toEqual([ids.bread]);
    expect(await idsOf({ text: 'francês' })).toEqual([ids.bread]);
    expect(new Set(await idsOf({ text: 'contas da' }))).toEqual(new Set([ids.rent, ids.power]));
    expect(await idsOf({ text: 'balcao', entryType: 'inflow', status: 'pending' })).toEqual([ids.cake]);
  });

  it('treats search text literally', async () => {
    expect(await idsOf({ text: '10%' })).toEqual([ids.percent]);
    expect(await idsOf({ text: '%' })).toEqual([ids.percent]);
    expect(await idsOf({ text: '_' })).toEqual([]);
    expect(await idsOf({ text: "' OR 1=1 --" })).toEqual([]);
  });

  it('never returns another business, even when asked for it', async () => {
    expect(await idsOf({ text: 'pão' })).not.toContain(ids.breadB);
    const other = await list({}, ids.businessB);
    expect(other).toMatchObject({ items: [], total: 0 });
  });
});

describe('grouped entries in the list', () => {
  const groupId = randomUUID();
  const firstItem = randomUUID();
  const secondItem = randomUUID();
  const removedItem = randomUUID();
  const businessA = () => ids.businessA;

  beforeAll(async () => {
    for (const [id, categoryId, amount, createdOffset, deleted] of [
      [firstItem, ids.salesA, '120', 1, false],
      [secondItem, ids.billsA, '50', 2, false],
      [removedItem, ids.salesA, '7', 3, true],
    ] as const) {
      await admin.query(
        `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
           payment_method, competence_date, approval_status, created_by_user_id, created_at, deleted_at)
         VALUES ($1, $2, $3, $4, 'Visita completa', $5, 'inflow', NULL, '2026-07-01', 'approved', $6,
           NOW() + make_interval(secs => $7), $8)`,
        [id, groupId, businessA(), categoryId, amount, ids.ownerA, createdOffset, deleted ? new Date('2026-07-02') : null]
      );
    }
    for (const [method, amount] of [['Dinheiro', '85'], ['Cartão Crédito', '85']]) {
      await admin.query(
        `INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [businessA(), groupId, method, amount, ids.ownerA]
      );
    }
  });

  it('shows a group as one line with its live items, payments and total', async () => {
    const page = await list({ from: '2026-07-01' });
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({
      entry_group_id: groupId,
      description: 'Visita completa',
      total: '170.00',
      items: [
        { id: firstItem, category_name: 'Vendas balcão', amount: '120.00' },
        { id: secondItem, category_name: 'Contas da casa', amount: '50.00' },
      ],
    });
    expect(page.items[0].payments.map((payment) => [payment.payment_method, payment.amount]).sort()).toEqual([
      ['Cartão Crédito', '85.00'],
      ['Dinheiro', '85.00'],
    ]);
  });

  it('finds a group by the category of any item', async () => {
    expect(await idsOf({ from: '2026-07-01', categoryId: ids.billsA })).toEqual([groupId]);
    expect(await idsOf({ from: '2026-07-01', text: 'contas da casa' })).toEqual([groupId]);
  });
});

describe('owner audit view', () => {
  it('names who created, changed and approved each entry', async () => {
    const page = await list();
    const bread = page.items.find((row) => row.entry_group_id === ids.bread);
    const cake = page.items.find((row) => row.entry_group_id === ids.cake);
    expect(bread).toMatchObject({
      created_by_name: 'Dona A',
      approved_by_user_id: ids.ownerA,
      approved_by_name: 'Dona A',
      updated_by_name: 'Dona A',
      deleted_at: null,
      deleted_by_name: null,
    });
    expect(bread?.approved_at).not.toBeNull();
    expect(cake).toMatchObject({ created_by_name: 'Balcão A', updated_by_name: 'Balcão A', approved_by_name: null });
  });

  it('adds deleted entries, with who deleted them, only when asked', async () => {
    const page = await list({ includeDeleted: true, to: '2026-06-30' });
    expect(page.total).toBe(7);
    const deleted = page.items.find((row) => row.entry_group_id === ids.deleted);
    expect(deleted).toMatchObject({ deleted_by_user_id: ids.ownerA, deleted_by_name: 'Dona A' });
    expect(deleted?.deleted_at).not.toBeNull();
    expect(await idsOf({ includeDeleted: true, text: 'apagado' })).toEqual([ids.deleted]);
  });

  it('keeps other businesses deleted entries out', async () => {
    expect(await idsOf({ includeDeleted: true })).not.toContain(ids.breadB);
  });
});

describe('member names under RLS', () => {
  const readNames = (userId: string, businessId: string) =>
    withIdentity({ userId, businessId }, async () => {
      const result = await db().query<{ id: string; full_name: string }>(`SELECT id, full_name FROM users`);
      return Object.fromEntries(result.rows.map((row) => [row.id, row.full_name]));
    });

  it('lets the owner read only the names of their own business members', async () => {
    const names = await readNames(ids.ownerA, ids.businessA);
    expect(names[ids.ownerA]).toBe('Dona A');
    expect(names[ids.staffA]).toBe('Balcão A');
    expect(names[ids.ownerB]).toBeUndefined();
  });

  it('shows staff no names, not even through the owner list query', async () => {
    expect(await readNames(ids.staffA, ids.businessA)).toEqual({});
    const page = await list({}, ids.businessA, ids.staffA);
    expect(page.items.every((row) => row.created_by_name === null)).toBe(true);
  });

  it('shows nothing to an owner who claims another business', async () => {
    expect(await readNames(ids.ownerA, ids.businessB)).toEqual({});
  });

  it('never exposes emails to the API role', async () => {
    await expect(
      withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, () => db().query(`SELECT email FROM users`))
    ).rejects.toThrow(/permission denied/);
  });
});

describe('fetchLedgerPage payment filter', () => {
  beforeAll(async () => {
    await admin.query(`UPDATE ledger_entries SET payment_date = competence_date WHERE id = ANY($1::uuid[])`, [
      [ids.bread, ids.rent],
    ]);
  });

  it('lists open entries oldest first, leaving out paid, rejected and deleted ones', async () => {
    expect(await idsOf({ payment: 'open', order: 'oldest', to: '2026-06-30' })).toEqual([ids.cake, ids.percent, ids.power]);
    expect(await idsOf({ payment: 'open', order: 'oldest', to: '2026-06-30', includeDeleted: true })).toEqual([
      ids.cake,
      ids.percent,
      ids.power,
    ]);
    expect((await list({ payment: 'open', to: '2026-06-30' })).total).toBe(3);
  });

  it('lists paid entries, newest first by default', async () => {
    expect(await idsOf({ payment: 'paid' })).toEqual([ids.rent, ids.bread]);
  });

  it('marks a whole group as paid and back to open through the API role', async () => {
    const target = { businessId: ids.businessA, groupId: ids.power, userId: ids.ownerA };
    await withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, () =>
      setEntryGroupPaymentDate(target, '2026-06-10')
    );
    const paid = (await list({ payment: 'paid' })).items.find((row) => row.entry_group_id === ids.power);
    expect(paid?.payment_date).toBe('2026-06-10');
    expect(paid?.updated_by_user_id).toBe(ids.ownerA);

    await withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, () => setEntryGroupPaymentDate(target, null));
    expect(await idsOf({ payment: 'open', order: 'oldest', to: '2026-06-30' })).toContain(ids.power);
  });
});

