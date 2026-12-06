import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, eachDay, monthsBetween, resolvePeriod, weekday, weekStart } from './periods';

describe('date helpers', () => {
  it('numbers weekdays from Monday (1) to Sunday (7)', () => {
    expect(weekday('2026-12-07')).toBe(1);
    expect(weekday('2026-12-13')).toBe(7);
  });

  it('starts weeks on Monday, across a year boundary', () => {
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
    expect(weekStart('2026-12-28')).toBe('2026-12-28');
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
  });

  it('adds days and counts days, through a leap day', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2028-02-01', '2028-03-01')).toBe(29);
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('lists the months a range touches', () => {
    expect(monthsBetween('2026-11-15', '2027-02-01')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthsBetween('2026-06-10', '2026-06-20')).toEqual(['2026-06']);
  });
});

describe('resolvePeriod', () => {
  const today = '2026-12-05';

  it('resolves the relative periods around today', () => {
    expect(resolvePeriod({ period: 'this_week' }, today)).toEqual({ from: '2026-11-30', to: '2026-12-06', elapsedTo: today });
    expect(resolvePeriod({ period: 'this_month' }, today)).toEqual({ from: '2026-12-01', to: '2026-12-31', elapsedTo: today });
    expect(resolvePeriod({ period: 'this_quarter' }, today)).toEqual({ from: '2026-10-01', to: '2026-12-31', elapsedTo: today });
    expect(resolvePeriod({ period: 'ytd' }, today)).toEqual({ from: '2026-01-01', to: today, elapsedTo: today });
    expect(resolvePeriod({ period: 'last_year' }, today)).toEqual({ from: '2025-01-01', to: '2025-12-31', elapsedTo: '2025-12-31' });
  });

  it('resolves the first quarter and February of a leap year', () => {
    expect(resolvePeriod({ period: 'this_quarter' }, '2028-02-10').to).toBe('2028-03-31');
    expect(resolvePeriod({ period: 'month', year: 2028, month: 2 }, today).to).toBe('2028-02-29');
    expect(resolvePeriod({ period: 'month', year: 2027, month: 2 }, today).to).toBe('2027-02-28');
  });

  it('resolves a given month, year and range', () => {
    expect(resolvePeriod({ period: 'month', year: 2026, month: 3 }, today)).toEqual({ from: '2026-03-01', to: '2026-03-31', elapsedTo: '2026-03-31' });
    expect(resolvePeriod({ period: 'year', year: 2026 }, today)).toEqual({ from: '2026-01-01', to: '2026-12-31', elapsedTo: today });
    expect(resolvePeriod({ period: 'range', from: '2026-11-20', to: '2026-12-10' }, today)).toEqual({
      from: '2026-11-20',
      to: '2026-12-10',
      elapsedTo: today,
    });
  });

  it('has no elapsed days for a future period', () => {
    expect(resolvePeriod({ period: 'month', year: 2027, month: 1 }, today).elapsedTo).toBeNull();
  });
});
