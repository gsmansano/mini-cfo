import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/entry_groups', () => ({
  insertEntryGroup: vi.fn(),
  fetchEntryGroup: vi.fn(),
  fetchPendingGroups: vi.fn(),
  fetchLedgerPage: vi.fn(),
  fetchOwnRecentGroups: vi.fn(),
  fetchActiveCategories: vi.fn(),
  countDuplicateGroups: vi.fn(),
  lockEntryGroup: vi.fn(),
  reviewEntryGroup: vi.fn(),
  replaceEntryGroup: vi.fn(),
  softDeleteEntryGroup: vi.fn(),
  setEntryGroupPaymentDate: vi.fn(),
}));

vi.mock('../db/card_fees', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../db/card_fees')>()),
  fetchFeeConfig: vi.fn(async () => null),
  feeModeAt: vi.fn(async () => 'off'),
}));

vi.mock('../db/saved_cards', () => ({
  fetchUsableCardKinds: vi.fn(async () => new Map()),
}));

vi.mock('../db/series', () => ({
  lockPendingPlan: vi.fn(async () => null),
  markOccurrenceEdited: vi.fn(async () => undefined),
  insertSeries: vi.fn(),
  generateOccurrences: vi.fn(),
  setGeneratedThrough: vi.fn(),
  templateOccurrence: vi.fn(),
  lockSeriesGuess: vi.fn(async () => null),
  updateSeriesTemplate: vi.fn(),
  rewriteOpenOccurrences: vi.fn(),
}));

import {
  insertEntryGroup,
  fetchEntryGroup,
  fetchPendingGroups,
  fetchLedgerPage,
  fetchOwnRecentGroups,
  fetchActiveCategories,
  countDuplicateGroups,
  lockEntryGroup,
  reviewEntryGroup,
  replaceEntryGroup,
  softDeleteEntryGroup,
  setEntryGroupPaymentDate,
  type LockedGroup,
} from '../db/entry_groups';
import { ledgersRoute } from './ledgers';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';
const USER_ID = '33333333-cccc-3333-cccc-333333333333';
const OTHER_USER_ID = '22222222-bbbb-2222-bbbb-222222222222';
const CATEGORY_ID = '44444444-4444-4444-4444-444444444444';
const OTHER_CATEGORY_ID = '11111111-1111-1111-1111-111111111111';
const GROUP_ID = '66666666-6666-6666-6666-666666666666';
const ROW_ID = '77777777-7777-7777-7777-777777777777';
const VERSION = '2026-06-01T12:00:00.000Z';

const validBody = {
  description: 'Serviço Básico',
  entry_type: 'inflow',
  competence_date: '2026-06-01',
  payment_date: '2026-06-01',
  items: [{ category_id: CATEGORY_ID, amount: 150.5 }],
  payments: [{ payment_method: 'Pix', amount: 150.5 }],
};

const splitBody = {
  ...validBody,
  items: [
    { category_id: CATEGORY_ID, amount: 120 },
    { category_id: OTHER_CATEGORY_ID, amount: 50 },
  ],
  payments: [
    { payment_method: 'Dinheiro', amount: 85 },
    { payment_method: 'Cartão Crédito', amount: 85 },
  ],
};

function buildApp(role: string) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('user', { userId: USER_ID, role, businessId: BUSINESS_ID });
    await next();
  });
  app.route('/ledgers', ledgersRoute);
  return app;
}

function send(method: string, path: string, body: unknown, role: string) {
  return buildApp(role).request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const post = (body: unknown, role = 'staff') => send('POST', '/ledgers', body, role);

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  const json = await res.json();
  expect(json.error.code).toBe(code);
  expect(json.error).toHaveProperty('message');
  expect(json.error).toHaveProperty('details');
  return json;
}

