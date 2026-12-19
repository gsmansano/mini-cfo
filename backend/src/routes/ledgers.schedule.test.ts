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

vi.mock('../db/series', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../db/series')>()),
  insertSeries: vi.fn(),
  generateOccurrences: vi.fn(),
  setGeneratedThrough: vi.fn(),
  lockPendingPlan: vi.fn(),
  markOccurrenceEdited: vi.fn(),
}));

vi.mock('../utils/today', () => ({ serverToday: () => '2026-12-05' }));

import {
  fetchActiveCategories,
  fetchEntryGroup,
  insertEntryGroup,
  lockEntryGroup,
  replaceEntryGroup,
  reviewEntryGroup,
  type LockedGroup,
} from '../db/entry_groups';
import {
  generateOccurrences,
  insertSeries,
  lockPendingPlan,
  markOccurrenceEdited,
  setGeneratedThrough,
} from '../db/series';
import { ledgersRoute } from './ledgers';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';
const USER_ID = '33333333-cccc-3333-cccc-333333333333';
const CATEGORY_ID = '44444444-4444-4444-4444-444444444444';
const GROUP_ID = '66666666-6666-6666-6666-666666666666';
const OTHER_GROUP_ID = '88888888-8888-8888-8888-888888888888';
const ROW_ID = '77777777-7777-7777-7777-777777777777';
const VERSION = '2026-06-01T12:00:00.000Z';

const rent = {
  description: 'Aluguel',
  entry_type: 'outflow',
  competence_date: '2026-12-10',
  payment_date: null,
  items: [{ category_id: CATEGORY_ID, amount: 1500 }],
  payments: [{ payment_method: 'Pix', amount: 1500 }],
};

const sale = {
  description: 'Venda parcelada',
  entry_type: 'inflow',
  competence_date: '2026-12-05',
  payment_date: '2026-12-05',
  items: [{ category_id: CATEGORY_ID, amount: 300 }],
  payments: [{ payment_method: 'Pix', amount: 300 }],
  schedule: {
    kind: 'installments',
    installments: [
      { date: '2026-12-05', amount: 100 },
      { date: '2026-12-25', amount: 100 },
      { date: '2027-01-14', amount: 100 },
    ],
  },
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
    body: JSON.stringify(body),
  });
}

const post = (body: unknown, role = 'owner') => send('POST', '/ledgers', body, role);

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  const json = await res.json();
  expect(json.error.code).toBe(code);
  return json;
}

type Plan = { index: number; date: string; items: { amount: string }[]; payments: { amount: string }[] };
const plansOf = () => vi.mocked(generateOccurrences).mock.calls[0][1] as Plan[];

beforeEach(() => {
  vi.mocked(fetchActiveCategories)
    .mockReset()
    .mockImplementation(async (_businessId, ids) =>
      ids.map((id) => ({ id, group_name: 'Contas', direction: 'outflow', expense_type: 'fixed' as const }))
    );
  vi.mocked(insertEntryGroup).mockReset();
  vi.mocked(fetchEntryGroup).mockReset().mockResolvedValue({ entry_group_id: GROUP_ID, payments: [] } as never);
  vi.mocked(insertSeries).mockReset().mockResolvedValue();
  vi.mocked(generateOccurrences)
    .mockReset()
    .mockResolvedValue([{ entry_group_id: GROUP_ID }] as never);
  vi.mocked(setGeneratedThrough).mockReset().mockResolvedValue();
  vi.mocked(lockPendingPlan).mockReset().mockResolvedValue(null);
  vi.mocked(markOccurrenceEdited).mockReset().mockResolvedValue();
  vi.mocked(lockEntryGroup).mockReset();
  vi.mocked(reviewEntryGroup).mockReset().mockResolvedValue();
  vi.mocked(replaceEntryGroup).mockReset().mockResolvedValue();
});

