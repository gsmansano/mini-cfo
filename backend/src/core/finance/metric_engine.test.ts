import { describe, expect, it } from 'vitest';
import { evaluateMetric, type ItemFact, type MetricFacts, type PaymentFact } from './metric_engine';
import type { Period } from './periods';

let nextGroup = 0;

function item(overrides: Partial<ItemFact>): ItemFact {
  nextGroup += 1;
  return {
    entryGroupId: `g${nextGroup}`,
    entryType: 'inflow',
    amountCents: 10000,
    date: '2026-06-01',
    paid: true,
    categoryId: 'consulta',
    categoryName: 'Consulta',
    categoryGroupId: 'servicos',
    categoryGroup: 'Serviços',
    expenseType: null,
    ...overrides,
  };
}

function expense(overrides: Partial<ItemFact>): ItemFact {
  return item({
    entryType: 'outflow',
    categoryId: 'aluguel',
    categoryName: 'Aluguel',
    categoryGroupId: 'imovel',
    categoryGroup: 'Imóvel',
    expenseType: 'fixed',
    ...overrides,
  });
}

function payment(overrides: Partial<PaymentFact>): PaymentFact {
  return { entryGroupId: 'p', entryType: 'inflow', method: 'Pix', amountCents: 10000, date: '2026-06-01', ...overrides };
}

const june: Period = { from: '2026-06-01', to: '2026-06-30', elapsedTo: '2026-06-30' };

const facts = (items: ItemFact[], payments: PaymentFact[] = []): MetricFacts => ({ items, payments });

describe('evaluateMetric totals', () => {
  const data = facts([
    item({ amountCents: 10010 }),
    item({ amountCents: 5005, date: '2026-06-02' }),
    expense({ amountCents: 3000 }),
    item({ amountCents: 99900, date: '2026-07-01' }),
    item({ amountCents: 77700, paid: false }),
  ]);

  it('sums paid lines of the flow inside the period, in exact cents', () => {
    expect(evaluateMetric({ measure: 'total', flow: 'inflow' }, data, june)).toBe(15015);
    expect(evaluateMetric({ measure: 'total', flow: 'outflow' }, data, june)).toBe(3000);
    expect(evaluateMetric({ measure: 'total', flow: 'net' }, data, june)).toBe(12015);
  });

  it('sums open lines only when asked', () => {
    expect(evaluateMetric({ measure: 'total', flow: 'inflow', filter: { payment: 'open' } }, data, june)).toBe(77700);
  });

  it('adds up many small amounts without float drift', () => {
    const many = facts(Array.from({ length: 10 }, () => item({ amountCents: 10 })));
    expect(evaluateMetric({ measure: 'total', flow: 'inflow' }, many, june)).toBe(100);
  });

  it('counts entries, not lines', () => {
    const grouped = facts([item({ entryGroupId: 'x' }), item({ entryGroupId: 'x' }), item({ entryGroupId: 'y' })]);
    expect(evaluateMetric({ measure: 'count', flow: 'inflow' }, grouped, june)).toBe(2);
  });

  it('filters by expense type and category', () => {
    const mixed = facts([expense({ amountCents: 500 }), expense({ amountCents: 700, expenseType: 'variable', categoryId: 'insumos' })]);
    expect(evaluateMetric({ measure: 'total', flow: 'outflow', filter: { expenseTypes: ['fixed'] } }, mixed, june)).toBe(500);
    expect(evaluateMetric({ measure: 'total', flow: 'outflow', filter: { categoryIds: ['insumos'] } }, mixed, june)).toBe(700);
  });
});

describe('evaluateMetric averages', () => {
  it('divides by the days of the period up to today', () => {
    const data = facts([item({ amountCents: 1000 }), item({ amountCents: 2000, date: '2026-06-03' })]);
    const openJune: Period = { ...june, elapsedTo: '2026-06-03' };
    expect(evaluateMetric({ measure: 'average_per_day', flow: 'inflow' }, data, openJune)).toBe(1000);
    expect(evaluateMetric({ measure: 'average_per_day', flow: 'inflow' }, data, june)).toBe(100);
  });

  it('divides by the days with revenue', () => {
    const data = facts([item({ amountCents: 1000 }), item({ amountCents: 500 }), item({ amountCents: 1500, date: '2026-06-20' })]);
    expect(evaluateMetric({ measure: 'average_per_active_day', flow: 'inflow' }, data, june)).toBe(1500);
  });

  it('rounds to the nearest cent', () => {
    const data = facts([item({ amountCents: 1000 })]);
    expect(evaluateMetric({ measure: 'average_per_day', flow: 'inflow' }, data, { ...june, elapsedTo: '2026-06-03' })).toBe(333);
  });

  it('returns zero for an empty or future period', () => {
    expect(evaluateMetric({ measure: 'average_per_day', flow: 'inflow' }, facts([]), june)).toBe(0);
    expect(evaluateMetric({ measure: 'average_per_active_day', flow: 'inflow' }, facts([]), june)).toBe(0);
    const future: Period = { from: '2027-01-01', to: '2027-01-31', elapsedTo: null };
    expect(evaluateMetric({ measure: 'average_per_day', flow: 'inflow' }, facts([item({ date: '2027-01-05' })]), future)).toBe(0);
  });

  it('averages each weekday over that weekday’s days with revenue', () => {
    const data = facts([
      item({ amountCents: 1000, date: '2026-06-01' }),
      item({ amountCents: 3000, date: '2026-06-08' }),
      item({ amountCents: 500, date: '2026-06-08' }),
      item({ amountCents: 700, date: '2026-06-06' }),
    ]);
    expect(evaluateMetric({ measure: 'average_per_active_day', flow: 'inflow', groupBy: 'weekday' }, data, june)).toEqual([
      { key: '1', label: '1', value: 2250 },
      { key: '6', label: '6', value: 700 },
    ]);
  });

  it('divides a day-based average per bucket by that bucket’s days', () => {
    const data = facts([item({ amountCents: 7000, date: '2026-06-01' }), item({ amountCents: 1400, date: '2026-06-10' })]);
    expect(evaluateMetric({ measure: 'average_per_day', flow: 'inflow', groupBy: 'week' }, data, june)).toEqual([
      { key: '2026-06-01', label: '2026-06-01', value: 1000 },
      { key: '2026-06-08', label: '2026-06-08', value: 200 },
    ]);
  });
});