function lockedGroup(overrides: Partial<LockedGroup> = {}): LockedGroup {
  return {
    rows: [
      {
        id: ROW_ID,
        category_id: CATEGORY_ID,
        amount: '150.50',
        created_by_user_id: USER_ID,
        approval_status: 'pending',
        approved_by_user_id: null,
        approved_at: null,
      },
    ],
    payments: [{ payment_method: 'Pix', amount: '150.50' }],
    versionMatches: true,
    approvalStatus: 'pending',
    createdByUserId: USER_ID,
    updatedAt: new Date(VERSION),
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(fetchActiveCategories)
    .mockReset()
    .mockImplementation(async (_businessId, ids) => ids.map((id) => ({ id, group_name: 'Contas', direction: 'inflow', expense_type: null })));
  vi.mocked(insertEntryGroup).mockReset().mockResolvedValue({ entry_group_id: GROUP_ID, payments: [] } as never);
  vi.mocked(fetchEntryGroup).mockReset().mockResolvedValue({ entry_group_id: GROUP_ID, payments: [] } as never);
  vi.mocked(lockEntryGroup).mockReset().mockResolvedValue(lockedGroup());
  vi.mocked(reviewEntryGroup).mockReset().mockResolvedValue();
  vi.mocked(replaceEntryGroup).mockReset().mockResolvedValue();
  vi.mocked(softDeleteEntryGroup).mockReset().mockResolvedValue();
  vi.mocked(setEntryGroupPaymentDate).mockReset().mockResolvedValue();
});

describe('POST /ledgers validation', () => {
  const expectInvalid = async (body: unknown) => {
    await expectError(await post(body), 400, 'VALIDATION_ERROR');
    expect(insertEntryGroup).not.toHaveBeenCalled();
  };

  it('rejects unknown fields, at the top and inside lines', async () => {
    await expectInvalid({ ...validBody, approval_status: 'approved' });
    await expectInvalid({ ...validBody, 'amount) VALUES (1); --': 1 });
    await expectInvalid({ ...validBody, items: [{ ...validBody.items[0], business_id: BUSINESS_ID }] });
    await expectInvalid({ ...validBody, items: [{ ...validBody.items[0], id: ROW_ID }] });
    await expectInvalid({ ...validBody, payments: [{ ...validBody.payments[0], entry_group_id: GROUP_ID }] });
  });

  it('rejects zero, negative, non-numeric and over-precise amounts on items and payments', async () => {
    for (const amount of [0, -10, '150', 1.005, 1e14]) {
      await expectInvalid({ ...validBody, items: [{ category_id: CATEGORY_ID, amount }] });
      await expectInvalid({ ...validBody, payments: [{ payment_method: 'Pix', amount }] });
    }
  });

  it('rejects invalid dates', async () => {
    await expectInvalid({ ...validBody, competence_date: '2026-02-30' });
    await expectInvalid({ ...validBody, competence_date: '01/06/2026' });
    await expectInvalid({ ...validBody, payment_date: 'tomorrow' });
  });

  it('rejects missing or empty lines and blank text', async () => {
    const { items: _items, ...withoutItems } = validBody;
    await expectInvalid(withoutItems);
    await expectInvalid({ ...validBody, items: [] });
    await expectInvalid({ ...validBody, payments: [] });
    await expectInvalid({ ...validBody, description: '   ' });
    await expectInvalid({ ...validBody, payments: [{ payment_method: '  ', amount: 150.5 }] });
  });

  it('caps the number of item and payment lines', async () => {
    await expectInvalid({ ...validBody, items: Array(21).fill({ category_id: CATEGORY_ID, amount: 1 }) });
    await expectInvalid({ ...validBody, payments: Array(11).fill({ payment_method: 'Pix', amount: 1 }) });
  });

  it('rejects an unknown entry type', async () => {
    await expectInvalid({ ...validBody, entry_type: 'transfer' });
  });

  it('rejects a body that is not JSON', async () => {
    await expectError(await post('not json'), 400, 'BAD_REQUEST');
  });
});

