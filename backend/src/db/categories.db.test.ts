import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Hono } from 'hono';
import { Pool } from 'pg';
import { deleteTestCategories, insertTestCategory, insertTestGroup } from './categories.fixture';
import { db, pool, withIdentity } from './client';
import { deleteTestCredentials, sessionHeaders } from './session.fixture';
import { authMiddleware } from '../middleware/auth';
import { categoriesRoute } from '../routes/categories';
import { categoryGroupsRoute } from '../routes/category_groups';
import { ledgersRoute } from '../routes/ledgers';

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
  billsGroupA: '',
  salesGroupA: '',
  groupB: '',
  rentA: randomUUID(),
  salesA: randomUUID(),
};

const app = new Hono();
app.use('*', authMiddleware);
app.route('/categories', categoriesRoute);
app.route('/category-groups', categoryGroupsRoute);
app.route('/ledgers', ledgersRoute);

async function call(userId: string, method: string, path: string, body?: unknown, businessId = ids.businessA) {
  const res = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(await sessionHeaders(admin, userId, businessId)) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

const owner = (method: string, path: string, body?: unknown) => call(ids.ownerA, method, path, body);

async function insertEntry(categoryId: string, options: { paid: boolean; status: string; type?: string }) {
  const id = randomUUID();
  const type = options.type ?? 'outflow';
  await admin.query(
    `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
       payment_method, competence_date, payment_date, approval_status, created_by_user_id, expense_type)
     VALUES ($1, $1, $2, $3, 'Category test', 10, $4, 'Pix', '2026-06-01', $5, $6, $7, $8)`,
    [id, ids.businessA, categoryId, type, options.paid ? '2026-06-01' : null, options.status, ids.ownerA,
      type === 'outflow' ? 'fixed' : null]
  );
  await admin.query(
    `INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id)
     VALUES ($1, $2, 'Pix', 10, $3)`,
    [ids.businessA, id, ids.ownerA]
  );
  return id;
}

async function insertSeries(categoryId: string, rule: { endDate?: string; endedOn?: string } = {}) {
  const template = {
    description: 'Aluguel',
    entry_type: 'outflow',
    items: [{ category_id: categoryId, amount: '10.00', expense_type: 'fixed' }],
    payments: [{ payment_method: 'Pix', amount: '10.00' }],
  };
  const { rows } = await admin.query<{ id: string }>(
    `INSERT INTO entry_series (business_id, kind, template, frequency, interval_count, start_date, end_date, ended_on,
       created_by_user_id)
     VALUES ($1, 'recurring', $2, 'month', 1, '2026-06-01', $3, $4, $5)
     RETURNING id`,
    [ids.businessA, JSON.stringify(template), rule.endDate ?? null, rule.endedOn ?? null, ids.ownerA]
  );
  return rows[0].id;
}

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Cat A'), ($2, 'Cat B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Category user')`, [userId, `${userId}@cat.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  ids.billsGroupA = await insertTestGroup(admin, ids.businessA, 'Despesas Fixas', 'outflow', ids.ownerA);
  ids.salesGroupA = await insertTestGroup(admin, ids.businessA, 'Faturamento', 'inflow', ids.ownerA);
  ids.groupB = await insertTestGroup(admin, ids.businessB, 'Despesas Fixas', 'outflow', ids.ownerB);
  await insertTestCategory(admin, {
    id: ids.rentA,
    businessId: ids.businessA,
    name: 'Aluguel',
    direction: 'outflow',
    group: 'Despesas Fixas',
    createdBy: ids.ownerA,
    expenseType: 'fixed',
  });
  await insertTestCategory(admin, {
    id: ids.salesA,
    businessId: ids.businessA,
    name: 'Consulta',
    direction: 'inflow',
    group: 'Faturamento',
    createdBy: ids.ownerA,
  });
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM entry_series WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCategories(admin, businesses);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCredentials(admin, '%@cat.test');
  await admin.query(`DELETE FROM users WHERE email LIKE '%@cat.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('category groups in the database', () => {
  it('hides other businesses groups and refuses staff writes', async () => {
    const seen = await withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, async () =>
      (await db().query('SELECT business_id FROM category_groups')).rows
    );
    expect(seen.every((row) => row.business_id === ids.businessA)).toBe(true);
    await expect(
      withIdentity({ userId: ids.staffA, businessId: ids.businessA }, () =>
        db().query(`INSERT INTO category_groups (business_id, name, direction, created_by_user_id) VALUES ($1, 'x', 'inflow', $2)`, [
          ids.businessA,
          ids.staffA,
        ])
      )
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('keeps a category in a group of its own kind and business', async () => {
    const insert = (groupId: string, direction: string) =>
      admin.query(
        `INSERT INTO financial_categories (business_id, name, direction, group_id, created_by_user_id, approval_status, expense_type)
         VALUES ($1, $2, $3, $4, $5, 'approved', $6)`,
        [ids.businessA, `Kind ${randomUUID()}`, direction, groupId, ids.ownerA, direction === 'outflow' ? 'fixed' : null]
      );
    await expect(insert(ids.salesGroupA, 'outflow')).rejects.toMatchObject({ code: '23503' });
    await expect(insert(ids.groupB, 'outflow')).rejects.toMatchObject({ code: '23503' });
  });

  it('refuses a second live name that differs only in case, accents or spaces', async () => {
    await expect(insertTestGroup(admin, ids.businessA, 'despesas  fixas', 'outflow', ids.ownerA)).resolves.toBe(ids.billsGroupA);
    await expect(
      admin.query(
        `INSERT INTO category_groups (business_id, name, direction, created_by_user_id) VALUES ($1, 'DESPESAS FIXAS', 'outflow', $2)`,
        [ids.businessA, ids.ownerA]
      )
    ).rejects.toMatchObject({ code: '23505' });
    await expect(
      admin.query(
        `INSERT INTO financial_categories (business_id, name, direction, group_id, created_by_user_id, expense_type)
         VALUES ($1, ' aluguél ', 'outflow', $2, $3, 'fixed')`,
        [ids.businessA, ids.billsGroupA, ids.ownerA]
      )
    ).rejects.toMatchObject({ code: '23505' });
  });
});

describe('category management through the API', () => {
  it('creates a group and a category, then shows it in the picker for staff too', async () => {
    const group = await owner('POST', '/category-groups', { name: 'Contas da casa', direction: 'outflow' });
    expect(group.status).toBe(201);
    const category = await owner('POST', '/categories', { name: 'Energia', group_id: group.json.id, expense_type: 'fixed' });
    expect(category.status).toBe(201);
    expect(category.json).toMatchObject({ name: 'Energia', direction: 'outflow', group_name: 'Contas da casa', expense_type: 'fixed' });

    const picker = await call(ids.staffA, 'GET', '/categories');
    expect(picker.json.map((c: { name: string }) => c.name)).toContain('Energia');

    const taken = await owner('POST', '/categories', { name: 'ENERGIA', group_id: group.json.id, expense_type: 'variable' });
    expect(taken.status).toBe(409);
    expect(taken.json.error.details.reason).toBe('name_taken');
  });

  it('never reaches another business group', async () => {
    const response = await owner('POST', '/categories', { name: 'Fora', group_id: ids.groupB, expense_type: 'fixed' });
    expect(response.status).toBe(400);
    expect(response.json.error.details.reason).toBe('group_not_found');
    expect((await owner('DELETE', `/category-groups/${ids.groupB}`, { updated_at: new Date().toISOString() })).status).toBe(404);
  });

  it('blocks deleting a category used by open, pending or open-ended recurring entries, but not by paid ones', async () => {
    const created = await owner('POST', '/categories', { name: 'Internet', group_id: ids.billsGroupA, expense_type: 'fixed' });
    const id = created.json.id as string;
    await insertEntry(id, { paid: true, status: 'approved' });
    await insertEntry(id, { paid: false, status: 'rejected' });
    const finite = await insertSeries(id, { endDate: '2026-12-01' });
    const ended = await insertSeries(id, { endedOn: '2026-07-01' });
    expect(finite && ended).toBeTruthy();

    const openEntry = await insertEntry(id, { paid: false, status: 'approved' });
    const pendingEntry = await insertEntry(id, { paid: true, status: 'pending' });
    const live = await insertSeries(id);

    const current = await owner('GET', '/categories/manage');
    const version = current.json.groups
      .flatMap((g: { categories: { id: string; updated_at: string }[] }) => g.categories)
      .find((c: { id: string }) => c.id === id).updated_at;

    const refused = await owner('DELETE', `/categories/${id}`, { updated_at: version });
    expect(refused.status).toBe(409);
    expect(refused.json.error.details).toEqual({ reason: 'in_use', recurring_count: 1, open_count: 1, pending_count: 1 });

    await admin.query(`UPDATE ledger_entries SET payment_date = '2026-06-02' WHERE id = $1`, [openEntry]);
    await admin.query(`UPDATE ledger_entries SET approval_status = 'approved' WHERE id = $1`, [pendingEntry]);
    await admin.query(`UPDATE entry_series SET ended_on = '2026-07-01' WHERE id = $1`, [live]);

    const deleted = await owner('DELETE', `/categories/${id}`, { updated_at: version });
    expect(deleted.status).toBe(200);
    expect((await owner('GET', '/categories')).json.map((c: { id: string }) => c.id)).not.toContain(id);

    const manage = await owner('GET', '/categories/manage');
    expect(manage.json.deleted.map((c: { id: string }) => c.id)).toContain(id);
  });

  it('lets an old entry keep its deleted category when edited, but not pick it for a new item', async () => {
    const created = await owner('POST', '/categories', { name: 'Telefone', group_id: ids.billsGroupA, expense_type: 'fixed' });
    const id = created.json.id as string;
    const entryId = await insertEntry(id, { paid: true, status: 'approved' });
    await admin.query(`UPDATE financial_categories SET deleted_at = now() WHERE id = $1`, [id]);

    const page = await owner('GET', '/ledgers?limit=100');
    const entry = page.json.items.find((item: { entry_group_id: string }) => item.entry_group_id === entryId);
    const edit = await owner('PATCH', `/ledgers/${entryId}`, {
      description: 'Conta de telefone',
      entry_type: 'outflow',
      competence_date: '2026-06-01',
      payment_date: '2026-06-01',
      items: [{ id: entry.items[0].id, category_id: id, amount: 10 }],
      payments: [{ payment_method: 'Pix', amount: 10 }],
      updated_at: entry.updated_at,
    });
    expect(edit.status).toBe(200);

    const fresh = await owner('POST', '/ledgers', {
      description: 'Nova conta',
      entry_type: 'outflow',
      competence_date: '2026-06-01',
      payment_date: '2026-06-01',
      items: [{ category_id: id, amount: 10 }],
      payments: [{ payment_method: 'Pix', amount: 10 }],
    });
    expect(fresh.status).toBe(400);
  });

  it('restores a deleted category, asking for a group when its own is gone', async () => {
    const group = await owner('POST', '/category-groups', { name: 'Temporário', direction: 'outflow' });
    const created = await owner('POST', '/categories', { name: 'Seguro', group_id: group.json.id, expense_type: 'fixed' });
    const removed = await owner('DELETE', `/categories/${created.json.id}`, { updated_at: created.json.updated_at });
    expect(removed.status).toBe(200);

    const groupDeleted = await owner('DELETE', `/category-groups/${group.json.id}`, { updated_at: group.json.updated_at });
    expect(groupDeleted.status).toBe(200);

    const manage = await owner('GET', '/categories/manage');
    const gone = manage.json.deleted.find((c: { id: string }) => c.id === created.json.id);
    expect(gone.group_deleted).toBe(true);

    const refused = await owner('POST', `/categories/${created.json.id}/restore`, { updated_at: gone.updated_at });
    expect(refused.status).toBe(409);
    expect(refused.json.error.details.reason).toBe('group_deleted');

    const restored = await owner('POST', `/categories/${created.json.id}/restore`, {
      updated_at: gone.updated_at,
      group_id: ids.billsGroupA,
    });
    expect(restored.status).toBe(200);
    expect(restored.json).toMatchObject({ name: 'Seguro', group_id: ids.billsGroupA });
  });

  it('refuses to delete a group that still has live categories', async () => {
    const groups = (await owner('GET', '/categories/manage')).json.groups;
    const bills = groups.find((g: { id: string }) => g.id === ids.billsGroupA);
    const response = await owner('DELETE', `/category-groups/${ids.billsGroupA}`, { updated_at: bills.updated_at });
    expect(response.status).toBe(409);
    expect(response.json.error.details.reason).toBe('not_empty');
  });

  it('renames a group everywhere at once', async () => {
    const groups = (await owner('GET', '/categories/manage')).json.groups;
    const sales = groups.find((g: { id: string }) => g.id === ids.salesGroupA);
    const renamed = await owner('PATCH', `/category-groups/${ids.salesGroupA}`, { name: 'Receitas', updated_at: sales.updated_at });
    expect(renamed.status).toBe(200);
    const picker = (await owner('GET', '/categories')).json;
    expect(picker.find((c: { id: string }) => c.id === ids.salesA).group_name).toBe('Receitas');
  });
});
