import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dayTitle,
  gridRange,
  isCalendarDate,
  monthDays,
  monthGrid,
  monthOf,
  monthParts,
  stepMonth,
  totalsByPeriod,
  totalsQuery,
  yearOptions,
} from './calendar';

describe('monthGrid', () => {
  it('fills whole weeks from Sunday to Saturday around the month', () => {
    const grid = monthGrid('2026-12');
    expect(grid[0]).toEqual({ date: '2026-11-29', day: 29, inMonth: false });
    expect(grid[grid.length - 1]).toEqual({ date: '2027-01-02', day: 2, inMonth: false });
    expect(grid).toHaveLength(35);
    expect(grid.filter((day) => day.inMonth)).toHaveLength(31);
  });

  it('needs no padding when the month starts on Sunday and ends on Saturday', () => {
    const grid = monthGrid('2026-02');
    expect(grid).toHaveLength(28);
    expect(grid.every((day) => day.inMonth)).toBe(true);
  });

  it('uses six weeks when the month needs them', () => {
    expect(monthGrid('2026-08')).toHaveLength(42);
  });

  it('asks the totals for the whole visible grid', () => {
    expect(gridRange('2026-12')).toEqual({ from: '2026-11-29', to: '2027-01-02', by: 'day' });
    expect(totalsQuery(gridRange('2026-02'))).toBe('/calendar/totals?from=2026-02-01&to=2026-02-28&by=day');
  });
});

describe('date steps', () => {
  it('moves days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('keeps the day of the month, or the last day when it is shorter', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
  });

  it('steps months across years', () => {
    expect(stepMonth('2026-12', 1)).toBe('2027-01');
    expect(stepMonth('2026-01', -1)).toBe('2025-12');
  });

  it('builds and splits month keys', () => {
    expect(monthOf(2025, 2)).toBe('2025-03');
    expect(monthParts('2025-03')).toEqual({ year: 2025, monthIndex: 2 });
  });
});

describe('yearOptions', () => {
  it('lists recent years, newest first, up to next year', () => {
    const years = yearOptions('2026-12-03', 2026);
    expect(years[0]).toBe(2027);
    expect(years[years.length - 1]).toBe(2016);
  });

  it('always includes the year on screen', () => {
    expect(yearOptions('2026-12-03', 2003).at(-1)).toBe(2003);
    expect(yearOptions('2026-12-03', 2040)[0]).toBe(2040);
  });
});

describe('labels and helpers', () => {
  it('names the day in Portuguese', () => {
    expect(dayTitle('2026-12-03')).toBe('Quinta-feira, 3 de dezembro de 2026');
  });

  it('reads totals as cents per day', () => {
    const map = totalsByPeriod([{ period: '2026-06-01', inflow: '150.15', outflow: '30.00', entry_count: 3, open_count: 2 }]);
    expect(map.get('2026-06-01')).toEqual({ inflow: 15015, outflow: 3000, entryCount: 3, openCount: 2 });
    expect(map.get('2026-06-02')).toBeUndefined();
  });

  it('accepts only real dates within the supported years', () => {
    expect(isCalendarDate('2026-02-28')).toBe(true);
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('1999-12-31')).toBe(false);
    expect(isCalendarDate('')).toBe(false);
  });
});

describe('monthDays', () => {
  it('lists only the days of the month with a short weekday', () => {
    const days = monthDays('2026-12');
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: '2026-12-01', day: 1, weekday: 'Ter' });
    expect(days[30]).toEqual({ date: '2026-12-31', day: 31, weekday: 'Qui' });
  });
});