describe('POST /ledgers totals and categories', () => {
  it('blocks payments that do not add up to the items, with both totals', async () => {
    const json = await expectError(
      await post({ ...splitBody, payments: [{ payment_method: 'Pix', amount: 169.99 }] }),
      400,
      'VALIDATION_ERROR'
    );
    expect(json.error.details).toEqual({ field: 'payments', items_total: '170.00', payments_total: '169.99' });
    expect(insertEntryGroup).not.toHaveBeenCalled();
  });

  it('refuses a paid entry still marked as Boleto, but keeps it for an open bill', async () => {
    const boleto = [{ payment_method: ' boleto ', amount: 150.5 }];
    const json = await expectError(await post({ ...validBody, payments: boleto }), 400, 'VALIDATION_ERROR');
    expect(json.error.details).toEqual({ field: 'payments', reason: 'boleto_paid' });
    expect(insertEntryGroup).not.toHaveBeenCalled();

    expect((await post({ ...validBody, payment_date: null, payments: boleto })).status).toBe(201);
  });

  it('rejects a category from another business or not active', async () => {
    vi.mocked(fetchActiveCategories).mockResolvedValue([{ id: CATEGORY_ID, group_name: 'Contas', direction: 'inflow' }]);
    await expectError(await post(splitBody), 400, 'VALIDATION_ERROR');
    expect(fetchActiveCategories).toHaveBeenCalledWith(BUSINESS_ID, [CATEGORY_ID, OTHER_CATEGORY_ID], []);
    expect(insertEntryGroup).not.toHaveBeenCalled();
  });

  it('rejects an item whose category direction does not match the entry type', async () => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_b, ids) =>
      ids.map((id) => ({ id, group_name: 'Contas', direction: id === OTHER_CATEGORY_ID ? 'outflow' : 'inflow' }))
    );
    await expectError(await post(splitBody), 400, 'VALIDATION_ERROR');
    expect(insertEntryGroup).not.toHaveBeenCalled();
  });
});

describe('POST /ledgers personal spending', () => {
  const expenseBody = {
    ...splitBody,
    entry_type: 'outflow',
    items: [
      { category_id: CATEGORY_ID, amount: 120 },
      { category_id: OTHER_CATEGORY_ID, amount: 50 },
    ],
  };

  it('refuses an entry that mixes personal and business items', async () => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_b, ids) =>
      ids.map((id) => ({ id, group_name: id === CATEGORY_ID ? 'Pessoal' : 'Contas', direction: 'outflow', expense_type: 'fixed' }))
    );
    const json = await expectError(await post(expenseBody), 400, 'VALIDATION_ERROR');
    expect(json.error.details).toEqual({ field: 'items', reason: 'personal_mixed' });
    expect(insertEntryGroup).not.toHaveBeenCalled();
  });

  it('accepts an entry with only personal items, from staff too', async () => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_b, ids) =>
      ids.map((id) => ({ id, group_name: 'Pessoal', direction: 'outflow', expense_type: 'variable' }))
    );
    expect((await post(expenseBody, 'staff')).status).toBe(201);
  });
});

describe('POST /ledgers insert', () => {
  it('gives each expense item its category type unless the item sets its own', async () => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_b, ids) =>
      ids.map((id) => ({ id, group_name: 'Contas', direction: 'outflow', expense_type: id === CATEGORY_ID ? 'fixed' : 'variable' }))
    );
    const body = {
      ...splitBody,
      entry_type: 'outflow',
      items: [
        { category_id: CATEGORY_ID, amount: 120 },
        { category_id: OTHER_CATEGORY_ID, amount: 50, expense_type: 'exceptional' },
      ],
    };
    const res = await post(body);
    expect(res.status).toBe(201);
    expect(vi.mocked(insertEntryGroup).mock.calls[0][0].items).toEqual([
      { categoryId: CATEGORY_ID, amount: '120.00', expenseType: 'fixed' },
      { categoryId: OTHER_CATEGORY_ID, amount: '50.00', expenseType: 'exceptional' },
    ]);
  });

  it('refuses an expense type on an income item', async () => {
    const body = { ...validBody, items: [{ category_id: CATEGORY_ID, amount: 150.5, expense_type: 'fixed' }] };
    const json = await expectError(await post(body), 400, 'VALIDATION_ERROR');
    expect(json.error.details).toEqual({ field: 'items' });
    expect(insertEntryGroup).not.toHaveBeenCalled();
  });

  it('refuses an unknown expense type', async () => {
    const body = { ...validBody, entry_type: 'outflow', items: [{ category_id: CATEGORY_ID, amount: 150.5, expense_type: 'monthly' }] };
    await expectError(await post(body), 400, 'VALIDATION_ERROR');
    expect(fetchActiveCategories).not.toHaveBeenCalled();
  });

  it('saves a split entry in one go, leaving the item payment method empty', async () => {
    const res = await post(splitBody);
    expect(res.status).toBe(201);
    expect(insertEntryGroup).toHaveBeenCalledWith({
      businessId: BUSINESS_ID,
      userId: USER_ID,
      approvalStatus: 'pending',
      fields: {
        description: 'Serviço Básico',
        entryType: 'inflow',
        competenceDate: '2026-06-01',
        paymentDate: '2026-06-01',
        itemPaymentMethod: null,
      },
      items: [
        { categoryId: CATEGORY_ID, amount: '120.00', expenseType: null },
        { categoryId: OTHER_CATEGORY_ID, amount: '50.00', expenseType: null },
      ],
      payments: [
        expect.objectContaining({ paymentMethod: 'Dinheiro', amount: '85.00', cardFeeAmount: null }),
        expect.objectContaining({ paymentMethod: 'Cartão Crédito', amount: '85.00', cardFeeAmount: null }),
      ],
    });
  });

  it('keeps the single payment method on the item and starts owner entries approved', async () => {
    const { payment_date: _omit, ...withoutPaymentDate } = validBody;
    expect((await post(withoutPaymentDate, 'owner')).status).toBe(201);
    const call = vi.mocked(insertEntryGroup).mock.calls[0][0];
    expect(call.approvalStatus).toBe('approved');
    expect(call.fields.itemPaymentMethod).toBe('Pix');
    expect(call.fields.paymentDate).toBeNull();
  });
});

