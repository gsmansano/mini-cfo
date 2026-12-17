import { describe, expect, it } from 'vitest';
import {
  addMonths,
  checkInstallments,
  checkRecurrence,
  finiteOccurrences,
  followPaidAmount,
  occurrenceDate,
  occurrencesBetween,
  recurringHorizon,
  type RecurrenceRule,
} from './schedule';

const rule = (patch: Partial<RecurrenceRule>): RecurrenceRule => ({
  frequency: 'month',
  interval: 1,
  startDate: '2026-01-31',
  endDate: null,
  count: null,
  ...patch,
});

describe('addMonths', () => {
  it('keeps the day and clamps to the last day of short months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 3)).toBe('2026-04-30');
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15');
    expect(addMonths('2026-03-10', -3)).toBe('2025-12-10');
  });
});

describe('occurrenceDate', () => {
  it('counts every month from the start day, never drifting after a short month', () => {
    const monthly = rule({});
    expect([0, 1, 2, 3].map((index) => occurrenceDate(monthly, index))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('steps days, weeks and years by the interval', () => {
    expect(occurrenceDate(rule({ frequency: 'day', interval: 15, startDate: '2026-12-20' }), 1)).toBe('2027-01-04');
    expect(occurrenceDate(rule({ frequency: 'week', interval: 2, startDate: '2026-12-07' }), 2)).toBe('2027-01-04');
    expect(occurrenceDate(rule({ frequency: 'year', startDate: '2028-02-29' }), 1)).toBe('2029-02-28');
    expect(occurrenceDate(rule({ frequency: 'month', interval: 3, startDate: '2026-01-10' }), 2)).toBe('2026-07-10');
  });
});

describe('occurrencesBetween', () => {
  it('stops at the through date, the end date or the count', () => {
    const monthly = rule({ startDate: '2026-01-10' });
    expect(occurrencesBetween(monthly, 0, '2026-03-10').map((o) => o.date)).toEqual([
      '2026-01-10',
      '2026-02-10',
      '2026-03-10',
    ]);
    expect(occurrencesBetween({ ...monthly, endDate: '2026-02-20' }, 0, '2027-01-01')).toHaveLength(2);
    expect(occurrencesBetween({ ...monthly, count: 4 }, 0, '2030-01-01')).toHaveLength(4);
  });

  it('continues from a given index', () => {
    const monthly = rule({ startDate: '2026-01-10' });
    expect(occurrencesBetween(monthly, 2, '2026-04-10')).toEqual([
      { index: 2, date: '2026-03-10' },
      { index: 3, date: '2026-04-10' },
    ]);
  });
});

describe('recurringHorizon and finiteOccurrences', () => {
  it('looks twelve months ahead', () => {
    expect(recurringHorizon('2026-12-05')).toBe('2027-12-05');
  });

  it('lists a finite rule in full and leaves an open-ended one alone', () => {
    expect(finiteOccurrences(rule({}))).toBeNull();
    expect(finiteOccurrences(rule({ count: 3 }))).toHaveLength(3);
    expect(finiteOccurrences(rule({ startDate: '2026-01-10', endDate: '2026-12-31' }))).toHaveLength(12);
  });
});

describe('checkRecurrence', () => {
  it('accepts open-ended and reasonable finite rules', () => {
    expect(checkRecurrence(rule({}))).toBeNull();
    expect(checkRecurrence(rule({ count: 360 }))).toBeNull();
  });

  it('refuses more than 360 occurrences', () => {
    expect(checkRecurrence(rule({ count: 361 }))).toBe('too_many');
    expect(checkRecurrence(rule({ frequency: 'day', startDate: '2026-01-01', endDate: '2027-12-31' }))).toBe('too_many');
  });
});

describe('checkInstallments', () => {
  const plan = [
    { date: '2026-12-05', amount: 100 },
    { date: '2026-12-25', amount: 100 },
    { date: '2027-01-14', amount: 100.01 },
  ];

  it('accepts installments that add up to the total, in date order', () => {
    expect(checkInstallments(plan, 30001)).toBeNull();
  });

  it('refuses a wrong total, dates out of order, an empty or an oversized plan', () => {
    expect(checkInstallments(plan, 30000)).toBe('total_mismatch');
    expect(checkInstallments([plan[1], plan[0]], 20000)).toBe('dates_out_of_order');
    expect(checkInstallments([], 0)).toBe('no_occurrence');
    const many = Array.from({ length: 361 }, () => ({ date: '2026-12-05', amount: 1 }));
    expect(checkInstallments(many, 36100)).toBe('too_many');
  });
});

describe('followPaidAmount', () => {
  const template = {
    description: 'Conta de água',
    items: [{ category_id: 'c1', amount: '150.00', expense_type: 'fixed' }],
    payments: [{ payment_method: 'Boleto', amount: '150.00' }],
  };

  it('moves the guess to the amount just paid, keeping everything else', () => {
    expect(followPaidAmount(template, 16347)).toEqual({
      description: 'Conta de água',
      items: [{ category_id: 'c1', amount: '163.47', expense_type: 'fixed' }],
      payments: [{ payment_method: 'Boleto', amount: '163.47' }],
    });
  });

  it('changes nothing for the same amount, a bad amount or a bill with several parts', () => {
    expect(followPaidAmount(template, 15000)).toBeNull();
    expect(followPaidAmount(template, 0)).toBeNull();
    expect(followPaidAmount({ ...template, payments: [...template.payments, ...template.payments] }, 16000)).toBeNull();
  });
});
