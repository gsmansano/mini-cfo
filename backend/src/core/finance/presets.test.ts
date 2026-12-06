import { describe, expect, it } from 'vitest';
import type { ItemFact, MetricFacts, PaymentFact } from './metric_engine';
import { resolvePeriod } from './periods';
import { buildDashboard } from './presets';
import { applyCardFees } from './card_fees';

const consulta = { categoryId: 'consulta', categoryName: 'Consulta', categoryGroupId: 'g-Serviços', categoryGroup: 'Serviços', expenseType: null };
const vacina = { categoryId: 'vacina', categoryName: 'Vacina', categoryGroupId: 'g-Serviços', categoryGroup: 'Serviços', expenseType: null };
const aluguel = { categoryId: 'aluguel', categoryName: 'Aluguel', categoryGroupId: 'g-Imóvel', categoryGroup: 'Imóvel', expenseType: 'fixed' as const };
const luz = { categoryId: 'luz', categoryName: 'Luz', categoryGroupId: 'g-Contas', categoryGroup: 'Contas', expenseType: 'fixed' as const };
const insumos = { categoryId: 'insumos', categoryName: 'Insumos', categoryGroupId: 'g-Materiais', categoryGroup: 'Materiais', expenseType: 'variable' as const };

function line(
  entryGroupId: string,
  entryType: 'inflow' | 'outflow',
  amountCents: number,
  date: string,
  category: Pick<ItemFact, 'categoryId' | 'categoryName' | 'categoryGroupId' | 'categoryGroup' | 'expenseType'>,
  paid = true
): ItemFact {
  return { entryGroupId, entryType, amountCents, date, paid, ...category };
}

function pay(entryGroupId: string, entryType: 'inflow' | 'outflow', method: string, amountCents: number, date: string): PaymentFact {
  return { entryGroupId, entryType, method, amountCents, date };
}

describe('buildDashboard on a hand-calculated month', () => {
  const today = '2026-06-15';
  const facts: MetricFacts = {
    items: [
      line('a', 'inflow', 10000, '2026-06-01', consulta),
      line('b', 'inflow', 5000, '2026-06-01', vacina),
      line('c', 'inflow', 3000, '2026-06-08', consulta),
      line('d', 'outflow', 20000, '2026-06-05', aluguel),
      line('e', 'outflow', 4000, '2026-06-10', insumos),
      line('f', 'outflow', 8000, '2026-06-20', luz, false),
      line('g', 'inflow', 2500, '2026-06-25', consulta, false),
      line('h', 'outflow', 6000, '2026-05-20', insumos, false),
      line('i', 'outflow', 1000, '2026-06-10', insumos, false),
    ],
    payments: [
      pay('a', 'inflow', 'Pix', 10000, '2026-06-01'),
      pay('b', 'inflow', 'Pix', 2000, '2026-06-01'),
      pay('b', 'inflow', 'Cartão', 3000, '2026-06-01'),
      pay('c', 'inflow', 'Dinheiro', 3000, '2026-06-08'),
      pay('d', 'outflow', 'Boleto', 20000, '2026-06-05'),
      pay('e', 'outflow', 'Pix', 4000, '2026-06-10'),
    ],
  };
  const dashboard = buildDashboard(facts, resolvePeriod({ period: 'month', year: 2026, month: 6 }, today), today);

  it('matches every preset', () => {
    expect(dashboard).toEqual({
      period: { from: '2026-06-01', to: '2026-06-30', elapsedTo: '2026-06-15' },
      totals: { inflow: 18000, outflow: 24000, net: -6000 },
      averages: { inflowPerDay: 1200, inflowPerActiveDay: 9000 },
      byWeekday: [{ key: '1', label: '1', value: 9000 }],
      series: {
        day: [
          { key: '2026-06-01', inflow: 15000, outflow: 0, net: 15000 },
          { key: '2026-06-05', inflow: 0, outflow: 20000, net: -20000 },
          { key: '2026-06-08', inflow: 3000, outflow: 0, net: 3000 },
          { key: '2026-06-10', inflow: 0, outflow: 4000, net: -4000 },
        ],
        week: [
          { key: '2026-06-01', inflow: 15000, outflow: 20000, net: -5000 },
          { key: '2026-06-08', inflow: 3000, outflow: 4000, net: -1000 },
        ],
        month: [{ key: '2026-06', inflow: 18000, outflow: 24000, net: -6000 }],
        year: [{ key: '2026', inflow: 18000, outflow: 24000, net: -6000 }],
      },
      extremes: { inflow: null, outflow: null },
      byCategory: {
        inflow: [
          { key: 'consulta', label: 'Consulta', value: 13000 },
          { key: 'vacina', label: 'Vacina', value: 5000 },
        ],
        outflow: [
          { key: 'aluguel', label: 'Aluguel', value: 20000 },
          { key: 'insumos', label: 'Insumos', value: 4000 },
        ],
      },
      byGroup: [
        { key: 'g-Imóvel', label: 'Imóvel', value: 20000 },
        { key: 'g-Materiais', label: 'Materiais', value: 4000 },
      ],
      byExpenseType: [
        { key: 'fixed', label: 'fixed', value: 20000 },
        { key: 'variable', label: 'variable', value: 4000 },
      ],
      byPaymentMethod: {
        inflow: [
          { key: 'Pix', label: 'Pix', value: 12000 },
          { key: 'Cartão', label: 'Cartão', value: 3000 },
          { key: 'Dinheiro', label: 'Dinheiro', value: 3000 },
        ],
        outflow: [
          { key: 'Boleto', label: 'Boleto', value: 20000 },
          { key: 'Pix', label: 'Pix', value: 4000 },
        ],
      },
      open: {
        toPay: { total: 9000, count: 2 },
        toReceive: { total: 2500, count: 1 },
        overdue: { toPay: { total: 7000, count: 2 }, toReceive: { total: 0, count: 0 } },
      },
      fixedCosts: { total: 20000, averagePerMonth: 20000 },
      cardFees: { total: 0, estimated: false, turnedOn: null },
    });
  });
});