describe('GET /ledgers/pending', () => {
  it('forbids staff', async () => {
    vi.mocked(fetchPendingGroups).mockReset();
    await expectError(await buildApp('staff').request('/ledgers/pending'), 403, 'FORBIDDEN');
    expect(fetchPendingGroups).not.toHaveBeenCalled();
  });

  it('scopes the pending queue to the caller business', async () => {
    vi.mocked(fetchPendingGroups).mockReset().mockResolvedValue([]);
    expect((await buildApp('owner').request('/ledgers/pending')).status).toBe(200);
    expect(fetchPendingGroups).toHaveBeenCalledWith(BUSINESS_ID);
  });
});

describe('GET /ledgers', () => {
  const list = (query = '', role = 'owner') => buildApp(role).request(`/ledgers${query}`);

  beforeEach(() => {
    vi.mocked(fetchLedgerPage)
      .mockReset()
      .mockImplementation(async (filter) => ({ items: [], total: 0, limit: filter.limit, offset: filter.offset }));
  });

  it('forbids staff and viewers before reading the query', async () => {
    for (const role of ['staff', 'viewer', 'admin']) {
      const res = await list('?limit=abc', role);
      expect(res.status).toBe(403);
      expect((await res.json()).error.code).toBe('FORBIDDEN');
    }
    expect(fetchLedgerPage).not.toHaveBeenCalled();
  });

  it('defaults to the first page of 50 with no filters, scoped to the caller business', async () => {
    const res = await list();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [], total: 0, limit: 50, offset: 0 });
    expect(fetchLedgerPage).toHaveBeenCalledWith({
      businessId: BUSINESS_ID,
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
    });
  });

  it('passes every filter through', async () => {
    const res = await list(
      `?limit=20&offset=40&from=2026-06-01&to=2026-06-30&q=%20p%C3%A3o%20&category_id=${CATEGORY_ID}&entry_type=inflow&status=rejected&payment=open&order=oldest&include_deleted=true`
    );
    expect(res.status).toBe(200);
    expect(fetchLedgerPage).toHaveBeenCalledWith({
      businessId: BUSINESS_ID,
      limit: 20,
      offset: 40,
      from: '2026-06-01',
      to: '2026-06-30',
      text: 'pão',
      categoryId: CATEGORY_ID,
      entryType: 'inflow',
      status: 'rejected',
      payment: 'open',
      order: 'oldest',
      includeDeleted: true,
    });
  });

  it('accepts a single day', async () => {
    expect((await list('?from=2026-06-05&to=2026-06-05')).status).toBe(200);
  });

  it('rejects bad paging, dates, filters and unknown parameters', async () => {
    for (const query of [
      '?limit=0',
      '?limit=101',
      '?limit=1.5',
      '?offset=-1',
      '?offset=1000001',
      '?from=2026-02-30',
      '?to=05/06/2026',
      '?from=2026-06-02&to=2026-06-01',
      '?q=%20%20',
      `?q=${'a'.repeat(101)}`,
      '?category_id=not-a-uuid',
      '?entry_type=transfer',
      '?status=deleted',
      '?include_deleted=1',
      '?include_deleted=yes',
      '?business_id=00000000-0000-0000-0000-000000000002',
      '?order=amount',
      '?payment=unpaid',
      '?payment=',
    ]) {
      const res = await list(query);
      expect(res.status, query).toBe(400);
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    }
    expect(fetchLedgerPage).not.toHaveBeenCalled();
  });
});

