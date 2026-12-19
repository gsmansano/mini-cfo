import { describe, expect, it } from 'vitest';
import {
  bucketKeys,
  chartBuckets,
  chartGranularity,
  compactMoney,
  foldTop,
  metricsQuery,
  niceTicks,
  periodCaption,
  rangeError,
  share,
  toMetricsPeriod,
  weekdayRows,
  weekStart,
  type BreakdownRow,
} from './dashboard';

const selection = { choice: 'this_month' as const, year: 2026, month: 6, from: '2026-06-01', to: '2026-06-30' };

describe('period selection', () => {
  it('builds the API period for each choice', () => {
    expect(toMetricsPeriod(selection)).toEqual({ period: 'this_month' });
    expect(toMetricsPeriod({ ...selection, choice: 'month' })).toEqual({ period: 'month', year: 2026, month: 6 });
    expect(toMetricsPeriod({ ...selection, choice: 'year' })).toEqual({ period: 'year', year: 2026 });
    expect(toMetricsPeriod({ ...selection, choice: 'range' })).toEqual({ period: 'range', from: '2026-06-01', to: '2026-06-30' });
  });

  it('holds back an invalid range', () => {
    expect(toMetricsPeriod({ ...selection, choice: 'range', from: '2026-07-01' })).toBeNull();
    expect(rangeError('2025-01-01', '2026-06-01')).toMatch(/366/);
    expect(rangeError('', '2026-06-01')).not.toBeNull();
    expect(rangeError('05/1', '2026-06-01')).toBe('Complete as duas datas (dd/mm/aaaa).');
    expect(rangeError('2026-01-01', '2026-12-31')).toBeNull();
  });

  it('writes the query string with the device date', () => {
    expect(metricsQuery({ period: 'month', year: 2026, month: 6 }, '2026-12-05')).toBe(
      '/metrics?today=2026-12-05&period=month&year=2026&month=6'
    );
    expect(metricsQuery({ period: 'this_month' }, '2026-12-05', true)).toBe(
      '/metrics?today=2026-12-05&period=this_month&personal=hide'
    );
  });

  it('describes the resolved period', () => {
    expect(periodCaption({ from: '2026-06-01', to: '2026-06-30', elapsed_to: '2026-06-30' })).toBe('01/06/2026 a 30/06/2026');
    expect(periodCaption({ from: '2026-12-01', to: '2026-12-31', elapsed_to: '2026-12-05' })).toBe('01/12/2026 a 31/12/2026 · até hoje');
    expect(periodCaption({ from: '2027-01-01', to: '2027-01-31', elapsed_to: null })).toMatch(/ainda não começou/);
  });
});

