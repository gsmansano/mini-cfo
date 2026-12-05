export type DateRange = { from: string; to: string };

export type Period = DateRange & { elapsedTo: string | null };

export type PeriodInput =
  | { period: 'this_week' | 'this_month' | 'this_quarter' | 'ytd' | 'last_year' }
  | { period: 'month'; year: number; month: number }
  | { period: 'year'; year: number }
  | { period: 'range'; from: string; to: string };

const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function addDays(day: string, days: number): string {
  return toDay(new Date(toDate(day).getTime() + days * DAY_MS));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);
}

export function weekday(day: string): number {
  return ((toDate(day).getUTCDay() + 6) % 7) + 1;
}

export function weekStart(day: string): string {
  return addDays(day, 1 - weekday(day));
}

export function monthKey(day: string): string {
  return day.slice(0, 7);
}

export function yearKey(day: string): string {
  return day.slice(0, 4);
}

function lastDayOfMonth(year: number, month: number): string {
  return toDay(new Date(Date.UTC(year, month, 0)));
}

export function eachDay(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  let year = Number(from.slice(0, 4));
  let month = Number(from.slice(5, 7));
  const last = monthKey(to);
  while (`${year}-${pad(month)}` <= last) {
    months.push(`${year}-${pad(month)}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

function rangeFor(input: PeriodInput, today: string): DateRange {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  switch (input.period) {
    case 'this_week': {
      const from = weekStart(today);
      return { from, to: addDays(from, 6) };
    }
    case 'this_month':
      return { from: `${year}-${pad(month)}-01`, to: lastDayOfMonth(year, month) };
    case 'this_quarter': {
      const first = Math.floor((month - 1) / 3) * 3 + 1;
      return { from: `${year}-${pad(first)}-01`, to: lastDayOfMonth(year, first + 2) };
    }
    case 'ytd':
      return { from: `${year}-01-01`, to: today };
    case 'last_year':
      return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
    case 'month':
      return { from: `${input.year}-${pad(input.month)}-01`, to: lastDayOfMonth(input.year, input.month) };
    case 'year':
      return { from: `${input.year}-01-01`, to: `${input.year}-12-31` };
    case 'range':
      return { from: input.from, to: input.to };
  }
}

export function resolvePeriod(input: PeriodInput, today: string): Period {
  const range = rangeFor(input, today);
  const elapsedTo = range.from > today ? null : range.to < today ? range.to : today;
  return { ...range, elapsedTo };
}