describe('PATCH /ledgers/:id/review', () => {
  const review = (body: unknown, role = 'owner', id = GROUP_ID) =>
    send('PATCH', `/ledgers/${id}/review`, body, role);

  it('forbids staff and former admin roles before reading the body', async () => {
    for (const role of ['staff', 'admin']) {
      await expectError(await review('not json', role), 403, 'FORBIDDEN');
    }
    expect(lockEntryGroup).not.toHaveBeenCalled();
  });

  it('requires a valid status and the version the owner saw', async () => {
    await expectError(await review({ status: 'approved' }), 400, 'VALIDATION_ERROR');
    await expectError(await review({ status: 'pending', updated_at: VERSION }), 400, 'VALIDATION_ERROR');
    await expectError(await review({ status: 'approved', updated_at: 'yesterday' }), 400, 'VALIDATION_ERROR');
    expect(reviewEntryGroup).not.toHaveBeenCalled();
  });

  it('reviews the whole group within the caller business at the given version', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValue(lockedGroup({ createdByUserId: OTHER_USER_ID }));
    const res = await review({ status: 'rejected', updated_at: VERSION });
    expect(res.status).toBe(200);
    expect(lockEntryGroup).toHaveBeenCalledWith(BUSINESS_ID, GROUP_ID, VERSION);
    expect(reviewEntryGroup).toHaveBeenCalledWith(
      { businessId: BUSINESS_ID, groupId: GROUP_ID, userId: USER_ID },
      'rejected'
    );
    expect(fetchEntryGroup).toHaveBeenCalledWith(BUSINESS_ID, GROUP_ID);
  });

  it('returns 404 for a group outside the business or a malformed id', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValue(null);
    await expectError(await review({ status: 'approved', updated_at: VERSION }), 404, 'NOT_FOUND');
    await expectError(await review({ status: 'approved', updated_at: VERSION }, 'owner', 'abc'), 404, 'NOT_FOUND');
    expect(reviewEntryGroup).not.toHaveBeenCalled();
  });

  it('returns 409 "already reviewed" even when the version also changed', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValue(lockedGroup({ approvalStatus: 'approved', versionMatches: false }));
    const json = await expectError(await review({ status: 'rejected', updated_at: VERSION }), 409, 'CONFLICT');
    expect(json.error.message).toBe('Entry was already reviewed');
    expect(json.error.details.approval_status).toBe('approved');
    expect(reviewEntryGroup).not.toHaveBeenCalled();
  });

  it('returns 409 for a pending group that changed since it was loaded', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValue(lockedGroup({ versionMatches: false }));
    const json = await expectError(await review({ status: 'approved', updated_at: VERSION }), 409, 'CONFLICT');
    expect(json.error.message).toBe('Entry changed since it was loaded');
    expect(json.error.details).toEqual({ approval_status: 'pending', updated_at: VERSION });
    expect(reviewEntryGroup).not.toHaveBeenCalled();
  });
});

describe('GET /ledgers/mine', () => {
  const mine = (query = '') => buildApp('staff').request(`/ledgers/mine${query}`);

  beforeEach(() => {
    vi.mocked(fetchOwnRecentGroups).mockReset().mockResolvedValue([]);
  });

  it('returns the caller own groups for staff, with a default limit', async () => {
    expect((await mine()).status).toBe(200);
    expect(fetchOwnRecentGroups).toHaveBeenCalledWith(BUSINESS_ID, USER_ID, 5);
  });

  it('accepts a limit up to 20 and rejects anything else', async () => {
    expect((await mine('?limit=20')).status).toBe(200);
    for (const query of ['?limit=0', '?limit=21', '?limit=abc', '?user_id=x']) {
      expect((await mine(query)).status, query).toBe(400);
    }
  });
});

