import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { pool, withIdentity } from './client';
import { fetchActiveCategories, insertEntryGroup, lockEntryGroup, replaceEntryGroup, type NewEntryGroup } from './entry_groups';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const ids = {
  business: randomUUID(),
  owner: randomUUID(),
  rent: randomUUID(),
  repairs: randomUUID(),
  sales: randomUUID(),
};

const asOwner = <T>(fn: () => Promise<T>) => withIdentity({ userId: ids.owner, businessId: ids.business }, fn);

const bill = (overrides: Partial<NewEntryGroup> = {}): NewEntryGroup => ({
  businessId: ids.business,
  userId: ids.owner,
  approvalStatus: 'approved',
  fields: {
    description: 'Contas',
    entryType: 'outflow',
    competenceDate: '2026-03-10',
    paymentDate: '2026-03-10',
    itemPaymentMethod: 'Pix',
  },
  items: [
    { categoryId: ids.rent, amount: '1000.00', expenseType: 'fixed' },
    { categoryId: ids.repairs, amount: '300.00', expenseType: 'exceptional' },
  ],
  payments: [{ paymentMethod: 'Pix', amount: '1300.00' }],
  ...overrides,
});

const insertCategory = (direction: string, expenseType: string | null) =>
  admin.query(
    `INSERT INTO financial_categories (business_id, name, direction, macro_group, created_by_user_id, approval_status, expense_type)
     VALUES ($1, 'Check', $2, 'Check', $3, 'approved', $4)`,
    [ids.business, direction, ids.owner, expenseType]
  );

const insertEntry = (categoryId: string, entryType: string, expenseType: string | null) =>
  admin.query(
    `INSERT INTO ledger_entries (business_id, category_id, description, amount, entry_type, payment_method,
       competence_date, approval_status, created_by_user_id, expense_type)
     VALUES ($1, $2, 'Check', 10, $3, 'Pix', '2026-03-10', 'approved', $4, $5)`,
    [ids.business, categoryId, entryType, ids.owner, expenseType]
  );

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Expense type')`, [ids.business]);
  await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Expense owner')`, [ids.owner, `${ids.owner}@expense.test`]);
  await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, 'owner')`, [ids.owner, ids.business]);
  for (const [id, name, direction, expenseType] of [
    [ids.rent, 'Aluguel', 'outflow', 'fixed'],
    [ids.repairs, 'Manutenção', 'outflow', 'variable'],
    [ids.sales, 'Vendas', 'inflow', null],
  ]) {
    await admin.query(
      `INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id, approval_status, expense_type)
       VALUES ($1, $2, $3, $4, 'Expense', $5, 'approved', $6)`,
      [id, ids.business, name, direction, ids.owner, expenseType]
    );
  }
});

afterAll(async () => {
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = $1`, [ids.business]);
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = $1`, [ids.business]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = $1`, [ids.business]);
  await admin.query(`DELETE FROM financial_categories WHERE business_id = $1`, [ids.business]);
  await admin.query(`DELETE FROM memberships WHERE business_id = $1`, [ids.business]);
  await admin.query(`DELETE FROM users WHERE id = $1`, [ids.owner]);
  await admin.query(`DELETE FROM businesses WHERE id = $1`, [ids.business]);
  await admin.end();
  await pool.end();
});

describe('expense type rules in the database', () => {
  it('requires a type on expense categories and refuses one on income categories', async () => {
    await expect(insertCategory('outflow', null)).rejects.toMatchObject({ code: '23514' });
    await expect(insertCategory('inflow', 'fixed')).rejects.toMatchObject({ code: '23514' });
    await expect(insertCategory('outflow', 'monthly')).rejects.toMatchObject({ code: '23514' });
    await expect(insertCategory('Outflow', 'fixed')).rejects.toMatchObject({ code: '23514' });
  });

  it('requires a type on expense rows and refuses one on income rows', async () => {
    await expect(insertEntry(ids.rent, 'outflow', null)).rejects.toMatchObject({ code: '23514' });
    await expect(insertEntry(ids.sales, 'inflow', 'variable')).rejects.toMatchObject({ code: '23514' });
  });

  it('gives the API each category default type', async () => {
    const found = await asOwner(() => fetchActiveCategories(ids.business, [ids.rent, ids.sales]));
    expect(Object.fromEntries(found.map((row) => [row.id, row.expense_type]))).toEqual({ [ids.rent]: 'fixed', [ids.sales]: null });
  });
});

describe('expense type per entry', () => {
  it('keeps each item type, even after the category default changes', async () => {
    const group = await asOwner(() => insertEntryGroup(bill()));
    expect(group.items.map((item) => item.expense_type)).toEqual(['fixed', 'exceptional']);

    await admin.query(`UPDATE financial_categories SET expense_type = 'fixed' WHERE id = $1`, [ids.repairs]);
    const rows = await admin.query(`SELECT expense_type FROM ledger_entries WHERE entry_group_id = $1 ORDER BY amount`, [group.entry_group_id]);
    expect(rows.rows.map((row) => row.expense_type)).toEqual(['exceptional', 'fixed']);
    await admin.query(`UPDATE financial_categories SET expense_type = 'variable' WHERE id = $1`, [ids.repairs]);
  });

  it('changes an item type on edit and keeps the old one in history', async () => {
    const group = await asOwner(() => insertEntryGroup(bill({ items: [{ categoryId: ids.repairs, amount: '1300.00', expenseType: 'variable' }] })));
    const [item] = group.items;
    await asOwner(async () => {
      const locked = await lockEntryGroup(ids.business, group.entry_group_id, new Date(group.updated_at).toISOString());
      await replaceEntryGroup({ businessId: ids.business, groupId: group.entry_group_id, userId: ids.owner }, locked!, {
        fields: bill().fields,
        items: [{ id: item.id, categoryId: ids.repairs, amount: '1300.00', expenseType: 'exceptional' }],
        payments: null,
      });
    });
    const row = await admin.query(`SELECT expense_type FROM ledger_entries WHERE id = $1`, [item.id]);
    expect(row.rows[0].expense_type).toBe('exceptional');
    const history = await admin.query(`SELECT old_values->>'expense_type' AS old FROM ledger_entry_history WHERE ledger_entry_id = $1`, [item.id]);
    expect(history.rows.map((entry) => entry.old)).toEqual(['variable']);
  });
});
