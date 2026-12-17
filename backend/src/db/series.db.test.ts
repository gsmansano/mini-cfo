import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Hono } from 'hono';
import { Pool } from 'pg';
import { deleteTestCategories, insertTestCategory } from './categories.fixture';
import { db, pool, withIdentity } from './client';
import { deleteTestCredentials, sessionHeaders } from './session.fixture';
import { authMiddleware } from '../middleware/auth';
import { recurringTopUp } from '../middleware/recurring';
import { ledgersRoute } from '../routes/ledgers';
import { seriesRoute } from '../routes/series';
import { addMonths, occurrencesBetween, recurringHorizon } from '../core/finance/schedule';
import { serverToday } from '../utils/today';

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
  rentA: randomUUID(),
  salesA: randomUUID(),
};

const today = serverToday();

const app = new Hono();
app.use('*', authMiddleware);
app.use('*', recurringTopUp);
app.route('/ledgers', ledgersRoute);
app.route('/series', seriesRoute);

async function call(userId: string, method: string, path: string, body?: unknown, businessId = ids.businessA) {
  const res = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(await sessionHeaders(admin, userId, businessId)) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

type Line = {
  entry_group_id: string;
  competence_date: string;
  payment_date: string | null;
  approval_status: string;
  total: string;
  updated_at: string;
  series: { id: string; kind: string; index: number; count: number | null; amount_varies: boolean } | null;
};

async function seriesLines(seriesId: string, userId = ids.ownerA): Promise<Line[]> {
  const { json } = await call(userId, 'GET', '/ledgers?limit=100&order=oldest');
  return (json.items as Line[]).filter((line) => line.series?.id === seriesId);
}

const rentBody = (patch: Record<string, unknown> = {}) => ({
  description: 'Aluguel da sala',
  entry_type: 'outflow',
  competence_date: today,
  payment_date: null,
  items: [{ category_id: ids.rentA, amount: 1500 }],
  payments: [{ payment_method: 'Pix', amount: 1500 }],
  schedule: { kind: 'recurring', frequency: 'month', interval: 1 },
  ...patch,
});

const saleBody = {
  description: 'Venda em três vezes',
  entry_type: 'inflow',
  competence_date: today,
  payment_date: today,
  items: [{ category_id: ids.salesA, amount: 300 }],
  payments: [{ payment_method: 'Pix', amount: 300 }],
  schedule: {
    kind: 'installments',
    installments: [
      { date: today, amount: 100 },
      { date: addMonths(today, 1), amount: 100 },
      { date: addMonths(today, 2), amount: 100 },
    ],
  },
};

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Series A'), ($2, 'Series B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Series user')`, [userId, `${userId}@series.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, direction, name] of [
    [ids.rentA, 'outflow', 'Aluguel'],
    [ids.salesA, 'inflow', 'Consulta'],
  ]) {
    await insertTestCategory(admin, {
      id: categoryId,
      businessId: ids.businessA,
      name,
      direction,
      group: 'Grupo',
      createdBy: ids.ownerA,
      expenseType: direction === 'outflow' ? 'fixed' : null,
    });
  }
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM entry_series_occurrences WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM entry_series WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCategories(admin, businesses);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCredentials(admin, '%@series.test');
  await admin.query(`DELETE FROM users WHERE email LIKE '%@series.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('bills whose amount changes', () => {
  it('keeps the flag on a recurring bill, lets the owner switch it, and refuses it elsewhere', async () => {
    const water = rentBody({
      description: 'Conta de água',
      schedule: { kind: 'recurring', frequency: 'month', interval: 1, count: 3, amount_varies: true },
    });
    const created = await call(ids.ownerA, 'POST', '/ledgers', water);
    expect(created.status).toBe(201);
    expect(created.json.series).toMatchObject({ kind: 'recurring', amount_varies: true });
    const seriesId = created.json.series.id;
    expect((await seriesLines(seriesId)).every((line) => line.series?.amount_varies)).toBe(true);

    const list = await call(ids.ownerA, 'GET', '/series');
    const summary = list.json.find((series: { id: string }) => series.id === seriesId);
    expect(summary.amount_varies).toBe(true);
    const fixed = await call(ids.ownerA, 'PATCH', `/series/${seriesId}`, {
      description: 'Conta de água',
      items: [{ category_id: ids.rentA, amount: 1500 }],
      payments: [{ payment_method: 'Pix', amount: 1500 }],
      amount_varies: false,
      updated_at: summary.updated_at,
    });
    expect(fixed.status).toBe(200);
    expect(fixed.json.amount_varies).toBe(false);

    const plan = await call(ids.ownerA, 'POST', '/ledgers', {
      ...saleBody,
      schedule: { ...saleBody.schedule, amount_varies: true },
    });
    expect(plan.status).toBe(400);
    await expect(
      admin.query(
        `INSERT INTO entry_series (business_id, kind, template, start_date, occurrence_count, created_by_user_id, amount_varies)
         VALUES ($1, 'installments', '{}', $2, 2, $3, true)`,
        [ids.businessA, today, ids.ownerA]
      )
    ).rejects.toThrow(/chk_entry_series_amount_varies/);
  });
});

describe('the guess follows the last amount paid', () => {
  const payMonth = async (line: Line, amount: number) => {
    const full = (await call(ids.ownerA, 'GET', '/ledgers?limit=100&order=oldest')).json.items.find(
      (item: Line) => item.entry_group_id === line.entry_group_id
    );
    return call(ids.ownerA, 'PATCH', `/ledgers/${line.entry_group_id}`, {
      description: 'Conta de luz',
      entry_type: 'outflow',
      competence_date: line.competence_date,
      payment_date: today,
      items: [{ id: full.items[0].id, category_id: ids.rentA, amount }],
      payments: [{ payment_method: 'Pix', amount }],
      updated_at: line.updated_at,
    });
  };

  it('moves the next open months to the paid amount, unless a later month is already paid', async () => {
    const created = await call(
      ids.ownerA,
      'POST',
      '/ledgers',
      rentBody({
        description: 'Conta de luz',
        items: [{ category_id: ids.rentA, amount: 300 }],
        payments: [{ payment_method: 'Boleto', amount: 300 }],
        schedule: { kind: 'recurring', frequency: 'month', interval: 1, count: 4, amount_varies: true },
      })
    );
    expect(created.status).toBe(201);
    const seriesId = created.json.series.id;

    const [first] = await seriesLines(seriesId);
    expect((await payMonth(first, 342.15)).status).toBe(200);
    let lines = await seriesLines(seriesId);
    expect(lines.map((line) => line.total)).toEqual(['342.15', '342.15', '342.15', '342.15']);
    const summary = (await call(ids.ownerA, 'GET', '/series')).json.find((series: { id: string }) => series.id === seriesId);
    expect(summary.total).toBe('342.15');
    expect(summary.payments[0].payment_method).toBe('Boleto');

    expect((await payMonth(lines[3], 410)).status).toBe(200);
    lines = await seriesLines(seriesId);
    expect(lines.map((line) => line.total)).toEqual(['342.15', '410.00', '410.00', '410.00']);

    expect((await payMonth(lines[1], 280)).status).toBe(200);
    lines = await seriesLines(seriesId);
    expect(lines.map((line) => line.total)).toEqual(['342.15', '280.00', '410.00', '410.00']);
  });
});

describe('recurring entries', () => {
  let seriesId = '';

  it('creates an open-ended monthly rent twelve months ahead, as open entries tagged with the series', async () => {
    const created = await call(ids.ownerA, 'POST', '/ledgers', rentBody());
    expect(created.status).toBe(201);
    expect(created.json.series).toMatchObject({ kind: 'recurring', index: 0, count: null });
    seriesId = created.json.series.id;

    const expected = occurrencesBetween(
      { frequency: 'month', interval: 1, startDate: today, endDate: null, count: null },
      0,
      recurringHorizon(today)
    ).map((occurrence) => occurrence.date);
    const lines = await seriesLines(seriesId);
    expect(lines.map((line) => line.competence_date)).toEqual(expected);
    expect(lines.every((line) => line.payment_date === null && line.approval_status === 'approved')).toBe(true);
    expect(lines.map((line) => line.series?.index)).toEqual(expected.map((_date, index) => index));
  });

  it('never brings back a deleted occurrence', async () => {
    const lines = await seriesLines(seriesId);
    const removed = lines[4];
    const deleted = await call(ids.ownerA, 'DELETE', `/ledgers/${removed.entry_group_id}`, { updated_at: removed.updated_at });
    expect(deleted.status).toBe(200);

    await admin.query(`UPDATE entry_series SET generated_through = $2 WHERE id = $1`, [seriesId, today]);
    const after = await seriesLines(seriesId);
    expect(after).toHaveLength(lines.length - 1);
    expect(after.some((line) => line.series?.index === 4)).toBe(false);
  });

  it('tops up an open-ended series on the owner\'s next read, once', async () => {
    const startDate = addMonths(today, -2);
    const template = {
      description: 'Internet',
      entry_type: 'outflow',
      items: [{ category_id: ids.rentA, amount: '99.90', expense_type: 'variable' }],
      payments: [{ payment_method: 'Pix', amount: '99.90' }],
    };
    const created = await admin.query<{ id: string }>(
      `INSERT INTO entry_series (business_id, kind, template, frequency, interval_count, start_date, created_by_user_id)
       VALUES ($1, 'recurring', $2, 'month', 1, $3, $4) RETURNING id`,
      [ids.businessA, JSON.stringify(template), startDate, ids.ownerA]
    );
    const internetId = created.rows[0].id;
    const expected = occurrencesBetween(
      { frequency: 'month', interval: 1, startDate, endDate: null, count: null },
      0,
      recurringHorizon(today)
    );

    const lines = await seriesLines(internetId);
    expect(lines.map((line) => line.competence_date)).toEqual(expected.map((occurrence) => occurrence.date));
    expect(lines.every((line) => line.total === '99.90' && line.payment_date === null)).toBe(true);
    expect(await seriesLines(internetId)).toHaveLength(expected.length);
    const staffRead = await call(ids.staffA, 'GET', '/ledgers/mine');
    expect(staffRead.status).toBe(200);
  });

  it('applies a template edit to future open occurrences, skipping paid and hand-edited ones', async () => {
    const lines = await seriesLines(seriesId);
    const [first, second, third] = lines;
    const paid = await call(ids.ownerA, 'PATCH', `/ledgers/${first.entry_group_id}/payment`, {
      payment_date: today,
      updated_at: first.updated_at,
    });
    expect(paid.status).toBe(200);
    const group = await call(ids.ownerA, 'GET', `/ledgers?limit=100&order=oldest`);
    const secondFull = (group.json.items as (Line & { items: { id: string }[] })[]).find(
      (line) => line.entry_group_id === second.entry_group_id
    )!;
    const edited = await call(ids.ownerA, 'PATCH', `/ledgers/${second.entry_group_id}`, {
      description: 'Aluguel com reajuste combinado',
      entry_type: 'outflow',
      competence_date: second.competence_date,
      payment_date: null,
      items: [{ id: secondFull.items[0].id, category_id: ids.rentA, amount: 1550 }],
      payments: [{ payment_method: 'Pix', amount: 1550 }],
      updated_at: second.updated_at,
    });
    expect(edited.status).toBe(200);

    const list = await call(ids.ownerA, 'GET', '/series');
    const summary = list.json.find((series: { id: string }) => series.id === seriesId);
    const changed = await call(ids.ownerA, 'PATCH', `/series/${seriesId}`, {
      description: 'Aluguel da sala',
      items: [{ category_id: ids.rentA, amount: 1600 }],
      payments: [{ payment_method: 'Boleto', amount: 1600 }],
      updated_at: summary.updated_at,
    });
    expect(changed.status).toBe(200);
    expect(changed.json.total).toBe('1600.00');

    const after = await seriesLines(seriesId);
    const byId = new Map(after.map((line) => [line.entry_group_id, line]));
    expect(byId.get(first.entry_group_id)?.total).toBe('1500.00');
    expect(byId.get(second.entry_group_id)?.total).toBe('1550.00');
    expect(byId.get(third.entry_group_id)?.total).toBe('1600.00');
    expect(after.slice(2).every((line) => line.total === '1600.00')).toBe(true);
  });

  it('ends a series: later open occurrences go, generation stops, and it cannot change again', async () => {
    const lines = await seriesLines(seriesId);
    const endDate = lines[2].competence_date;
    const list = await call(ids.ownerA, 'GET', '/series');
    const summary = list.json.find((series: { id: string }) => series.id === seriesId);
    const ended = await call(ids.ownerA, 'POST', `/series/${seriesId}/end`, { end_date: endDate, updated_at: summary.updated_at });
    expect(ended.status).toBe(200);
    expect(ended.json.ended_on).toBe(endDate);

    await admin.query(`UPDATE entry_series SET generated_through = $2 WHERE id = $1`, [seriesId, today]);
    const after = await seriesLines(seriesId);
    expect(after.map((line) => line.competence_date)).toEqual(lines.slice(0, 3).map((line) => line.competence_date));

    const again = await call(ids.ownerA, 'POST', `/series/${seriesId}/end`, { end_date: endDate, updated_at: ended.json.updated_at });
    expect(again.status).toBe(409);
  });
});

describe('installment plans', () => {
  it('refuses a recurring entry from staff but lets them sell in installments, pending', async () => {
    expect((await call(ids.staffA, 'POST', '/ledgers', rentBody())).status).toBe(403);

    const created = await call(ids.staffA, 'POST', '/ledgers', saleBody);
    expect(created.status).toBe(201);
    expect(created.json.series).toMatchObject({ kind: 'installments', index: 0, count: 3 });
    expect(created.json.payment_date).toBe(today);

    const mine = await call(ids.staffA, 'GET', '/ledgers/mine?limit=20');
    const plan = (mine.json as Line[]).filter((line) => line.series?.id === created.json.series.id);
    expect(plan.map((line) => [line.competence_date, line.total, line.payment_date, line.approval_status])).toEqual([
      [addMonths(today, 2), '100.00', null, 'pending'],
      [addMonths(today, 1), '100.00', null, 'pending'],
      [today, '100.00', today, 'pending'],
    ]);
  });

  it('is reviewed as one plan by the owner', async () => {
    const pending = await call(ids.ownerA, 'GET', '/ledgers/pending');
    const plan = (pending.json as Line[]).filter((line) => line.series?.kind === 'installments');
    expect(plan).toHaveLength(3);
    const version = plan.map((line) => line.updated_at).sort().reverse()[0];

    const reviewed = await call(ids.ownerA, 'PATCH', `/ledgers/${plan[1].entry_group_id}/review`, {
      status: 'approved',
      updated_at: version,
    });
    expect(reviewed.status).toBe(200);
    const after = await call(ids.ownerA, 'GET', '/ledgers/pending');
    expect((after.json as Line[]).filter((line) => line.series?.kind === 'installments')).toHaveLength(0);
    const lines = await seriesLines(plan[0].series!.id);
    expect(lines.every((line) => line.approval_status === 'approved')).toBe(true);
  });
});

describe('row-level security on series', () => {
  it('shows staff only their own series and another business none', async () => {
    const asStaff = await withIdentity({ userId: ids.staffA, businessId: ids.businessA }, async () =>
      (await db().query<{ kind: string; created_by_user_id: string }>('SELECT kind, created_by_user_id FROM entry_series')).rows
    );
    expect(asStaff.length).toBeGreaterThan(0);
    expect(asStaff.every((row) => row.created_by_user_id === ids.staffA && row.kind === 'installments')).toBe(true);

    const asOtherBusiness = await withIdentity({ userId: ids.ownerB, businessId: ids.businessB }, async () => ({
      series: (await db().query('SELECT id FROM entry_series')).rows.length,
      occurrences: (await db().query('SELECT id FROM entry_series_occurrences')).rows.length,
    }));
    expect(asOtherBusiness).toEqual({ series: 0, occurrences: 0 });
  });

  it('refuses a recurring series inserted by staff, a hard delete, and staff updates', async () => {
    const insert = withIdentity({ userId: ids.staffA, businessId: ids.businessA }, async () => {
      await db().query(
        `INSERT INTO entry_series (business_id, kind, template, frequency, interval_count, start_date, created_by_user_id)
         VALUES ($1, 'recurring', '{}'::jsonb, 'month', 1, $2, $3)`,
        [ids.businessA, today, ids.staffA]
      );
    });
    await expect(insert).rejects.toThrow(/row-level security/);

    const remove = withIdentity({ userId: ids.ownerA, businessId: ids.businessA }, async () => {
      await db().query('DELETE FROM entry_series_occurrences');
    });
    await expect(remove).rejects.toThrow(/permission denied/);

    const updated = await withIdentity({ userId: ids.staffA, businessId: ids.businessA }, async () =>
      (await db().query(`UPDATE entry_series SET ended_on = $1`, [today])).rowCount
    );
    expect(updated).toBe(0);
  });

  it('keeps staff away from the series route', async () => {
    expect((await call(ids.staffA, 'GET', '/series')).status).toBe(403);
  });
});