describe('POST /ledgers/duplicates', () => {
  const body = {
    entry_type: 'inflow',
    competence_date: '2026-06-01',
    description: 'Pão',
    items: [
      { category_id: CATEGORY_ID, amount: 120 },
      { category_id: OTHER_CATEGORY_ID, amount: 50 },
    ],
  };
  const check = (input: unknown, role = 'staff') => send('POST', '/ledgers/duplicates', input, role);

  beforeEach(() => {
    vi.mocked(countDuplicateGroups).mockReset().mockResolvedValue(2);
  });

  it('limits staff to their own groups and passes the whole item list', async () => {
    const res = await check(body);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 2 });
    expect(countDuplicateGroups).toHaveBeenCalledWith({
      businessId: BUSINESS_ID,
      onlyCreatedBy: USER_ID,
      entryType: 'inflow',
      competenceDate: '2026-06-01',
      description: 'Pão',
      items: [
        { categoryId: CATEGORY_ID, amount: '120.00' },
        { categoryId: OTHER_CATEGORY_ID, amount: '50.00' },
      ],
    });
  });

  it('checks the whole business for the owner', async () => {
    await check(body, 'owner');
    expect(vi.mocked(countDuplicateGroups).mock.calls[0][0].onlyCreatedBy).toBeNull();
  });

  it('rejects bad, missing or extra fields', async () => {
    for (const input of [
      { ...body, items: [] },
      { ...body, items: [{ category_id: 'x', amount: 1 }] },
      { ...body, entry_type: 'transfer' },
      { ...body, description: ' ' },
      { ...body, business_id: BUSINESS_ID },
    ]) {
      await expectError(await check(input), 400, 'VALIDATION_ERROR');
    }
    expect(countDuplicateGroups).not.toHaveBeenCalled();
  });
});