describe('POST /ledgers with a recurring schedule', () => {
  it('is owner only', async () => {
    const body = { ...rent, schedule: { kind: 'recurring', frequency: 'month', interval: 1 } };
    await expectError(await post(body, 'staff'), 403, 'FORBIDDEN');
    expect(insertSeries).not.toHaveBeenCalled();
  });

  it('refuses unknown fields, both ends at once, an end before the start and too many occurrences', async () => {
    const recurring = { kind: 'recurring', frequency: 'month', interval: 1 };
    await expectError(await post({ ...rent, schedule: { ...recurring, weekday: 2 } }), 400, 'VALIDATION_ERROR');
    await expectError(await post({ ...rent, schedule: { ...recurring, end_date: '2027-12-10', count: 3 } }), 400, 'VALIDATION_ERROR');
    await expectError(await post({ ...rent, schedule: { ...recurring, end_date: '2026-11-10' } }), 400, 'VALIDATION_ERROR');
    const daily = { kind: 'recurring', frequency: 'day', interval: 1, end_date: '2028-01-01' };
    const json = await expectError(await post({ ...rent, schedule: daily }), 400, 'VALIDATION_ERROR');
    expect(json.error.details.reason).toBe('too_many');
    await expectError(await post({ ...rent, schedule: { ...recurring, interval: 0 } }), 400, 'VALIDATION_ERROR');
    expect(insertSeries).not.toHaveBeenCalled();
  });

  it('creates a finite rule in full', async () => {
    const res = await post({ ...rent, schedule: { kind: 'recurring', frequency: 'month', interval: 1, count: 3 } });
    expect(res.status).toBe(201);
    expect(insertSeries).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'recurring',
        startDate: '2026-12-10',
        rule: { frequency: 'month', interval: 1, startDate: '2026-12-10', endDate: null, count: 3 },
        template: {
          description: 'Aluguel',
          entry_type: 'outflow',
          items: [{ category_id: CATEGORY_ID, amount: '1500.00', expense_type: 'fixed' }],
          payments: [{ payment_method: 'Pix', amount: '1500.00' }],
        },
      })
    );
    expect(plansOf().map((plan) => plan.date)).toEqual(['2026-12-10', '2027-01-10', '2027-02-10']);
    expect(generateOccurrences).toHaveBeenCalledWith(
      expect.objectContaining({ approvalStatus: 'approved', firstPaymentDate: null }),
      expect.anything()
    );
    expect(setGeneratedThrough).toHaveBeenCalledWith(BUSINESS_ID, expect.any(String), '2027-02-10');
  });

  it('creates an open-ended rule twelve months ahead of today', async () => {
    await post({ ...rent, schedule: { kind: 'recurring', frequency: 'month', interval: 1 } });
    const dates = plansOf().map((plan) => plan.date);
    expect(dates[0]).toBe('2026-12-10');
    expect(dates[dates.length - 1]).toBe('2027-11-10');
    expect(dates).toHaveLength(12);
    expect(setGeneratedThrough).toHaveBeenCalledWith(BUSINESS_ID, expect.any(String), '2027-12-05');
  });
});

