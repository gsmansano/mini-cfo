import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Hono } from 'hono';
import { Pool } from 'pg';
import { deleteTestCategories, insertTestCategory } from './categories.fixture';
import { pool } from './client';
import { deleteTestCredentials, sessionHeaders } from './session.fixture';
import { authMiddleware } from '../middleware/auth';
import { cardFeesRoute } from '../routes/card_fees';
import { savedCardsRoute } from '../routes/saved_cards';
import { ledgersRoute } from '../routes/ledgers';
import { metricsRoute } from '../routes/metrics';
import { seriesRoute } from '../routes/series';
import { serverToday } from '../utils/today';
import { addDays } from '../core/finance/schedule';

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
};

const CREDIT = 'Cartão de crédito';
const DEBIT = 'Cartão de débito';

const app = new Hono();
app.use('*', authMiddleware);
app.route('/card-fees', cardFeesRoute);
app.route('/saved-cards', savedCardsRoute);
app.route('/ledgers', ledgersRoute);
app.route('/metrics', metricsRoute);
app.route('/series', seriesRoute);

async function call(userId: string, method: string, path: string, body?: unknown, businessId = ids.businessA) {
  const res = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(await sessionHeaders(admin, userId, businessId)) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

const owner = (method: string, path: string, body?: unknown) => call(ids.ownerA, method, path, body);
const staff = (method: string, path: string, body?: unknown) => call(ids.staffA, method, path, body);

type Rates = { debit_rate: number; credit_1x_rate: number; credit_12x_rate: number };

async function versions(userId = ids.ownerA, businessId = ids.businessA) {
  const { json } = await call(userId, 'GET', '/card-fees', undefined, businessId);
  const simple = json.tables.find((table: { kind: string }) => table.kind === 'simple');
  return { settings: json.updated_at as string | null, simple: (simple?.updated_at ?? null) as string | null };
}

async function saveSimple(rates: Rates, userId = ids.ownerA, businessId = ids.businessA) {
  const { simple } = await versions(userId, businessId);
  return call(userId, 'PUT', '/card-fees/simple', { ...rates, updated_at: simple }, businessId);
}

async function setMode(mode: string, userId = ids.ownerA, businessId = ids.businessA) {
  const { settings } = await versions(userId, businessId);
  return call(userId, 'PUT', '/card-fees/mode', { mode, updated_at: settings }, businessId);
}

const sale = (payments: unknown[], amount = 100) => ({
  description: 'Venda no cartão',
  entry_type: 'inflow',
  competence_date: '2026-11-10',
  payment_date: '2026-11-10',
  items: [{ category_id: ids.salesA, amount }],
  payments,
});

const expense = (payments: unknown[]) => ({
  description: 'Material',
  entry_type: 'outflow',
  competence_date: '2026-11-10',
  payment_date: '2026-11-10',
  items: [{ category_id: ids.billsA, amount: 50 }],
  payments,
});

type Group = {
  entry_group_id: string;
  description: string;
  entry_type: string;
  competence_date: string;
  payment_date: string | null;
  updated_at: string;
  items: { id: string; category_id: string; amount: string }[];
  payments: Record<string, unknown>[];
};

const editBody = (group: Group, changes: Record<string, unknown>) => ({
  description: group.description,
  entry_type: group.entry_type,
  competence_date: group.competence_date,
  payment_date: group.payment_date,
  items: group.items.map((item) => ({ id: item.id, category_id: item.category_id, amount: Number(item.amount) })),
  payments: group.payments.map((payment) => ({
    payment_method: payment.payment_method,
    amount: Number(payment.amount),
    card_installments: payment.card_installments,
    card_fee_table_id: payment.card_fee_table_id,
  })),
  updated_at: group.updated_at,
  ...changes,
});

let earlySale: Group;
let ownerSale: Group;
let recurringSeriesId: string;

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'Card A'), ($2, 'Card B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'Card user')`, [userId, `${userId}@card.test`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  await insertTestCategory(admin, {
    id: ids.salesA,
    businessId: ids.businessA,
    name: 'Consulta',
    direction: 'inflow',
    group: 'Faturamento',
    createdBy: ids.ownerA,
  });
  await insertTestCategory(admin, {
    id: ids.billsA,
    businessId: ids.businessA,
    name: 'Material',
    direction: 'outflow',
    group: 'Despesas',
    createdBy: ids.ownerA,
  });
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM entry_series_occurrences WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM entry_series WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM card_fee_changes WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM card_fee_settings WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM card_fee_rates WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM card_fee_tables WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM saved_cards WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCategories(admin, businesses);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await deleteTestCredentials(admin, '%@card.test');
  await admin.query(`DELETE FROM users WHERE email LIKE '%@card.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('card fee settings', () => {
  it('starts off, and a sale typed now carries no fee', async () => {
    expect((await owner('GET', '/card-fees')).json).toMatchObject({ mode: 'off', tables: [] });
    const created = await owner('POST', '/ledgers', sale([{ payment_method: 'Pix', amount: 100 }]));
    expect(created.status).toBe(201);
    earlySale = created.json;
  });

  it('lets only the owner change rates, mode and cards', async () => {
    expect((await staff('PUT', '/card-fees/simple', { debit_rate: 1, credit_1x_rate: 2, credit_12x_rate: 3, updated_at: null })).status).toBe(403);
    expect((await staff('PUT', '/card-fees/mode', { mode: 'simple', updated_at: null })).status).toBe(403);
    expect((await staff('GET', '/card-fees/changes')).status).toBe(403);
    expect((await staff('POST', '/saved-cards', { nickname: 'X', kind: 'credit' })).status).toBe(403);
  });

  it('refuses to turn a mode on before rates exist, and rates above 30%', async () => {
    expect((await setMode('simple')).json.error.details.reason).toBe('no_rates');
    expect((await saveSimple({ debit_rate: 49.9, credit_1x_rate: 2, credit_12x_rate: 3 })).status).toBe(400);
  });

  it('saves simple rates with estimates, turns the mode on and logs it', async () => {
    const saved = await saveSimple({ debit_rate: 1.99, credit_1x_rate: 3.49, credit_12x_rate: 12.49 });
    expect(saved.status).toBe(200);
    expect(saved.json.tables[0].credit_rates[1]).toEqual({ installments: 2, rate: 4.308, is_estimate: true });
    const on = await setMode('simple');
    expect(on.json.mode).toBe('simple');
    const changes = await owner('GET', '/card-fees/changes');
    expect(changes.json[0]).toMatchObject({ subject: 'settings', new_values: { mode: 'simple' } });
  });

  it('refuses a mode or rate save made from an old copy of the settings', async () => {
    const before = await versions();
    expect((await saveSimple({ debit_rate: 1.99, credit_1x_rate: 3.49, credit_12x_rate: 12.9 })).status).toBe(200);
    const staleRates = await owner('PUT', '/card-fees/simple', {
      debit_rate: 1.99,
      credit_1x_rate: 3.49,
      credit_12x_rate: 12.49,
      updated_at: before.simple,
    });
    expect(staleRates.status).toBe(409);
    expect(staleRates.json.error.details.reason).toBe('changed');
    const missingVersion = await owner('PUT', '/card-fees/simple', {
      debit_rate: 1.99,
      credit_1x_rate: 3.49,
      credit_12x_rate: 12.49,
      updated_at: null,
    });
    expect(missingVersion.status).toBe(409);
    expect((await saveSimple({ debit_rate: 1.99, credit_1x_rate: 3.49, credit_12x_rate: 12.49 })).status).toBe(200);

    expect((await setMode('off')).status).toBe(200);
    const staleMode = await owner('PUT', '/card-fees/mode', { mode: 'off', updated_at: before.settings });
    expect(staleMode.status).toBe(409);
    expect(staleMode.json.error.details.reason).toBe('changed');
    expect((await owner('PUT', '/card-fees/mode', { mode: 'simple', updated_at: null })).status).toBe(409);
    expect((await setMode('simple')).json.mode).toBe('simple');
  });

  it('shows staff the mode but never the rates', async () => {
    const seen = await staff('GET', '/card-fees');
    expect(seen.json).toEqual({ mode: 'simple', default_fee_table_id: null, tables: [] });
  });
});

describe('fees on sales', () => {
  it('stores the fee on an owner sale paid by credit card', async () => {
    const created = await owner('POST', '/ledgers', sale([{ payment_method: CREDIT, amount: 100, card_installments: 2 }]));
    expect(created.status).toBe(201);
    expect(created.json.payments[0]).toMatchObject({
      card_installments: 2,
      card_fee_rate: '4.308',
      card_fee_amount: '4.31',
      card_fee_estimated: true,
      card_fee_table_name: 'Simples',
    });
    ownerSale = created.json;
  });

  it('stores the fee on a staff sale but hides it from staff', async () => {
    const created = await staff('POST', '/ledgers', sale([{ payment_method: DEBIT, amount: 100 }]));
    expect(created.status).toBe(201);
    expect(created.json.payments[0]).not.toHaveProperty('card_fee_amount');
    expect(created.json.payments[0]).not.toHaveProperty('card_fee_rate');
    const mine = await staff('GET', '/ledgers/mine');
    expect(mine.json[0].payments[0]).not.toHaveProperty('card_fee_amount');
    const { rows } = await admin.query(
      `SELECT card_fee_amount::text AS fee FROM ledger_entry_payments WHERE entry_group_id = $1`,
      [created.json.entry_group_id]
    );
    expect(rows[0].fee).toBe('1.99');
  });

  it('refuses fee choices on expenses and installments on other methods', async () => {
    const onExpense = await owner('POST', '/ledgers', expense([{ payment_method: CREDIT, amount: 50, card_installments: 2 }]));
    expect(onExpense.json.error.details.reason).toBe('fee_on_expense');
    const onPix = await owner('POST', '/ledgers', sale([{ payment_method: 'Pix', amount: 100, card_installments: 2 }]));
    expect(onPix.json.error.details.reason).toBe('not_a_card');
  });

  it('leaves the fee alone when only the description changes', async () => {
    const edited = await owner('PATCH', `/ledgers/${ownerSale.entry_group_id}`, editBody(ownerSale, { description: 'Outra' }));
    expect(edited.status).toBe(200);
    expect(edited.json.payments[0].card_fee_amount).toBe('4.31');
    ownerSale = edited.json;
  });

  it('asks the owner to confirm a fee change, then recalculates with the stored rate', async () => {
    await saveSimple({ debit_rate: 1.99, credit_1x_rate: 5, credit_12x_rate: 16 });
    const body = editBody(ownerSale, {
      items: [{ id: ownerSale.items[0].id, category_id: ids.salesA, amount: 200 }],
      payments: [{ payment_method: CREDIT, amount: 200, card_installments: 2, card_fee_table_id: ownerSale.payments[0].card_fee_table_id }],
    });
    const asked = await owner('PATCH', `/ledgers/${ownerSale.entry_group_id}`, body);
    expect(asked.status).toBe(409);
    expect(asked.json.error.details).toEqual({ reason: 'fee_change', old_fee: '4.31', new_fee: '8.62' });
    const confirmed = await owner('PATCH', `/ledgers/${ownerSale.entry_group_id}`, { ...body, confirm_fee_change: true });
    expect(confirmed.status).toBe(200);
    expect(confirmed.json.payments[0]).toMatchObject({ card_fee_rate: '4.308', card_fee_amount: '8.62' });
    ownerSale = confirmed.json;
  });

  it('takes the current rate when the installments change', async () => {
    const body = editBody(ownerSale, {
      payments: [{ payment_method: CREDIT, amount: 200, card_installments: 12 }],
      confirm_fee_change: true,
    });
    const edited = await owner('PATCH', `/ledgers/${ownerSale.entry_group_id}`, body);
    expect(edited.json.payments[0]).toMatchObject({ card_installments: 12, card_fee_rate: '16.000', card_fee_amount: '32.00' });
  });

  it('never charges a sale typed before fees were turned on', async () => {
    const body = editBody(earlySale, { payments: [{ payment_method: CREDIT, amount: 100, card_installments: 3 }] });
    const edited = await owner('PATCH', `/ledgers/${earlySale.entry_group_id}`, body);
    expect(edited.status).toBe(200);
    expect(edited.json.payments[0]).toMatchObject({ card_installments: null, card_fee_amount: null });
  });

  it('prices each generated sale of a recurring card sale', async () => {
    const start = addDays(serverToday(), -20);
    const created = await owner('POST', '/ledgers', {
      ...sale([{ payment_method: CREDIT, amount: 100, card_installments: 1 }]),
      competence_date: start,
      payment_date: null,
      schedule: { kind: 'recurring', frequency: 'month', interval: 1, count: 3 },
    });
    expect(created.status).toBe(201);
    const { rows } = await admin.query(
      `SELECT p.card_fee_amount::text AS fee
       FROM ledger_entry_payments p
       JOIN entry_series_occurrences o ON o.entry_group_id = p.entry_group_id
       WHERE o.series_id = $1`,
      [created.json.series.id]
    );
    expect(rows.map((row) => row.fee)).toEqual(['5.00', '5.00', '5.00']);
    recurringSeriesId = created.json.series.id;
  });

  it('asks before a template edit changes the fees of the next open sales, and keeps the card choice', async () => {
    const current = async () =>
      (await owner('GET', '/series')).json.find((series: { id: string }) => series.id === recurringSeriesId);
    const fees = async () =>
      (
        await admin.query(
          `SELECT p.card_fee_amount::text AS fee, p.card_installments
           FROM ledger_entry_payments p
           JOIN entry_series_occurrences o ON o.entry_group_id = p.entry_group_id
           WHERE o.series_id = $1 AND p.deleted_at IS NULL
           ORDER BY o.occurrence_index`,
          [recurringSeriesId]
        )
      ).rows;
    const template = (series: { updated_at: string }, payment: Record<string, unknown>, extra = {}) => ({
      description: 'Venda no cartão todo mês',
      items: [{ category_id: ids.salesA, amount: 100 }],
      payments: [{ payment_method: CREDIT, amount: 100, ...payment }],
      updated_at: series.updated_at,
      ...extra,
    });

    let series = await current();
    expect(series.payments[0].card_installments).toBe(1);
    expect((await owner('PATCH', `/series/${recurringSeriesId}`, template(series, { card_installments: 1 }))).status).toBe(200);

    series = await current();
    const asked = await owner('PATCH', `/series/${recurringSeriesId}`, template(series, { card_installments: 2 }));
    expect(asked.status).toBe(409);
    expect(asked.json.error.details).toMatchObject({ reason: 'fee_change', old_fee: '10.00', new_fee: '12.00', count: 2 });
    expect((await fees()).map((row) => row.fee)).toEqual(['5.00', '5.00', '5.00']);

    const confirmed = await owner(
      'PATCH',
      `/series/${recurringSeriesId}`,
      template(series, { card_installments: 2 }, { confirm_fee_change: true })
    );
    expect(confirmed.status).toBe(200);
    expect(await fees()).toEqual([
      { fee: '5.00', card_installments: 1 },
      { fee: '6.00', card_installments: 2 },
      { fee: '6.00', card_installments: 2 },
    ]);
  });
});

describe('full mode', () => {
  it('starts from a copy of the simple rates named Padrão and drops the simple table', async () => {
    const full = await setMode('full');
    expect(full.status).toBe(200);
    expect(full.json.tables).toHaveLength(1);
    expect(full.json.tables[0]).toMatchObject({ name: 'Padrão', kind: 'full', debit_rate: 1.99 });
    expect(full.json.default_fee_table_id).toBe(full.json.tables[0].id);
    const seen = await staff('GET', '/card-fees');
    expect(seen.json.tables).toEqual([{ id: full.json.tables[0].id, name: 'Padrão' }]);
  });

  it('refuses a fee table from another business', async () => {
    await saveSimple({ debit_rate: 1, credit_1x_rate: 2, credit_12x_rate: 3 }, ids.ownerB, ids.businessB);
    const other = await setMode('full', ids.ownerB, ids.businessB);
    const otherTable = other.json.tables[0].id;
    const created = await owner('POST', '/ledgers', sale([{ payment_method: DEBIT, amount: 100, card_fee_table_id: otherTable }]));
    expect(created.status).toBe(400);
    expect(created.json.error.details.reason).toBe('table_not_found');
  });

  it('refuses a table edit made before another edit changed only its credit rates', async () => {
    const [table] = (await owner('GET', '/card-fees')).json.tables;
    const rates = table.credit_rates.map((rate: { rate: number }) => rate.rate);
    const change = { name: table.name, debit_rate: table.debit_rate, updated_at: table.updated_at };
    const first = await owner('PATCH', `/card-fees/tables/${table.id}`, { ...change, credit_rates: [rates[0] + 0.1, ...rates.slice(1)] });
    expect(first.status).toBe(200);
    const stale = await owner('PATCH', `/card-fees/tables/${table.id}`, { ...change, credit_rates: rates });
    expect(stale.status).toBe(409);
    expect(stale.json.error.details.reason).toBe('changed');
  });

  it('keeps the last table while fees are on', async () => {
    const settings = await owner('GET', '/card-fees');
    const [table] = settings.json.tables;
    const refused = await owner('DELETE', `/card-fees/tables/${table.id}`, { updated_at: table.updated_at });
    expect(refused.json.error.details.reason).toBe('last_table');
  });
});

describe('saved cards', () => {
  let card: { id: string };

  it('lets staff pick an owner-saved card on spending', async () => {
    const created = await owner('POST', '/saved-cards', { nickname: 'Nubank', bank: 'Nubank', kind: 'credit' });
    expect(created.status).toBe(201);
    card = created.json;
    expect((await staff('GET', '/saved-cards')).json).toMatchObject({ cards: [{ nickname: 'Nubank' }], deleted: [] });
    const spent = await staff('POST', '/ledgers', expense([{ payment_method: CREDIT, amount: 50, saved_card_id: card.id }]));
    expect(spent.status).toBe(201);
    expect(spent.json.payments[0]).toMatchObject({ saved_card_id: card.id, saved_card_nickname: 'Nubank' });
  });

  it('refuses a saved card on a sale, with the wrong method, or from another business', async () => {
    const onSale = await owner('POST', '/ledgers', sale([{ payment_method: CREDIT, amount: 100, saved_card_id: card.id }]));
    expect(onSale.json.error.details.reason).toBe('card_on_income');
    const mismatch = await owner('POST', '/ledgers', expense([{ payment_method: DEBIT, amount: 50, saved_card_id: card.id }]));
    expect(mismatch.json.error.details.reason).toBe('card_method_mismatch');
    const otherCard = await call(ids.ownerB, 'POST', '/saved-cards', { nickname: 'Outro', kind: 'credit' }, ids.businessB);
    const foreign = await owner('POST', '/ledgers', expense([{ payment_method: CREDIT, amount: 50, saved_card_id: otherCard.json.id }]));
    expect(foreign.json.error.details.reason).toBe('card_not_found');
  });

  it('refuses a repeated nickname and a deleted card on new spending', async () => {
    expect((await owner('POST', '/saved-cards', { nickname: ' nubank ', kind: 'debit' })).status).toBe(409);
    const current = await owner('GET', '/saved-cards');
    const deleted = await owner('DELETE', `/saved-cards/${card.id}`, { updated_at: current.json.cards[0].updated_at });
    expect(deleted.status).toBe(200);
    const spent = await owner('POST', '/ledgers', expense([{ payment_method: CREDIT, amount: 50, saved_card_id: card.id }]));
    expect(spent.json.error.details.reason).toBe('card_not_found');
  });
});

describe('dashboard', () => {
  it('counts sales after card fees and reports the fees paid', async () => {
    const res = await owner('GET', '/metrics?period=month&year=2026&month=11&today=2026-12-06');
    expect(res.status).toBe(200);
    expect(res.json.totals.inflow).toBe('268.00');
    expect(res.json.card_fees).toEqual({ total: '32.00', estimated: false, turned_on: null });
  });

  it('says when fees were turned on inside the period', async () => {
    const today = serverToday();
    const from = new Date(Date.now() - 300 * 86400000).toISOString().slice(0, 10);
    const res = await owner('GET', `/metrics?period=range&from=${from}&to=${today}&today=${today}`);
    expect(res.json.card_fees.turned_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