describe('PATCH /ledgers/:id', () => {
  const edit = (body: unknown, role = 'staff', id = GROUP_ID) => send('PATCH', `/ledgers/${id}`, body, role);
  const editBody = {
    ...validBody,
    items: [{ id: ROW_ID, category_id: CATEGORY_ID, amount: 150.5 }],
    updated_at: VERSION,
  };

  it('lets staff edit their own pending group, keeping unchanged payments', async () => {
    const res = await edit({ ...editBody, description: 'Serviço Completo' });
    expect(res.status).toBe(200);
    expect(replaceEntryGroup).toHaveBeenCalledWith(
      { businessId: BUSINESS_ID, groupId: GROUP_ID, userId: USER_ID },
      expect.objectContaining({ approvalStatus: 'pending' }),
      {
        fields: {
          description: 'Serviço Completo',
          entryType: 'inflow',
          competenceDate: '2026-06-01',
          paymentDate: '2026-06-01',
          itemPaymentMethod: 'Pix',
        },
        items: [{ id: ROW_ID, categoryId: CATEGORY_ID, amount: '150.50', expenseType: null }],
        payments: null,
      }
    );
  });

  it('refuses an edit that leaves a paid entry as Boleto', async () => {
    const res = await edit({ ...editBody, payments: [{ payment_method: 'Boleto', amount: 150.5 }] });
    const json = await expectError(res, 400, 'VALIDATION_ERROR');
    expect(json.error.details.reason).toBe('boleto_paid');
    expect(replaceEntryGroup).not.toHaveBeenCalled();
  });

  it('adds an item and replaces changed payments', async () => {
    const res = await edit({
      ...editBody,
      items: [...editBody.items, { category_id: OTHER_CATEGORY_ID, amount: 19.5 }],
      payments: [
        { payment_method: 'Pix', amount: 100 },
        { payment_method: 'Dinheiro', amount: 70 },
      ],
    });
    expect(res.status).toBe(200);
    const replacement = vi.mocked(replaceEntryGroup).mock.calls[0][2];
    expect(replacement.items[1]).toEqual({ id: undefined, categoryId: OTHER_CATEGORY_ID, amount: '19.50', expenseType: null });
    expect(replacement.fields.itemPaymentMethod).toBeNull();
    expect(replacement.payments).toEqual([
      expect.objectContaining({ paymentMethod: 'Pix', amount: '100.00', cardFeeAmount: null }),
      expect.objectContaining({ paymentMethod: 'Dinheiro', amount: '70.00', cardFeeAmount: null }),
    ]);
  });

  it('refuses an item id from another group and a repeated item id', async () => {
    await expectError(
      await edit({ ...editBody, items: [{ id: GROUP_ID, category_id: CATEGORY_ID, amount: 150.5 }] }),
      400,
      'VALIDATION_ERROR'
    );
    await expectError(
      await edit({
        ...editBody,
        items: [editBody.items[0], { ...editBody.items[0], amount: 1 }],
        payments: [{ payment_method: 'Pix', amount: 151.5 }],
      }),
      400,
      'VALIDATION_ERROR'
    );
    expect(replaceEntryGroup).not.toHaveBeenCalled();
  });

  it('rejects a missing version, status changes, unknown fields and mismatched totals', async () => {
    const { updated_at: _omit, ...withoutVersion } = editBody;
    for (const body of [
      withoutVersion,
      { ...editBody, approval_status: 'approved' },
      { ...editBody, created_by_user_id: OTHER_USER_ID },
      { ...editBody, payments: [{ payment_method: 'Pix', amount: 150 }] },
    ]) {
      await expectError(await edit(body), 400, 'VALIDATION_ERROR');
    }
    expect(lockEntryGroup).not.toHaveBeenCalled();
  });

  it('keeps an expense item type the owner changed on edit', async () => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_b, ids) =>
      ids.map((id) => ({ id, group_name: 'Contas', direction: 'outflow', expense_type: 'variable' }))
    );
    const body = {
      ...editBody,
      entry_type: 'outflow',
      items: [{ id: ROW_ID, category_id: CATEGORY_ID, amount: 150.5, expense_type: 'exceptional' }],
    };
    const res = await edit(body, 'owner');
    expect(res.status).toBe(200);
    expect(vi.mocked(replaceEntryGroup).mock.calls[0][2].items).toEqual([
      { id: ROW_ID, categoryId: CATEGORY_ID, amount: '150.50', expenseType: 'exceptional' },
    ]);
  });

  it('checks every category against the entry type', async () => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_b, ids) => ids.map((id) => ({ id, group_name: 'Contas', direction: 'outflow' })));
    await expectError(await edit(editBody), 400, 'VALIDATION_ERROR');
    expect(replaceEntryGroup).not.toHaveBeenCalled();
  });

  it('returns 404 for a missing group, a bad id or another staff member group', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(null);
    await expectError(await edit(editBody), 404, 'NOT_FOUND');
    await expectError(await edit(editBody, 'staff', 'abc'), 404, 'NOT_FOUND');
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ createdByUserId: OTHER_USER_ID }));
    await expectError(await edit(editBody), 404, 'NOT_FOUND');
    expect(replaceEntryGroup).not.toHaveBeenCalled();
  });

  it('returns 409 when staff edit a reviewed group and 403 for viewers', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ approvalStatus: 'approved' }));
    const json = await expectError(await edit(editBody), 409, 'CONFLICT');
    expect(json.error.message).toBe('Entry was already reviewed');
    await expectError(await edit(editBody, 'viewer'), 403, 'FORBIDDEN');
    expect(replaceEntryGroup).not.toHaveBeenCalled();
  });

  it('lets the owner edit an approved group of anyone', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(
      lockedGroup({ approvalStatus: 'approved', createdByUserId: OTHER_USER_ID })
    );
    expect((await edit(editBody, 'owner')).status).toBe(200);
    expect(replaceEntryGroup).toHaveBeenCalled();
  });

  it('returns 409 when the version changed', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ versionMatches: false }));
    const json = await expectError(await edit(editBody), 409, 'CONFLICT');
    expect(json.error.message).toBe('Entry changed since it was loaded');
    expect(replaceEntryGroup).not.toHaveBeenCalled();
  });
});

describe('DELETE /ledgers/:id', () => {
  const remove = (body: unknown, role = 'staff', id = GROUP_ID) => send('DELETE', `/ledgers/${id}`, body, role);

  it('soft-deletes the caller own pending group', async () => {
    const res = await remove({ updated_at: VERSION });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ entry_group_id: GROUP_ID, deleted: true });
    expect(softDeleteEntryGroup).toHaveBeenCalledWith({ businessId: BUSINESS_ID, groupId: GROUP_ID, userId: USER_ID });
  });

  it('requires the version and nothing else', async () => {
    await expectError(await remove({}), 400, 'VALIDATION_ERROR');
    await expectError(await remove({ updated_at: VERSION, hard: true }), 400, 'VALIDATION_ERROR');
    expect(softDeleteEntryGroup).not.toHaveBeenCalled();
  });

  it('blocks staff on reviewed or foreign groups', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ approvalStatus: 'rejected' }));
    await expectError(await remove({ updated_at: VERSION }), 409, 'CONFLICT');
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ createdByUserId: OTHER_USER_ID }));
    await expectError(await remove({ updated_at: VERSION }), 404, 'NOT_FOUND');
    expect(softDeleteEntryGroup).not.toHaveBeenCalled();
  });

  it('lets the owner delete an approved group', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ approvalStatus: 'approved' }));
    expect((await remove({ updated_at: VERSION }, 'owner')).status).toBe(200);
  });

  it('returns 409 when the version changed', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ versionMatches: false }));
    await expectError(await remove({ updated_at: VERSION }), 409, 'CONFLICT');
    expect(softDeleteEntryGroup).not.toHaveBeenCalled();
  });
});

