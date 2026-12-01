import { describe, expect, it } from 'vitest';
import { calculateProductiveAverage, ProductiveTransaction } from './productive_average';

const week: ProductiveTransaction[] = [
  { date: '2026-06-01', revenue: 1500.5 },
  { date: '2026-06-02', revenue: 2000 },
  { date: '2026-06-03', revenue: 500 },
  { date: '2026-06-04', revenue: 3000.75 },
  { date: '2026-06-05', revenue: 1000.25 },
  { date: '2026-06-06', revenue: 1500 },
  { date: '2026-06-07', revenue: 800 },
];

describe('calculateProductiveAverage', () => {
  it('skips Sundays and closed dates', () => {
    const result = calculateProductiveAverage(week, '2026-06-01', '2026-06-07', ['2026-06-03', '2026-06-10']);
    expect(result).toBe(1800.3);
  });

  it('counts open days with no revenue as zero', () => {
    const result = calculateProductiveAverage(
      [{ date: '2026-06-01', revenue: 300 }],
      '2026-06-01',
      '2026-06-03',
      []
    );
    expect(result).toBe(100);
  });

  it('adds several transactions on the same day in cents', () => {
    const result = calculateProductiveAverage(
      [
        { date: '2026-06-01', revenue: 0.1 },
        { date: '2026-06-01', revenue: 0.2 },
      ],
      '2026-06-01',
      '2026-06-01',
      []
    );
    expect(result).toBe(0.3);
  });

  it('ignores transactions outside the range', () => {
    const result = calculateProductiveAverage(
      [{ date: '2026-05-30', revenue: 999 }, { date: '2026-06-01', revenue: 50 }],
      '2026-06-01',
      '2026-06-01',
      []
    );
    expect(result).toBe(50);
  });

  it('returns 0 when no day is open', () => {
    expect(calculateProductiveAverage(week, '2026-06-07', '2026-06-07', [])).toBe(0);
    expect(calculateProductiveAverage(week, '2026-06-01', '2026-06-01', ['2026-06-01'])).toBe(0);
  });
});