describe('buildDashboard over several months', () => {
  const today = '2026-03-15';
  const facts: MetricFacts = {
    items: [
      line('a', 'inflow', 1000, '2026-01-10', consulta),
      line('b', 'inflow', 500, '2026-03-02', consulta),
      line('c', 'outflow', 3000, '2026-02-05', aluguel),
    ],
    payments: [],
  };
  const dashboard = buildDashboard(facts, resolvePeriod({ period: 'year', year: 2026 }, today), today);

  it('finds the best and worst month up to today, an empty month included', () => {
    expect(dashboard.extremes).toEqual({
      inflow: { highest: { key: '2026-01', value: 1000 }, lowest: { key: '2026-02', value: 0 } },
      outflow: { highest: { key: '2026-02', value: 3000 }, lowest: { key: '2026-01', value: 0 } },
    });
  });

  it('averages fixed costs over the months elapsed', () => {
    expect(dashboard.fixedCosts).toEqual({ total: 3000, averagePerMonth: 1000 });
  });
});

describe('buildDashboard with card fees', () => {
  const today = '2026-06-15';
  const base: MetricFacts = {
    items: [
      line('a', 'inflow', 10000, '2026-06-01', consulta),
      line('a', 'inflow', 5000, '2026-06-01', vacina),
      line('b', 'outflow', 2000, '2026-06-02', insumos),
    ],
    payments: [
      { ...pay('a', 'inflow', 'Cartão de crédito', 15000, '2026-06-01'), feeCents: 600 },
      { ...pay('b', 'outflow', 'Cartão de crédito', 2000, '2026-06-02'), savedCardId: 'card-1', savedCardName: 'Nubank' },
    ],
  };
  const facts = applyCardFees(base, [{ entryGroupId: 'a', cents: 600, estimated: true }]);
  const period = resolvePeriod({ period: 'month', year: 2026, month: 6 }, today);
  const dashboard = buildDashboard(facts, period, today, ['2026-06-10', '2026-07-01']);

  it('counts sales after card fees everywhere and reports the fees paid', () => {
    expect(dashboard.totals).toEqual({ inflow: 14400, outflow: 2000, net: 12400 });
    expect(dashboard.byCategory.inflow).toEqual([
      { key: 'consulta', label: 'Consulta', value: 9600 },
      { key: 'vacina', label: 'Vacina', value: 4800 },
    ]);
    expect(dashboard.byPaymentMethod.inflow).toEqual([{ key: 'Cartão de crédito', label: 'Cartão de crédito', value: 14400 }]);
    expect(dashboard.series.day[0]).toEqual({ key: '2026-06-01', inflow: 14400, outflow: 0, net: 14400 });
    expect(dashboard.cardFees).toEqual({ total: 600, estimated: true, turnedOn: '2026-06-10' });
  });

  it('splits spending by saved card', () => {
    expect(dashboard.byPaymentMethod.outflow).toEqual([{ key: 'card:card-1', label: 'Nubank', value: 2000 }]);
  });
});
