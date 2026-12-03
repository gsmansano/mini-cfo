import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { pool, withIdentity } from './client';
import {
  fetchEntryGroup,
  fetchLedgerPage,
  fetchOwnRecentGroups,
  insertEntryGroup,
  lockEntryGroup,
  replaceEntryGroup,
  reviewEntryGroup,
  softDeleteEntryGroup,
  type NewEntryGroup,
} from './entry_groups';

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
  consultA: randomUUID(),
  vaccineA: randomUUID(),
  groomingA: randomUUID(),
  salesB: randomUUID(),
};

const as = <T>(userId: string, fn: () => Promise<T>, businessId = ids.businessA) =>
  withIdentity({ userId, businessId }, fn);

const visit = (createdBy: string, overrides: Partial<NewEntryGroup> = {}): NewEntryGroup => ({
  businessId: ids.businessA,
  userId: createdBy,
  approvalStatus: 'pending',
  fields: {
    description: 'Visita',
    entryType: 'inflow',
    competenceDate: '2026-08-01',
    paymentDate: '2026-08-01',
    itemPaymentMethod: null,
  },
  items: [
    { categoryId: ids.consultA, amount: '120.00' },
    { categoryId: ids.vaccineA, amount: '50.00' },
  ],
  payments: [
    { paymentMethod: 'Dinheiro', amount: '85.00' },
    { paymentMethod: 'Cartão Crédito', amount: '85.00' },
  ],
  ...overrides,
});

const versionOf = (group: { updated_at: Date }) => new Date(group.updated_at).toISOString();

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Group A'), ($2, 'Group B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.otherStaffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Group test user')`, [userId, `${userId}@group.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, businessId, createdBy, name] of [
    [ids.consultA, ids.businessA, ids.ownerA, 'Consulta'],
    [ids.vaccineA, ids.businessA, ids.ownerA, 'Vacina'],
    [ids.groomingA, ids.businessA, ids.ownerA, 'Banho'],
    [ids.salesB, ids.businessB, ids.ownerB, 'Vendas'],
  ]) {
    await admin.query(
      `INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id, approval_status)
       VALUES ($1, $2, $3, 'inflow', 'Group', $4, 'approved')`,
      [categoryId, businessId, name, createdBy]
    );
  }
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM financial_categories WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@group.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('saving a grouped entry', () => {
  it('saves two items and a split payment in one go, readable as one group', async () => {
    const group = await as(ids.staffA, () => insertEntryGroup(visit(ids.staffA)));
    expect(group).toMatchObject({
      description: 'Visita',
      entry_type: 'inflow',
      competence_date: '2026-08-01',
      approval_status: 'pending',
      created_by_user_id: ids.staffA,
      total: '170.00',
      items: [
        { category_id: ids.consultA, category_name: 'Consulta', amount: '120.00' },
        { category_id: ids.vaccineA, category_name: 'Vacina', amount: '50.00' },
      ],
      payments: [
        { payment_method: 'Dinheiro', amount: '85.00' },
        { payment_method: 'Cartão Crédito', amount: '85.00' },
      ],
    });

    const byCategory = await admin.query(
      `SELECT category_id, sum(amount)::text AS total, bool_and(payment_method IS NULL) AS no_method
       FROM ledger_entries WHERE entry_group_id = $1 GROUP BY category_id`,
      [group.entry_group_id]
    );
    expect(Object.fromEntries(byCategory.rows.map((row) => [row.category_id, row.total]))).toEqual({
      [ids.consultA]: '120.00',
      [ids.vaccineA]: '50.00',
    });
    expect(byCategory.rows.every((row) => row.no_method)).toBe(true);

    const byMethod = await admin.query(
      `SELECT payment_method, sum(amount)::text AS total FROM ledger_entry_payments
       WHERE entry_group_id = $1 GROUP BY payment_method`,
      [group.entry_group_id]
    );
    expect(Object.fromEntries(byMethod.rows.map((row) => [row.payment_method, row.total]))).toEqual({
      Dinheiro: '85.00',
      'Cartão Crédito': '85.00',
    });
  });

  it('lets the database refuse a category of another business', async () => {
    const foreign = visit(ids.ownerA, {
      approvalStatus: 'approved',
      items: [{ categoryId: ids.salesB, amount: '170.00' }],
    });
    await expect(as(ids.ownerA, () => insertEntryGroup(foreign))).rejects.toMatchObject({ code: '23503' });
  });
});

