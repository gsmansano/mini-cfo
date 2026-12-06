import { isValidISODate, toCents } from './format';

export interface PeriodTotals {
  period: string;
  inflow: string;
  outflow: string;
  entry_count: number;
  open_count: number;
}

export interface CalendarTotalsResponse {
  from: string;
  to: string;
  by: 'day' | 'month';
  totals: PeriodTotals[];
}

export interface CalendarRange {
  from: string;
  to: string;
  by: 'day' | 'month';
}

export interface GridDay {
  date: string;
  day: number;
  inMonth: boolean;
}

export interface TotalsCents {
  inflow: number;
  outflow: number;
  entryCount: number;
  openCount: number;
}

export const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const FIRST_YEAR = 2000;
export const LAST_YEAR = 2099;

export const EMPTY_TOTALS: TotalsCents = { inflow: 0, outflow: 0, entryCount: 0, openCount: 0 };

const toUTC = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

const toISO = (date: Date) => date.toISOString().slice(0, 10);

const daysInMonth = (year: number, monthIndex: number) => new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

export function addDays(iso: string, days: number): string {
  const date = toUTC(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toISO(date);
}

export function addMonths(iso: string, months: number): string {
  const date = toUTC(iso);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const day = Math.min(date.getUTCDate(), daysInMonth(target.getUTCFullYear(), target.getUTCMonth()));
  target.setUTCDate(day);
  return toISO(target);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function monthOf(year: number, monthIndex: number): string {
  return `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function monthParts(month: string): { year: number; monthIndex: number } {
  return { year: Number(month.slice(0, 4)), monthIndex: Number(month.slice(5, 7)) - 1 };
}

export function stepMonth(month: string, direction: 1 | -1): string {
  return monthKey(addMonths(`${month}-01`, direction));
}

export function monthGrid(month: string): GridDay[] {
  const first = toUTC(`${month}-01`);
  const monthIndex = first.getUTCMonth();
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay());
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), monthIndex + 1, 0));
  const end = new Date(lastDay);
  end.setUTCDate(lastDay.getUTCDate() + (6 - lastDay.getUTCDay()));
  const days: GridDay[] = [];
  for (const cursor = start; cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    days.push({ date: toISO(cursor), day: cursor.getUTCDate(), inMonth: cursor.getUTCMonth() === monthIndex });
  }
  return days;
}

export interface StripDay {
  date: string;
  day: number;
  weekday: string;
}

export function monthDays(month: string): StripDay[] {
  return monthGrid(month)
    .filter((cell) => cell.inMonth)
    .map((cell) => ({ date: cell.date, day: cell.day, weekday: WEEKDAY_SHORT[toUTC(cell.date).getUTCDay()] }));
}

export function gridRange(month: string): CalendarRange {
  const grid = monthGrid(month);
  return { from: grid[0].date, to: grid[grid.length - 1].date, by: 'day' };
}

export function totalsQuery(range: CalendarRange): string {
  const params = new URLSearchParams({ from: range.from, to: range.to, by: range.by });
  return `/calendar/totals?${params.toString()}`;
}

export function totalsByPeriod(totals: PeriodTotals[] | undefined): Map<string, TotalsCents> {
  const map = new Map<string, TotalsCents>();
  for (const row of totals ?? []) {
    map.set(row.period, {
      inflow: toCents(row.inflow) ?? 0,
      outflow: toCents(row.outflow) ?? 0,
      entryCount: row.entry_count,
      openCount: row.open_count,
    });
  }
  return map;
}

export function yearOptions(today: string, shown: number, span = 10): number[] {
  const current = Number(today.slice(0, 4));
  const first = Math.max(FIRST_YEAR, Math.min(current - span, shown));
  const last = Math.min(LAST_YEAR, Math.max(current + 1, shown));
  return Array.from({ length: last - first + 1 }, (_, index) => last - index);
}

const longDay = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function dayTitle(iso: string): string {
  const text = longDay.format(toUTC(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function openLabel(count: number): string {
  return count === 1 ? '1 em aberto' : `${count} em aberto`;
}

export function isCalendarDate(value: string): boolean {
  return isValidISODate(value) && value >= `${FIRST_YEAR}-01-01` && value <= `${LAST_YEAR}-12-31`;
}