describe('POST /ledgers with installments', () => {
  beforeEach(() => {
    vi.mocked(fetchActiveCategories).mockImplementation(async (_businessId, ids) =>
      ids.map((id) => ({ id, group_name: 'Contas', direction: 'inflow', expense_type: null }))
    );
  });

  it('lets staff create installments, pending, one entry per installment', async () => {
    const res = await post(sale, 'staff');
    expect(res.status).toBe(201);
    expect(insertSeries).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'installments', rule: null, occurrenceCount: 3 })
    );
    expect(generateOccurrences).toHaveBeenCalledWith(
      expect.objectContaining({ approvalStatus: 'pending', firstPaymentDate: '2026-12-05' }),
      expect.anything()
    );
    expect(plansOf().map((plan) => [plan.date, plan.items[0].amount, plan.payments[0].amount])).toEqual([
      ['2026-12-05', '100.00', '100.00'],
      ['2026-12-25', '100.00', '100.00'],
      ['2027-01-14', '100.00', '100.00'],
    ]);
    expect(setGeneratedThrough).not.toHaveBeenCalled();
  });

  it('refuses installments that do not add up, are out of order, or come with several lines', async () => {
    const wrong = { ...sale, schedule: { ...sale.schedule, installments: sale.schedule.installments.slice(0, 2) } };
    const json = await expectError(await post(wrong, 'staff'), 400, 'VALIDATION_ERROR');
    expect(json.error.details).toMatchObject({ reason: 'total_mismatch', items_total: '300.00', installments_total: '200.00' });

    const reversed = { ...sale, schedule: { ...sale.schedule, installments: [...sale.schedule.installments].reverse() } };
    expect((await expectError(await post(reversed, 'staff'), 400, 'VALIDATION_ERROR')).error.details.reason).toBe(
      'dates_out_of_order'
    );

    const split = {
      ...sale,
      payments: [
        { payment_method: 'Pix', amount: 150 },
        { payment_method: 'Dinheiro', amount: 150 },
      ],
    };
    await expectError(await post(split, 'staff'), 400, 'VALIDATION_ERROR');
    const single = { ...sale, schedule: { kind: 'installments', installments: [{ date: '2026-12-05', amount: 300 }] } };
    await expectError(await post(single, 'staff'), 400, 'VALIDATION_ERROR');
    expect(insertSeries).not.toHaveBeenCalled();
  });
});

describe('reviewing an installment plan', () => {
  const review = (body: unknown) => send('PATCH', `/ledgers/${GROUP_ID}/review`, body, 'owner');

  it('reviews every pending installment of the plan at once', async () => {
    vi.mocked(lockPendingPlan).mockResolvedValue({
      groupIds: [GROUP_ID, OTHER_GROUP_ID],
      versionMatches: true,
      updatedAt: new Date(VERSION),
    });
    const res = await review({ status: 'approved', updated_at: VERSION });
    expect(res.status).toBe(200);
    expect(lockPendingPlan).toHaveBeenCalledWith(BUSINESS_ID, GROUP_ID, VERSION);
    expect(vi.mocked(reviewEntryGroup).mock.calls.map((call) => call[0].groupId)).toEqual([GROUP_ID, OTHER_GROUP_ID]);
    expect(lockEntryGroup).not.toHaveBeenCalled();
  });

  it('returns 409 when any installment changed since it was loaded', async () => {
    vi.mocked(lockPendingPlan).mockResolvedValue({
      groupIds: [GROUP_ID, OTHER_GROUP_ID],
      versionMatches: false,
      updatedAt: new Date(VERSION),
    });
    await expectError(await review({ status: 'approved', updated_at: VERSION }), 409, 'CONFLICT');
    expect(reviewEntryGroup).not.toHaveBeenCalled();
  });
});

describe('editing an occurrence by hand', () => {
  const locked: LockedGroup = {
    rows: [
      {
        id: ROW_ID,
        category_id: CATEGORY_ID,
        amount: '1500.00',
        created_by_user_id: USER_ID,
        approval_status: 'approved',
        approved_by_user_id: null,
        approved_at: null,
      },
    ],
    payments: [{ payment_method: 'Pix', amount: '1500.00' }],
    versionMatches: true,
    approvalStatus: 'approved',
    createdByUserId: USER_ID,
    updatedAt: new Date(VERSION),
  };

  it('marks the occurrence as edited so template changes skip it', async () => {
    vi.mocked(lockEntryGroup).mockResolvedValue(locked);
    const body = { ...rent, items: [{ id: ROW_ID, category_id: CATEGORY_ID, amount: 1500 }], updated_at: VERSION };
    const res = await send('PATCH', `/ledgers/${GROUP_ID}`, body, 'owner');
    expect(res.status).toBe(200);
    expect(markOccurrenceEdited).toHaveBeenCalledWith(BUSINESS_ID, GROUP_ID);
  });
});
