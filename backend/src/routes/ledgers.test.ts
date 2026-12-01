import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/client', () => ({
  insertLedgerEntry: vi.fn(),
  fetchActiveCategory: vi.fn(),
  fetchPendingLedgers: vi.fn(),
  reviewPendingLedger: vi.fn(),
  fetchLedgerEntryState: vi.fn(),
}));

import {
  fetchActiveCategory,
  fetchLedgerEntryState,
  fetchPendingLedgers,
  insertLedgerEntry,
  reviewPendingLedger,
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

describe('GET /ledgers', () => {
  it('forbids staff', async () => {
    const res = await buildApp('staff').request('/ledgers');
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
  });

  it('scopes the pending queue to the caller business', async () => {
    vi.mocked(fetchPendingLedgers).mockResolvedValue([]);
    const res = await buildApp('owner').request('/ledgers');
    expect(res.status).toBe(200);
    expect(fetchPendingLedgers).toHaveBeenCalledWith(BUSINESS_ID);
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
