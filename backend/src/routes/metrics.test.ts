import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/metrics', () => ({
  fetchMetricItems: vi.fn(),
  fetchMetricPayments: vi.fn(),
  fetchMetricGroupFees: vi.fn(async () => []),
  fetchFeesTurnedOnDays: vi.fn(async () => []),
}));

import { fetchMetricItems, fetchMetricPayments } from '../db/metrics';
import { metricsRoute } from './metrics';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';

function get(path: string, role = 'owner') {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('user', { userId: '22222222-bbbb-2222-bbbb-222222222222', role, businessId: BUSINESS_ID });
    await next();
  });
  app.route('/metrics', metricsRoute);
  return app.request(path);
}

beforeEach(() => {
  vi.mocked(fetchMetricItems).mockReset();
  vi.mocked(fetchMetricPayments).mockReset();
  vi.mocked(fetchMetricItems).mockResolvedValue([
    {
      entry_group_id: 'g1',
      entry_type: 'inflow',
      amount: '150.10',
      date: '2026-06-01',
      paid: true,
      category_id: 'c1',
      category_name: 'Consulta',
      category_group_id: 'grp1',
      category_group: 'Serviços',
      expense_type: null,
    },
    {
      entry_group_id: 'g2',
      entry_type: 'outflow',
      amount: '0.30',
      date: '2026-06-02',
      paid: true,
      category_id: 'c2',
      category_name: 'Aluguel',
      category_group_id: 'grp2',
      category_group: 'Imóvel',
      expense_type: 'fixed',
    },
  ]);
  vi.mocked(fetchMetricPayments).mockResolvedValue([
    { entry_group_id: 'g1', entry_type: 'inflow', payment_method: 'Pix', amount: '150.10', date: '2026-06-01' },
  ]);
});

describe('GET /metrics', () => {
  it('forbids staff', async () => {
    const res = await get('/metrics', 'staff');
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
    expect(fetchMetricItems).not.toHaveBeenCalled();
  });

  it('returns the dashboard for a given month with amounts as decimal text, scoped to the caller business', async () => {
    const res = await get('/metrics?period=month&year=2026&month=6&today=2026-12-05');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(fetchMetricItems).toHaveBeenCalledWith({ businessId: BUSINESS_ID, from: '2026-06-01', to: '2026-06-30', today: '2026-12-05' });
    expect(fetchMetricPayments).toHaveBeenCalledWith({ businessId: BUSINESS_ID, from: '2026-06-01', to: '2026-06-30' });
    expect(body.period).toEqual({ from: '2026-06-01', to: '2026-06-30', elapsed_to: '2026-06-30' });
    expect(body.totals).toEqual({ inflow: '150.10', outflow: '0.30', net: '149.80' });
    expect(body.averages).toEqual({ inflow_per_day: '5.00', inflow_per_active_day: '150.10' });
    expect(body.by_payment_method.inflow).toEqual([{ key: 'Pix', label: 'Pix', value: '150.10' }]);
    expect(body.fixed_costs).toEqual({ total: '0.30', average_per_month: '0.30' });
    expect(body.open.overdue).toEqual({ to_pay: { total: '0.00', count: 0 }, to_receive: { total: '0.00', count: 0 } });
    expect(body.extremes).toEqual({ inflow: null, outflow: null });
    expect(Object.keys(body.series)).toEqual(['day', 'week', 'month', 'year']);
  });

  it('defaults to this month around the given today', async () => {
    const res = await get('/metrics?today=2026-12-05');
    expect(res.status).toBe(200);
    expect((await res.json()).period).toEqual({ from: '2026-12-01', to: '2026-12-31', elapsed_to: '2026-12-05' });
  });

  it.each([
    ['/metrics?period=month&year=2026', 'month missing'],
    ['/metrics?period=year', 'year missing'],
    ['/metrics?period=range&from=2026-06-10&to=2026-06-01', 'from after to'],
    ['/metrics?period=range&from=2025-01-01&to=2026-06-01', 'range too long'],
    ['/metrics?period=month&year=2026&month=13', 'bad month'],
    ['/metrics?period=decade', 'unknown period'],
    ['/metrics?today=05/12/2026', 'bad today'],
    ['/metrics?startDate=2026-01-01', 'unknown parameter'],
    ['/metrics?personal=only', 'bad personal switch'],
  ])('rejects %s (%s)', async (path) => {
    const res = await get(path);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
    expect(fetchMetricItems).not.toHaveBeenCalled();
  });

  describe('personal spending', () => {
    const personalItem = {
      entry_group_id: 'g3',
      entry_type: 'outflow' as const,
      amount: '40.00',
      date: '2026-06-03',
      paid: true,
      category_id: 'c3',
      category_name: 'Casa',
      category_group_id: 'grp3',
      category_group: 'Pessoal',
      expense_type: 'fixed' as const,
    };

    beforeEach(async () => {
      const base = await vi.mocked(fetchMetricItems).getMockImplementation()!({} as never);
      vi.mocked(fetchMetricItems).mockResolvedValue([...base, personalItem]);
      vi.mocked(fetchMetricPayments).mockResolvedValue([
        { entry_group_id: 'g1', entry_type: 'inflow', payment_method: 'Pix', amount: '150.10', date: '2026-06-01' },
        { entry_group_id: 'g3', entry_type: 'outflow', payment_method: 'Dinheiro', amount: '40.00', date: '2026-06-03' },
      ]);
    });

    it('counts it by default and reports it apart', async () => {
      const body = await (await get('/metrics?period=month&year=2026&month=6&today=2026-12-05')).json();
      expect(body.totals).toEqual({ inflow: '150.10', outflow: '40.30', net: '109.80' });
      expect(body.personal).toEqual({ hidden: false, outflow: '40.00' });
    });

    it('leaves it out of every number when hidden, payments included', async () => {
      const body = await (await get('/metrics?period=month&year=2026&month=6&today=2026-12-05&personal=hide')).json();
      expect(body.totals).toEqual({ inflow: '150.10', outflow: '0.30', net: '149.80' });
      expect(body.by_group).toEqual([{ key: 'grp2', label: 'Imóvel', value: '0.30' }]);
      expect(body.by_payment_method.outflow).toEqual([]);
      expect(body.fixed_costs).toEqual({ total: '0.30', average_per_month: '0.30' });
      expect(body.personal).toEqual({ hidden: true, outflow: '40.00' });
    });
  });
});