describe('group lifecycle', () => {
  it('approves or rejects every item of a staff group as one', async () => {
    const group = await as(ids.staffA, () => insertEntryGroup(visit(ids.staffA)));
    const target = { businessId: ids.businessA, groupId: group.entry_group_id, userId: ids.ownerA };

    const stale = await as(ids.ownerA, () => lockEntryGroup(ids.businessA, group.entry_group_id, '2000-01-01T00:00:00.000Z'));
    expect(stale?.versionMatches).toBe(false);

    await as(ids.ownerA, async () => {
      const locked = await lockEntryGroup(ids.businessA, group.entry_group_id, versionOf(group));
      expect(locked?.versionMatches).toBe(true);
      await reviewEntryGroup(target, 'approved');
    });

    const rows = await admin.query(
      `SELECT approval_status, approved_by_user_id FROM ledger_entries WHERE entry_group_id = $1`,
      [group.entry_group_id]
    );
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows.every((row) => row.approval_status === 'approved' && row.approved_by_user_id === ids.ownerA)).toBe(true);

    const staffView = await as(ids.staffA, () => lockEntryGroup(ids.businessA, group.entry_group_id, versionOf(group)));
    expect(staffView).toMatchObject({ approvalStatus: 'approved', createdByUserId: ids.staffA });
  });

  it('edits a pending group: changes, removes and adds items, replaces payments, keeps history', async () => {
    const group = await as(ids.staffA, () => insertEntryGroup(visit(ids.staffA)));
    const target = { businessId: ids.businessA, groupId: group.entry_group_id, userId: ids.staffA };
    const [consult, vaccine] = group.items;

    const edited = await as(ids.staffA, async () => {
      const locked = await lockEntryGroup(ids.businessA, group.entry_group_id, versionOf(group));
      await replaceEntryGroup(target, locked!, {
        fields: { ...visit(ids.staffA).fields, description: 'Visita corrigida', itemPaymentMethod: 'Pix' },
        items: [
          { id: consult.id, categoryId: ids.consultA, amount: '100.00' },
          { categoryId: ids.groomingA, amount: '40.00' },
        ],
        payments: [{ paymentMethod: 'Pix', amount: '140.00' }],
      });
      return fetchEntryGroup(ids.businessA, group.entry_group_id);
    });

    expect(edited).toMatchObject({
      description: 'Visita corrigida',
      approval_status: 'pending',
      total: '140.00',
      items: [
        { id: consult.id, category_name: 'Consulta', amount: '100.00' },
        { category_name: 'Banho', amount: '40.00' },
      ],
      payments: [{ payment_method: 'Pix', amount: '140.00' }],
    });
    expect(versionOf(edited!)).not.toBe(versionOf(group));

    const removed = await admin.query(`SELECT deleted_by_user_id FROM ledger_entries WHERE id = $1`, [vaccine.id]);
    expect(removed.rows[0].deleted_by_user_id).toBe(ids.staffA);
    const oldPayments = await admin.query(
      `SELECT count(*)::int AS count FROM ledger_entry_payments WHERE entry_group_id = $1 AND deleted_at IS NOT NULL`,
      [group.entry_group_id]
    );
    expect(oldPayments.rows[0].count).toBe(2);
    const history = await admin.query(`SELECT old_values FROM ledger_entry_history WHERE ledger_entry_id = $1`, [consult.id]);
    expect(history.rows[0].old_values.amount).toBe(120);
  });

  it('soft-deletes the whole group and shows it, crossed out with its lines, only on request', async () => {
    const group = await as(ids.staffA, () => insertEntryGroup(visit(ids.staffA, { fields: { ...visit(ids.staffA).fields, competenceDate: '2026-09-09' } })));
    const target = { businessId: ids.businessA, groupId: group.entry_group_id, userId: ids.staffA };
    await as(ids.staffA, () => softDeleteEntryGroup(target));

    const recent = await as(ids.staffA, () => fetchOwnRecentGroups(ids.businessA, ids.staffA, 20));
    expect(recent.map((row) => row.entry_group_id)).not.toContain(group.entry_group_id);
    expect(await as(ids.staffA, () => lockEntryGroup(ids.businessA, group.entry_group_id, versionOf(group)))).toBeNull();

    const page = await as(ids.ownerA, () =>
      fetchLedgerPage({
        businessId: ids.businessA,
        limit: 50,
        offset: 0,
        from: '2026-09-09',
        to: '2026-09-09',
        text: null,
        categoryId: null,
        entryType: null,
        status: null,
        payment: null,
        order: 'newest',
        includeDeleted: true,
      })
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({ deleted_by_user_id: ids.staffA, total: '170.00' });
    expect(page.items[0].items).toHaveLength(2);
    expect(page.items[0].payments).toHaveLength(2);
  });
});

describe('who sees which group', () => {
  it('lists only the caller own groups and hides another staff member group', async () => {
    const other = await as(ids.otherStaffA, () => insertEntryGroup(visit(ids.otherStaffA)));
    const recent = await as(ids.staffA, () => fetchOwnRecentGroups(ids.businessA, ids.staffA, 20));
    expect(recent.length).toBeGreaterThan(0);
    expect(recent.every((row) => row.created_by_user_id === ids.staffA)).toBe(true);
    expect(await as(ids.staffA, () => fetchEntryGroup(ids.businessA, other.entry_group_id))).toBeNull();
    expect(await as(ids.staffA, () => lockEntryGroup(ids.businessA, other.entry_group_id, versionOf(other)))).toBeNull();
  });

  it('never reads a group of another business', async () => {
    const group = await as(ids.ownerA, () => insertEntryGroup(visit(ids.ownerA, { approvalStatus: 'approved' })));
    expect(await as(ids.ownerB, () => fetchEntryGroup(ids.businessA, group.entry_group_id), ids.businessB)).toBeNull();
  });
});