describe('chart buckets', () => {
  it('picks days, weeks or months by period', () => {
    expect(chartGranularity('this_month', '2026-06-01', '2026-06-30')).toBe('day');
    expect(chartGranularity('this_quarter', '2026-04-01', '2026-06-30')).toBe('week');
    expect(chartGranularity('ytd', '2026-01-01', '2026-12-05')).toBe('month');
    expect(chartGranularity('range', '2026-06-01', '2026-07-31')).toBe('day');
    expect(chartGranularity('range', '2026-01-01', '2026-06-30')).toBe('month');
  });

  it('starts weeks on Monday, across a year edge', () => {
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
    expect(bucketKeys('week', '2026-12-30', '2027-01-12')).toEqual(['2026-12-28', '2027-01-04', '2027-01-11']);
  });

  it('lists months across a year edge', () => {
    expect(bucketKeys('month', '2026-11-15', '2027-02-01')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
  });

  it('fills empty buckets with zero, in cents', () => {
    const buckets = chartBuckets([{ key: '2026-06-02', inflow: '10.50', outflow: '0.00', net: '10.50' }], 'day', '2026-06-01', '2026-06-03');
    expect(buckets.map((bucket) => [bucket.key, bucket.label, bucket.inflow, bucket.net])).toEqual([
      ['2026-06-01', '01/06', 0, 0],
      ['2026-06-02', '02/06', 1050, 1050],
      ['2026-06-03', '03/06', 0, 0],
    ]);
    expect(chartBuckets([], 'month', '2026-01-01', '2026-02-10').map((bucket) => [bucket.label, bucket.title])).toEqual([
      ['jan/26', 'Janeiro de 2026'],
      ['fev/26', 'Fevereiro de 2026'],
    ]);
  });
});

describe('axis and money', () => {
  it('rounds ticks to nice steps that cover the top value', () => {
    expect(niceTicks(0)).toEqual([0]);
    expect(niceTicks(1_870_000)).toEqual([0, 500_000, 1_000_000, 1_500_000, 2_000_000]);
    expect(niceTicks(95_000)).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
  });

  it('writes compact money', () => {
    expect(compactMoney(95_000)).toBe('R$ 950');
    expect(compactMoney(123_400)).toBe('R$ 1,2 mil');
    expect(compactMoney(150_000_000)).toBe('R$ 1,5 mi');
  });
});

describe('breakdowns', () => {
  it('gives whole percent shares and never divides by zero', () => {
    expect(share(1, 3)).toBe(33);
    expect(share(5, 0)).toBe(0);
  });

  it('folds the tail into Outros with the same total', () => {
    const rows: BreakdownRow[] = Array.from({ length: 12 }, (_, index) => ({ key: `c${index}`, label: `C${index}`, cents: 1000 - index }));
    const folded = foldTop(rows);
    expect(folded).toHaveLength(9);
    expect(folded[8]).toEqual({ key: '__others__', label: 'Outros', cents: 992 + 991 + 990 + 989 });
    expect(folded.reduce((sum, row) => sum + row.cents, 0)).toBe(rows.reduce((sum, row) => sum + row.cents, 0));
  });

  it('keeps a list of nine whole instead of folding one line', () => {
    const rows: BreakdownRow[] = Array.from({ length: 9 }, (_, index) => ({ key: `c${index}`, label: `C${index}`, cents: 10 }));
    expect(foldTop(rows)).toHaveLength(9);
  });

  it('shows all seven weekdays, zero where there was no revenue', () => {
    expect(weekdayRows([{ key: '1', label: '1', value: '150.00' }]).map((row) => [row.label, row.cents])).toEqual([
      ['Seg', 15000],
      ['Ter', 0],
      ['Qua', 0],
      ['Qui', 0],
      ['Sex', 0],
      ['Sáb', 0],
      ['Dom', 0],
    ]);
  });
});

describe('personal spending on the dashboard', () => {
  it('says how much personal spending the numbers hide or include, and nothing when there is none', async () => {
    const { personalNote } = await import('./dashboard');
    expect(personalNote({ hidden: true, outflow: '1234.50' })).toBe('R$ 1.234,50 em gastos pessoais escondidos destes números.');
    expect(personalNote({ hidden: false, outflow: '40.00' })).toBe('Estes números incluem R$ 40,00 em gastos pessoais.');
    expect(personalNote({ hidden: true, outflow: '0.00' })).toBeNull();
    expect(personalNote(undefined)).toBeNull();
  });
});

describe('card fees on the dashboard', () => {
  it('writes the fee total, with ≈ for estimates, and the turned-on note', async () => {
    const { cardFeeLines } = await import('./dashboard');
    expect(cardFeeLines({ total: '37.00', estimated: true, turned_on: '2026-11-10' })).toEqual({
      total: 'Você pagou ≈ R$ 37,00 em taxas de cartão. As entradas já estão sem elas.',
      turnedOn: 'Antes de 10/11/2026 as taxas de cartão eram lançadas como despesa.',
    });
    expect(cardFeeLines({ total: '0.00', estimated: false, turned_on: null })).toEqual({ total: null, turnedOn: null });
    expect(cardFeeLines(undefined)).toEqual({ total: null, turnedOn: null });
  });

  it('names saved cards in the payment list and keeps other labels', async () => {
    const { paymentMethodLabel } = await import('./dashboard');
    const label = paymentMethodLabel(new Map([['c1', 'Nubank (crédito)']]));
    expect(label({ key: 'card:c1', label: 'Nubank', value: '10.00' })).toBe('Nubank (crédito)');
    expect(label({ key: 'card:gone', label: 'Velho', value: '10.00' })).toBe('Velho');
    expect(label({ key: 'Pix', label: 'Pix', value: '10.00' })).toBe('Pix');
  });
});
