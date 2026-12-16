import { centsToDecimal, toCents } from './entry_group';

export type Frequency = 'day' | 'week' | 'month' | 'year';

export type RecurrenceRule = {
  frequency: Frequency;
  interval: number;
  startDate: string;
  endDate: string | null;
  count: number | null;
};

export type Occurrence = { index: number; date: string };

export type Installment = { date: string; amount: number };

export const MAX_OCCURRENCES = 360;
export const HORIZON_MONTHS = 12;
export const LAST_DATE = '2099-12-31';

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function parts(day: string): [number, number, number] {
  return [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addDays(day: string, days: number): string {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function addMonths(day: string, months: number): string {
  const [year, month, date] = parts(day);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = (total % 12) + 1;
  return `${targetYear}-${pad(targetMonth)}-${pad(Math.min(date, daysInMonth(targetYear, targetMonth)))}`;
}

export function occurrenceDate(rule: RecurrenceRule, index: number): string {
  const step = rule.interval * index;
  switch (rule.frequency) {
    case 'day':
      return addDays(rule.startDate, step);
    case 'week':
      return addDays(rule.startDate, step * 7);
    case 'month':
      return addMonths(rule.startDate, step);
    case 'year':
      return addMonths(rule.startDate, step * 12);
  }
}

export function isOpenEnded(rule: RecurrenceRule): boolean {
  return rule.endDate === null && rule.count === null;
}

export function recurringHorizon(today: string): string {
  return addMonths(today, HORIZON_MONTHS);
}

export function occurrencesBetween(rule: RecurrenceRule, fromIndex: number, through: string): Occurrence[] {
  const last = [through, rule.endDate ?? LAST_DATE, LAST_DATE].sort()[0];
  const occurrences: Occurrence[] = [];
  for (let index = fromIndex; rule.count === null || index < rule.count; index += 1) {
    const date = occurrenceDate(rule, index);
    if (date > last) break;
    occurrences.push({ index, date });
  }
  return occurrences;
}

export function finiteOccurrences(rule: RecurrenceRule): Occurrence[] | null {
  if (isOpenEnded(rule)) return null;
  return occurrencesBetween(rule, 0, rule.endDate ?? LAST_DATE);
}

export type ScheduleProblem = 'too_many' | 'no_occurrence' | 'total_mismatch' | 'dates_out_of_order';

export function checkRecurrence(rule: RecurrenceRule): ScheduleProblem | null {
  const finite = finiteOccurrences(rule);
  if (finite === null) return null;
  if (finite.length === 0) return 'no_occurrence';
  return finite.length > MAX_OCCURRENCES ? 'too_many' : null;
}

export function checkInstallments(installments: Installment[], totalCents: number): ScheduleProblem | null {
  if (installments.length === 0) return 'no_occurrence';
  if (installments.length > MAX_OCCURRENCES) return 'too_many';
  for (let index = 1; index < installments.length; index += 1) {
    if (installments[index].date < installments[index - 1].date) return 'dates_out_of_order';
  }
  const sum = installments.reduce((total, installment) => total + toCents(installment.amount), 0);
  return sum === totalCents ? null : 'total_mismatch';
}

export type GuessTemplate = { items: { amount: string }[]; payments: { amount: string }[] };

export function followPaidAmount<T extends GuessTemplate>(template: T, paidCents: number): T | null {
  if (template.items.length !== 1 || template.payments.length !== 1 || paidCents <= 0) {
    return null;
  }
  if (toCents(Number(template.items[0].amount)) === paidCents) {
    return null;
  }
  const amount = centsToDecimal(paidCents);
  return {
    ...template,
    items: [{ ...template.items[0], amount }],
    payments: [{ ...template.payments[0], amount }],
  };
}
