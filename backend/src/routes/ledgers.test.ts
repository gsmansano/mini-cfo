import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/client', () => ({
  insertLedgerEntry: vi.fn(),
  fetchActiveCategory: vi.fn(),
  fetchPendingLedgers: vi.fn(),
  fetchLedgerPage: vi.fn(),
  reviewPendingLedger: vi.fn(),
  fetchLedgerEntryState: vi.fn(),
  fetchOwnRecentEntries: vi.fn(),
  countPossibleDuplicates: vi.fn(),
  fetchEntryForChange: vi.fn(),
  updateLedgerEntry: vi.fn(),
  softDeleteLedgerEntry: vi.fn(),
}));

import {
  fetchActiveCategory,
  fetchLedgerEntryState,
  fetchPendingLedgers,
  fetchLedgerPage,
  insertLedgerEntry,
  reviewPendingLedger,
  fetchOwnRecentEntries,
  countPossibleDuplicates,
  fetchEntryForChange,
  updateLedgerEntry,
  softDeleteLedgerEntry,
} from '../db/client';
import { ledgersRoute } from './ledgers';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';
const USER_ID = '33333333-cccc-3333-cccc-333333333333';
const CATEGORY_ID = '44444444-4444-4444-4444-444444444444';

const validBody = {
  category_id: CATEGORY_ID,
  description: 'Serviço Básico',
  amount: 150.5,
  entry_type: 'inflow',
  payment_method: 'Pix',
  competence_date: '2026-06-01',
  payment_date: '2026-06-01',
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

function post(body: unknown, role = 'staff') {
  return buildApp(role).request('/ledgers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function expectValidationError(res: Response) {
  expect(res.status).toBe(400);
  const json = await res.json();
  expect(json.error.code).toBe('VALIDATION_ERROR');
  expect(json.error).toHaveProperty('message');
  expect(json.error).toHaveProperty('details');
  expect(insertLedgerEntry).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.mocked(fetchActiveCategory).mockReset().mockResolvedValue({ id: CATEGORY_ID, direction: 'inflow' });
  vi.mocked(insertLedgerEntry).mockReset().mockImplementation(async (entry) => ({ id: 'new-id', ...entry }) as never);
});

describe('POST /ledgers validation', () => {
  it('rejects unknown fields', async () => {
    await expectValidationError(await post({ ...validBody, approval_status: 'approved' }));
  });

  it('rejects a column name injected as a key', async () => {
    await expectValidationError(await post({ ...validBody, 'amount) VALUES (1); --': 1 }));
  });

  it('rejects zero, negative and non-numeric amounts', async () => {
    await expectValidationError(await post({ ...validBody, amount: 0 }));
    await expectValidationError(await post({ ...validBody, amount: -10 }));
    await expectValidationError(await post({ ...validBody, amount: '150' }));
  });

  it('rejects amounts with more than two decimals or above the column limit', async () => {
    await expectValidationError(await post({ ...validBody, amount: 1.005 }));
    await expectValidationError(await post({ ...validBody, amount: 1e14 }));
  });

  it('rejects invalid dates', async () => {
    await expectValidationError(await post({ ...validBody, competence_date: '2026-02-30' }));
    await expectValidationError(await post({ ...validBody, competence_date: '01/06/2026' }));
    await expectValidationError(await post({ ...validBody, payment_date: 'tomorrow' }));
  });

  it('rejects missing fields and blank text', async () => {
    const { category_id: _omit, ...withoutCategory } = validBody;
    await expectValidationError(await post(withoutCategory));
    await expectValidationError(await post({ ...validBody, description: '   ' }));
  });

  it('rejects an unknown entry type', async () => {
    await expectValidationError(await post({ ...validBody, entry_type: 'transfer' }));
  });

  it('rejects a body that is not JSON', async () => {
    const res = await post('not json');
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_REQUEST');
  });
});

describe('POST /ledgers category checks', () => {
  it('rejects a category from another business or not active', async () => {
    vi.mocked(fetchActiveCategory).mockResolvedValue(null);
    await expectValidationError(await post(validBody));
    expect(fetchActiveCategory).toHaveBeenCalledWith(CATEGORY_ID, BUSINESS_ID);
  });

  it('rejects an entry type that does not match the category direction', async () => {
    await expectValidationError(await post({ ...validBody, entry_type: 'outflow' }));
  });
});

describe('POST /ledgers insert', () => {
  it('inserts only the allowed fields with server-set identity and status', async () => {
    const res = await post(validBody, 'staff');
    expect(res.status).toBe(201);
    expect(insertLedgerEntry).toHaveBeenCalledWith({
      business_id: BUSINESS_ID,
      category_id: CATEGORY_ID,
      description: 'Serviço Básico',
      amount: '150.50',
      entry_type: 'inflow',
      payment_method: 'Pix',
      competence_date: '2026-06-01',
      payment_date: '2026-06-01',
      approval_status: 'pending',
      created_by_user_id: USER_ID,
    });
  });

  it('starts owner entries approved and defaults payment_date to null', async () => {
    const { payment_date: _omit, ...withoutPaymentDate } = validBody;
    const res = await post(withoutPaymentDate, 'owner');
    expect(res.status).toBe(201);
    expect(insertLedgerEntry).toHaveBeenCalledWith(
      expect.objectContaining({ approval_status: 'approved', payment_date: null })
    );
  });
});

const ENTRY_ID = '55555555-5555-5555-5555-555555555555';
const VERSION = '2026-06-01T12:00:00.123Z';

function review(body: unknown, role = 'owner', id = ENTRY_ID) {
  return buildApp(role).request(`/ledgers/${id}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('GET /ledgers/pending', () => {
  it('forbids staff', async () => {
    const res = await buildApp('staff').request('/ledgers/pending');
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
  });

  it('scopes the pending queue to the caller business', async () => {
    vi.mocked(fetchPendingLedgers).mockResolvedValue([]);
    const res = await buildApp('owner').request('/ledgers/pending');
    expect(res.status).toBe(200);
    expect(fetchPendingLedgers).toHaveBeenCalledWith(BUSINESS_ID);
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
      includeDeleted: false,
    });
  });

  it('passes every filter through', async () => {
    const res = await list(
      `?limit=20&offset=40&from=2026-06-01&to=2026-06-30&q=%20p%C3%A3o%20&category_id=${CATEGORY_ID}&entry_type=inflow&status=rejected&include_deleted=true`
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
    ]) {
      const res = await list(query);
      expect(res.status, query).toBe(400);
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    }
    expect(fetchLedgerPage).not.toHaveBeenCalled();
  });
});

describe('PATCH /ledgers/:id/review', () => {
  beforeEach(() => {
    vi.mocked(reviewPendingLedger).mockReset();
    vi.mocked(fetchLedgerEntryState).mockReset();
  });

  it('forbids staff and former admin roles before reading the body', async () => {
    for (const role of ['staff', 'admin', 'viewer']) {
      const res = await review({ status: 'approved', updated_at: VERSION }, role);
      expect(res.status).toBe(403);
    }
    expect(reviewPendingLedger).not.toHaveBeenCalled();
  });

  it('requires a valid status and the version the owner saw', async () => {
    for (const body of [
      { status: 'approved' },
      { status: 'pending', updated_at: VERSION },
      { status: 'approved', updated_at: 'yesterday' },
      { status: 'approved', updated_at: VERSION, approved_by_user_id: USER_ID },
    ]) {
      const res = await review(body);
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    }
    expect(reviewPendingLedger).not.toHaveBeenCalled();
  });

  it('reviews within the caller business at the given version', async () => {
    vi.mocked(reviewPendingLedger).mockResolvedValue({ id: ENTRY_ID, approval_status: 'approved' } as never);
    const res = await review({ status: 'approved', updated_at: VERSION });
    expect(res.status).toBe(200);
    expect(reviewPendingLedger).toHaveBeenCalledWith({
      id: ENTRY_ID,
      businessId: BUSINESS_ID,
      status: 'approved',
      version: VERSION,
      reviewerId: USER_ID,
    });
  });

  it('returns 404 for an entry outside the business or a malformed id', async () => {
    vi.mocked(reviewPendingLedger).mockResolvedValue(null);
    vi.mocked(fetchLedgerEntryState).mockResolvedValue(null);
    let res = await review({ status: 'approved', updated_at: VERSION });
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('NOT_FOUND');
    expect(fetchLedgerEntryState).toHaveBeenCalledWith(ENTRY_ID, BUSINESS_ID);

    res = await review({ status: 'approved', updated_at: VERSION }, 'owner', 'not-a-uuid');
    expect(res.status).toBe(404);
  });

  it('returns 409 for an entry already reviewed', async () => {
    vi.mocked(reviewPendingLedger).mockResolvedValue(null);
    vi.mocked(fetchLedgerEntryState).mockResolvedValue({ approval_status: 'rejected', updated_at: new Date(VERSION) });
    const res = await review({ status: 'approved', updated_at: VERSION });
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error.code).toBe('CONFLICT');
    expect(json.error.details.approval_status).toBe('rejected');
  });

  it('returns 409 for a pending entry that changed since it was loaded', async () => {
    vi.mocked(reviewPendingLedger).mockResolvedValue(null);
    vi.mocked(fetchLedgerEntryState).mockResolvedValue({
      approval_status: 'pending',
      updated_at: new Date('2026-06-01T12:05:00.000Z'),
    });
    const res = await review({ status: 'approved', updated_at: VERSION });
    expect(res.status).toBe(409);
    expect((await res.json()).error.message).toBe('Entry changed since it was loaded');
  });
});

const OTHER_USER_ID = '55555555-eeee-5555-eeee-555555555555';
const OUTFLOW_CATEGORY_ID = '66666666-6666-6666-6666-666666666666';

function send(method: 'PATCH' | 'DELETE', body: unknown, role = 'staff', id = ENTRY_ID) {
  return buildApp(role).request(`/ledgers/${id}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function storedEntry(overrides: Partial<{ created_by_user_id: string; approval_status: string }> = {}) {
  return {
    created_by_user_id: USER_ID,
    approval_status: 'pending',
    category_id: CATEGORY_ID,
    entry_type: 'inflow',
    updated_at: new Date(VERSION),
    ...overrides,
  } as never;
}

describe('GET /ledgers/mine', () => {
  beforeEach(() => {
    vi.mocked(fetchOwnRecentEntries).mockReset().mockResolvedValue([]);
  });

  it('returns the caller own entries for staff, with a default limit', async () => {
    const res = await buildApp('staff').request('/ledgers/mine');
    expect(res.status).toBe(200);
    expect(fetchOwnRecentEntries).toHaveBeenCalledWith(BUSINESS_ID, USER_ID, 5);
  });

  it('accepts a limit up to 20 and rejects anything else', async () => {
    expect((await buildApp('owner').request('/ledgers/mine?limit=20')).status).toBe(200);
    expect(fetchOwnRecentEntries).toHaveBeenLastCalledWith(BUSINESS_ID, USER_ID, 20);
    for (const bad of ['0', '21', 'abc', '2.5']) {
      const res = await buildApp('staff').request(`/ledgers/mine?limit=${bad}`);
      expect(res.status).toBe(400);
    }
    expect((await buildApp('staff').request('/ledgers/mine?user=x')).status).toBe(400);
  });
});

describe('GET /ledgers/duplicates', () => {
  const base = { amount: '150.5', entry_type: 'inflow', competence_date: '2026-06-01', category_id: CATEGORY_ID, description: '  Pão  ' };
  const url = (params: Record<string, string>) => `/ledgers/duplicates?${new URLSearchParams(params).toString()}`;
  const without = (key: string) => Object.fromEntries(Object.entries(base).filter(([k]) => k !== key));

  beforeEach(() => {
    vi.mocked(countPossibleDuplicates).mockReset().mockResolvedValue(0);
  });

  it('limits staff to their own entries and passes every match field', async () => {
    const res = await buildApp('staff').request(url(base));
    expect(res.status).toBe(200);
    expect(countPossibleDuplicates).toHaveBeenCalledWith({
      businessId: BUSINESS_ID,
      onlyCreatedBy: USER_ID,
      amount: '150.50',
      entryType: 'inflow',
      competenceDate: '2026-06-01',
      categoryId: CATEGORY_ID,
      description: 'Pão',
    });
  });

  it('checks the whole business for the owner', async () => {
    const res = await buildApp('owner').request(url(base));
    expect(res.status).toBe(200);
    expect(vi.mocked(countPossibleDuplicates).mock.calls[0][0].onlyCreatedBy).toBeNull();
  });

  it('returns only a count', async () => {
    vi.mocked(countPossibleDuplicates).mockResolvedValue(3);
    const res = await buildApp('staff').request(url(base));
    expect(await res.json()).toEqual({ count: 3 });
  });

  it('rejects bad, missing or extra parameters', async () => {
    const bad = [
      { ...base, amount: '0' },
      { ...base, amount: '1.234' },
      { ...base, amount: 'abc' },
      { ...base, entry_type: 'both' },
      { ...base, competence_date: '2026-13-01' },
      { ...base, category_id: 'not-an-id' },
      { ...base, description: '   ' },
      { ...base, description: 'x'.repeat(256) },
      without('category_id'),
      without('description'),
      { ...base, business_id: BUSINESS_ID },
    ];
    for (const params of bad) {
      const res = await buildApp('staff').request(url(params));
      expect(res.status, JSON.stringify(params)).toBe(400);
    }
    expect(countPossibleDuplicates).not.toHaveBeenCalled();
  });
});

describe('PATCH /ledgers/:id', () => {
  beforeEach(() => {
    vi.mocked(fetchActiveCategory).mockReset().mockResolvedValue({ id: CATEGORY_ID, direction: 'inflow' });
    vi.mocked(fetchEntryForChange).mockReset().mockResolvedValue(storedEntry());
    vi.mocked(updateLedgerEntry).mockReset().mockResolvedValue({ id: ENTRY_ID } as never);
    vi.mocked(fetchLedgerEntryState).mockReset();
  });

  it('lets staff edit their own pending entry with only the fixed columns', async () => {
    const res = await send('PATCH', { updated_at: VERSION, amount: 99.9, description: '  Ajuste  ' });
    expect(res.status).toBe(200);
    expect(updateLedgerEntry).toHaveBeenCalledWith(
      { id: ENTRY_ID, businessId: BUSINESS_ID, userId: USER_ID, version: VERSION, onlyOwnPending: true },
      { amount: '99.90', description: 'Ajuste' }
    );
    expect(fetchActiveCategory).not.toHaveBeenCalled();
  });

  it('does not restrict the owner to pending entries', async () => {
    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry({ created_by_user_id: OTHER_USER_ID, approval_status: 'approved' }));
    const res = await send('PATCH', { updated_at: VERSION, payment_date: null }, 'owner');
    expect(res.status).toBe(200);
    expect(vi.mocked(updateLedgerEntry).mock.calls[0][0].onlyOwnPending).toBe(false);
    expect(vi.mocked(updateLedgerEntry).mock.calls[0][1]).toEqual({ payment_date: null });
  });

  it('rejects unknown fields, status changes, an empty edit and bad values', async () => {
    for (const body of [
      { updated_at: VERSION, approval_status: 'approved' },
      { updated_at: VERSION, business_id: BUSINESS_ID },
      { updated_at: VERSION },
      { amount: 10 },
      { updated_at: VERSION, amount: -1 },
      { updated_at: VERSION, competence_date: '2026-02-30' },
    ]) {
      const res = await send('PATCH', body);
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    }
    expect(updateLedgerEntry).not.toHaveBeenCalled();
  });

  it('checks the category against the resulting entry type', async () => {
    vi.mocked(fetchActiveCategory).mockResolvedValue({ id: OUTFLOW_CATEGORY_ID, direction: 'outflow' });
    let res = await send('PATCH', { updated_at: VERSION, category_id: OUTFLOW_CATEGORY_ID });
    expect(res.status).toBe(400);
    expect((await res.json()).error.details.field).toBe('entry_type');

    res = await send('PATCH', { updated_at: VERSION, category_id: OUTFLOW_CATEGORY_ID, entry_type: 'outflow' });
    expect(res.status).toBe(200);
    expect(fetchActiveCategory).toHaveBeenLastCalledWith(OUTFLOW_CATEGORY_ID, BUSINESS_ID);

    vi.mocked(fetchActiveCategory).mockResolvedValue(null);
    res = await send('PATCH', { updated_at: VERSION, entry_type: 'outflow' });
    expect(res.status).toBe(400);
    expect((await res.json()).error.details.field).toBe('category_id');
  });

  it('returns 404 for a missing entry, a bad id or another staff member entry', async () => {
    vi.mocked(fetchEntryForChange).mockResolvedValue(null);
    expect((await send('PATCH', { updated_at: VERSION, amount: 1 })).status).toBe(404);
    expect((await send('PATCH', { updated_at: VERSION, amount: 1 }, 'staff', 'not-a-uuid')).status).toBe(404);

    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry({ created_by_user_id: OTHER_USER_ID }));
    expect((await send('PATCH', { updated_at: VERSION, amount: 1 })).status).toBe(404);
    expect(updateLedgerEntry).not.toHaveBeenCalled();
  });

  it('returns 409 when staff edit a reviewed entry and 403 for viewers', async () => {
    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry({ approval_status: 'approved' }));
    let res = await send('PATCH', { updated_at: VERSION, amount: 1 });
    expect(res.status).toBe(409);
    expect((await res.json()).error.message).toBe('Entry was already reviewed');

    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry());
    res = await send('PATCH', { updated_at: VERSION, amount: 1 }, 'viewer');
    expect(res.status).toBe(403);
    expect(updateLedgerEntry).not.toHaveBeenCalled();
  });

  it('returns 409 when the version changed', async () => {
    vi.mocked(updateLedgerEntry).mockResolvedValue(null);
    vi.mocked(fetchLedgerEntryState).mockResolvedValue({ approval_status: 'pending', updated_at: new Date('2026-06-01T12:05:00.000Z') });
    const res = await send('PATCH', { updated_at: VERSION, amount: 1 });
    expect(res.status).toBe(409);
    expect((await res.json()).error.message).toBe('Entry changed since it was loaded');
  });
});