describe('evaluateMetric groupings', () => {
  it('groups by time buckets in date order, leaving empty ones out', () => {
    const data = facts([item({ date: '2026-06-30' }), item({ date: '2026-06-01' }), expense({ date: '2026-06-01', amountCents: 2500 })]);
    expect(evaluateMetric({ measure: 'total', flow: 'net', groupBy: 'day' }, data, june)).toEqual([
      { key: '2026-06-01', label: '2026-06-01', value: 7500 },
      { key: '2026-06-30', label: '2026-06-30', value: 10000 },
    ]);
    const year: Period = { from: '2026-01-01', to: '2026-12-31', elapsedTo: '2026-12-31' };
    expect(evaluateMetric({ measure: 'total', flow: 'inflow', groupBy: 'month' }, data, year).map((b) => b.key)).toEqual(['2026-06']);
    expect(evaluateMetric({ measure: 'total', flow: 'inflow', groupBy: 'year' }, data, year).map((b) => b.key)).toEqual(['2026']);
  });

  it('groups by category, group and expense type, largest first', () => {
    const data = facts([
      expense({ amountCents: 1000 }),
      expense({ amountCents: 4000, categoryId: 'insumos', categoryName: 'Insumos', categoryGroupId: 'materiais', categoryGroup: 'Materiais', expenseType: 'variable' }),
      expense({ amountCents: 500, categoryId: 'conserto', categoryName: 'Conserto', categoryGroupId: 'imovel', categoryGroup: 'Imóvel', expenseType: 'variable' }),
    ]);
    expect(evaluateMetric({ measure: 'total', flow: 'outflow', groupBy: 'category' }, data, june)).toEqual([
      { key: 'insumos', label: 'Insumos', value: 4000 },
      { key: 'aluguel', label: 'Aluguel', value: 1000 },
      { key: 'conserto', label: 'Conserto', value: 500 },
    ]);
    expect(evaluateMetric({ measure: 'total', flow: 'outflow', groupBy: 'category_group' }, data, june)).toEqual([
      { key: 'materiais', label: 'Materiais', value: 4000 },
      { key: 'imovel', label: 'Imóvel', value: 1500 },
    ]);
    expect(evaluateMetric({ measure: 'total', flow: 'outflow', groupBy: 'expense_type' }, data, june)).toEqual([
      { key: 'variable', label: 'variable', value: 4500 },
      { key: 'fixed', label: 'fixed', value: 1000 },
    ]);
  });

  it('groups by payment method from the payment lines, so split payments count right', () => {
    const data = facts(
      [item({ entryGroupId: 'split', amountCents: 10000 })],
      [
        payment({ entryGroupId: 'split', method: 'Pix', amountCents: 6000 }),
        payment({ entryGroupId: 'split', method: 'Cartão de crédito', amountCents: 4000 }),
        payment({ entryGroupId: 'bill', entryType: 'outflow', method: 'Boleto', amountCents: 900 }),
        payment({ entryGroupId: 'late', method: 'Pix', amountCents: 100, date: '2026-07-01' }),
      ]
    );
    expect(evaluateMetric({ measure: 'total', flow: 'inflow', groupBy: 'payment_method' }, data, june)).toEqual([
      { key: 'Pix', label: 'Pix', value: 6000 },
      { key: 'Cartão de crédito', label: 'Cartão de crédito', value: 4000 },
    ]);
  });

  it('refuses item filters with payment method grouping', () => {
    expect(() =>
      evaluateMetric({ measure: 'total', flow: 'inflow', groupBy: 'payment_method', filter: { payment: 'open' } }, facts([]), june)
    ).toThrow();
  });
});
