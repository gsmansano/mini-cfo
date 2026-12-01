import { describe, expect, it } from 'vitest';
import {
  calculateCashFlowRunway,
  calculateDailyAverage,
  calculateFixedBurnRate,
  DailyTotal,
  ExpenseEntry,
} from './metrics';

const dailyTotals: DailyTotal[] = [
  { date: '2026-06-01', netAmount: 1500 },
  { date: '2026-06-02', netAmount: 2000 },
  { date: '2026-06-03', netAmount: -500 },
  { date: '2026-06-04', netAmount: 3000 },
  { date: '2026-06-05', netAmount: 1000 },
];

const expenses: ExpenseEntry[] = [
  { amount: 5000, isFixed: true },
  { amount: 200, isFixed: false },
  { amount: 1500, isFixed: true },
  { amount: 800, isFixed: true },
  { amount: 300, isFixed: false },
];

describe('calculateDailyAverage', () => {
  it('averages the last N days', () => {
    expect(calculateDailyAverage(dailyTotals, 3)).toBeCloseTo(3500 / 3, 10);
  });

  it('divides by the window even when fewer days exist', () => {
    expect(calculateDailyAverage(dailyTotals, 7)).toBe(1000);
  });

  it('returns 0 for an empty list or a non-positive window', () => {
    expect(calculateDailyAverage([], 7)).toBe(0);
    expect(calculateDailyAverage(dailyTotals, 0)).toBe(0);
    expect(calculateDailyAverage(dailyTotals, -1)).toBe(0);
  });
});

describe('calculateFixedBurnRate', () => {
  it('sums only fixed expenses', () => {
    expect(calculateFixedBurnRate(expenses)).toBe(7300);
  });

  it('uses absolute values', () => {
    expect(calculateFixedBurnRate([{ amount: -400, isFixed: true }])).toBe(400);
  });

  it('returns 0 with no fixed expenses', () => {
    expect(calculateFixedBurnRate([{ amount: 100, isFixed: false }])).toBe(0);
  });
});

describe('calculateCashFlowRunway', () => {
  it('divides liquidity by the daily burn', () => {
    expect(calculateCashFlowRunway(25000, 7300 / 30)).toBeCloseTo(102.7397, 4);
  });

  it('returns Infinity when nothing is burned', () => {
    expect(calculateCashFlowRunway(25000, 0)).toBe(Infinity);
    expect(calculateCashFlowRunway(25000, -10)).toBe(Infinity);
  });
});