describe('DELETE /ledgers/:id', () => {
  beforeEach(() => {
    vi.mocked(fetchEntryForChange).mockReset().mockResolvedValue(storedEntry());
    vi.mocked(softDeleteLedgerEntry).mockReset().mockResolvedValue({ id: ENTRY_ID } as never);
    vi.mocked(fetchLedgerEntryState).mockReset();
  });

  it('soft-deletes the caller own pending entry', async () => {
    const res = await send('DELETE', { updated_at: VERSION });
    expect(res.status).toBe(200);
    expect(softDeleteLedgerEntry).toHaveBeenCalledWith({
      id: ENTRY_ID,
      businessId: BUSINESS_ID,
      userId: USER_ID,
      version: VERSION,
      onlyOwnPending: true,
    });
  });

  it('requires the version and nothing else', async () => {
    expect((await send('DELETE', {})).status).toBe(400);
    expect((await send('DELETE', { updated_at: VERSION, hard: true })).status).toBe(400);
    expect(softDeleteLedgerEntry).not.toHaveBeenCalled();
  });

  it('blocks staff on reviewed or foreign entries', async () => {
    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry({ approval_status: 'rejected' }));
    expect((await send('DELETE', { updated_at: VERSION })).status).toBe(409);
    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry({ created_by_user_id: OTHER_USER_ID }));
    expect((await send('DELETE', { updated_at: VERSION })).status).toBe(404);
    expect(softDeleteLedgerEntry).not.toHaveBeenCalled();
  });

  it('lets the owner delete an approved entry', async () => {
    vi.mocked(fetchEntryForChange).mockResolvedValue(storedEntry({ created_by_user_id: OTHER_USER_ID, approval_status: 'approved' }));
    expect((await send('DELETE', { updated_at: VERSION }, 'owner')).status).toBe(200);
  });

  it('returns 404 when the entry disappeared before the delete', async () => {
    vi.mocked(softDeleteLedgerEntry).mockResolvedValue(null);
    vi.mocked(fetchLedgerEntryState).mockResolvedValue(null);
    expect((await send('DELETE', { updated_at: VERSION })).status).toBe(404);
  });
});