describe('PATCH /ledgers/:id/payment', () => {
  const pay = (body: unknown, role = 'staff', id = GROUP_ID) => send('PATCH', `/ledgers/${id}/payment`, body, role);
  const target = { businessId: BUSINESS_ID, groupId: GROUP_ID, userId: USER_ID };

  it('marks the caller own pending group as paid, or back to open', async () => {
    const res = await pay({ payment_date: '2026-06-10', updated_at: VERSION });
    expect(res.status).toBe(200);
    expect(setEntryGroupPaymentDate).toHaveBeenCalledWith(target, '2026-06-10');
    expect(await res.json()).toEqual({ entry_group_id: GROUP_ID, payments: [] });

    expect((await pay({ payment_date: null, updated_at: VERSION })).status).toBe(200);
    expect(setEntryGroupPaymentDate).toHaveBeenLastCalledWith(target, null);
  });

  it('requires a valid date or null, the version and nothing else', async () => {
    for (const body of [
      { updated_at: VERSION },
      { payment_date: '2026-02-30', updated_at: VERSION },
      { payment_date: '10/06/2026', updated_at: VERSION },
      { payment_date: '2026-06-10' },
      { payment_date: '2026-06-10', updated_at: VERSION, approval_status: 'approved' },
    ]) {
      await expectError(await pay(body), 400, 'VALIDATION_ERROR');
    }
    expect(setEntryGroupPaymentDate).not.toHaveBeenCalled();
  });

  it('follows the edit rule: staff only on their own pending group', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ approvalStatus: 'approved' }));
    await expectError(await pay({ payment_date: '2026-06-10', updated_at: VERSION }), 409, 'CONFLICT');
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ createdByUserId: OTHER_USER_ID }));
    await expectError(await pay({ payment_date: '2026-06-10', updated_at: VERSION }), 404, 'NOT_FOUND');
    await expectError(await pay({ payment_date: '2026-06-10', updated_at: VERSION }, 'viewer'), 403, 'FORBIDDEN');
    await expectError(await pay({ payment_date: '2026-06-10', updated_at: VERSION }, 'staff', 'abc'), 404, 'NOT_FOUND');
    expect(setEntryGroupPaymentDate).not.toHaveBeenCalled();
  });

  it('lets the owner mark an approved group of anyone', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(
      lockedGroup({ approvalStatus: 'approved', createdByUserId: OTHER_USER_ID })
    );
    expect((await pay({ payment_date: '2026-06-10', updated_at: VERSION }, 'owner')).status).toBe(200);
  });

  it('refuses to mark a Boleto bill paid until its method is changed, but can reopen it', async () => {
    const boleto = lockedGroup({ payments: [{ payment_method: 'Boleto', amount: '150.50' }] as LockedGroup['payments'] });
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(boleto);
    const json = await expectError(await pay({ payment_date: '2026-06-10', updated_at: VERSION }), 400, 'VALIDATION_ERROR');
    expect(json.error.details).toEqual({ field: 'payments', reason: 'boleto_paid' });
    expect(setEntryGroupPaymentDate).not.toHaveBeenCalled();

    vi.mocked(lockEntryGroup).mockResolvedValueOnce(boleto);
    expect((await pay({ payment_date: null, updated_at: VERSION })).status).toBe(200);
  });

  it('returns 409 when the version changed', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValueOnce(lockedGroup({ versionMatches: false }));
    await expectError(await pay({ payment_date: '2026-06-10', updated_at: VERSION }), 409, 'CONFLICT');
    expect(setEntryGroupPaymentDate).not.toHaveBeenCalled();
  });
});
