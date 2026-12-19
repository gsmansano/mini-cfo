import { addDays, MONTH_NAMES } from './calendar';
import { EXPENSE_TYPE_LABELS, type ExpenseType } from './entries';
import { formatCents, formatDate, isValidISODate, toCents } from './format';

export type PeriodChoice =
  | 'this_week'
  | 'this_month'
  | 'this_quarter'
  | 'ytd'
  | 'last_year'
  | 'month'
  | 'year'
  | 'range';

export type MetricsPeriod =
  | { period: 'this_week' | 'this_month' | 'this_quarter' | 'ytd' | 'last_year' }
  | { period: 'month'; year: number; month: number }
  | { period: 'year'; year: number }
  | { period: 'range'; from: string; to: string };

export type PeriodSelection = {
  choice: PeriodChoice;
  year: number;
  month: number;
  from: string;
  to: string;
};

export type MetricBucket = { key: string; label: string; value: string };
export type SeriesRow = { key: string; inflow: string; outflow: string; net: string };
export type OpenTotal = { total: string; count: number };
export type MonthExtremes = { highest: { key: string; value: string }; lowest: { key: string; value: string } } | null;

export interface FinancialMetrics {
  period: { from: string; to: string; elapsed_to: string | null };
  totals: { inflow: string; outflow: string; net: string };
  averages: { inflow_per_day: string; inflow_per_active_day: string };
  by_weekday: MetricBucket[];
  series: { day: SeriesRow[]; week: SeriesRow[]; month: SeriesRow[]; year: SeriesRow[] };
  extremes: { inflow: MonthExtremes; outflow: MonthExtremes };
  by_category: { inflow: MetricBucket[]; outflow: MetricBucket[] };
  by_group: MetricBucket[];
  by_expense_type: MetricBucket[];
  by_payment_method: { inflow: MetricBucket[]; outflow: MetricBucket[] };
  open: { to_pay: OpenTotal; to_receive: OpenTotal; overdue: { to_pay: OpenTotal; to_receive: OpenTotal } };
  fixed_costs: { total: string; average_per_month: string };
  card_fees?: { total: string; estimated: boolean; turned_on: string | null };
  personal?: { hidden: boolean; outflow: string };
}

export function personalNote(personal: FinancialMetrics['personal']): string | null {
  const cents = toCents(personal?.outflow ?? '0') ?? 0;
  if (!personal || cents <= 0) return null;
  const amount = formatCents(cents);
  return personal.hidden
    ? `${amount} em gastos pessoais escondidos destes números.`
    : `Estes números incluem ${amount} em gastos pessoais.`;
}

export type CardNames = Map<string, string>;

export function cardFeeLines(fees: FinancialMetrics['card_fees']): { total: string | null; turnedOn: string | null } {
  if (!fees) return { total: null, turnedOn: null };
  const cents = toCents(fees.total) ?? 0;
  return {
    total: cents > 0 ? `Você pagou ${fees.estimated ? '≈ ' : ''}${formatCents(cents)} em taxas de cartão. As entradas já estão sem elas.` : null,
    turnedOn: fees.turned_on ? `Antes de ${formatDate(fees.turned_on)} as taxas de cartão eram lançadas como despesa.` : null,
  };
}

export function paymentMethodLabel(names: CardNames) {
  return (bucket: MetricBucket): string =>
    bucket.key.startsWith('card:') ? names.get(bucket.key.slice(5)) ?? bucket.label : bucket.label;
}

export const PERIOD_OPTIONS: { value: PeriodChoice; label: string }[] = [
  { value: 'this_week', label: 'Esta semana' },
  { value: 'this_month', label: 'Este mês' },
  { value: 'this_quarter', label: 'Este trimestre' },
  { value: 'ytd', label: 'Este ano até hoje' },
  { value: 'last_year', label: 'Ano passado' },
  { value: 'month', label: 'Escolher mês' },
  { value: 'year', label: 'Escolher ano' },
  { value: 'range', label: 'Intervalo' },
];

export const MAX_RANGE_DAYS = 366;
export const DAY_BUCKET_LIMIT = 62;
export const TOP_ROWS = 8;
export const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const DAY_MS = 24 * 60 * 60 * 1000;
const toUTC = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to).getTime() - toUTC(from).getTime()) / DAY_MS);
}

export function initialSelection(today: string): PeriodSelection {
  return {
    choice: 'this_month',
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
    from: `${today.slice(0, 7)}-01`,
    to: today,
  };
}

export function rangeError(from: string, to: string): string | null {
  if (!from || !to) return 'Escolha as duas datas.';
  if (!isValidISODate(from) || !isValidISODate(to)) return 'Complete as duas datas (dd/mm/aaaa).';
  if (from > to) return 'A data inicial vem depois da final.';
  if (daysBetween(from, to) > MAX_RANGE_DAYS) return `O intervalo pode ter no máximo ${MAX_RANGE_DAYS} dias.`;
  return null;
}

export function toMetricsPeriod(selection: PeriodSelection): MetricsPeriod | null {
  switch (selection.choice) {
    case 'month':
      return { period: 'month', year: selection.year, month: selection.month };
    case 'year':
      return { period: 'year', year: selection.year };
    case 'range':
      return rangeError(selection.from, selection.to) ? null : { period: 'range', from: selection.from, to: selection.to };
    default:
      return { period: selection.choice };
  }
}

export function metricsQuery(period: MetricsPeriod, today: string, hidePersonal = false): string {
  const params = new URLSearchParams({ today });
  for (const [key, value] of Object.entries(period)) {
    params.set(key, String(value));
  }
  if (hidePersonal) params.set('personal', 'hide');
  return `/metrics?${params.toString()}`;
}

export function periodCaption(period: FinancialMetrics['period']): string {
  const base = `${formatDate(period.from)} a ${formatDate(period.to)}`;
  if (period.elapsed_to === null) return `${base} · ainda não começou`;
  if (period.elapsed_to < period.to) return `${base} · até hoje`;
  return base;
}

export type Granularity = 'day' | 'week' | 'month';

export function chartGranularity(choice: PeriodChoice, from: string, to: string): Granularity {
  switch (choice) {
    case 'this_week':
    case 'this_month':
    case 'month':
      return 'day';
    case 'this_quarter':
      return 'week';
    case 'range':
      return daysBetween(from, to) < DAY_BUCKET_LIMIT ? 'day' : 'month';
    default:
      return 'month';
  }
}

export function weekStart(iso: string): string {
  const weekday = (toUTC(iso).getUTCDay() + 6) % 7;
  return addDays(iso, -weekday);
}

function nextMonth(key: string): string {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function bucketKeys(granularity: Granularity, from: string, to: string): string[] {
  const keys: string[] = [];
  if (granularity === 'month') {
    for (let key = from.slice(0, 7); key <= to.slice(0, 7); key = nextMonth(key)) keys.push(key);
    return keys;
  }
  const step = granularity === 'week' ? 7 : 1;
  for (let day = granularity === 'week' ? weekStart(from) : from; day <= to; day = addDays(day, step)) keys.push(day);
  return keys;
}

const shortMonth = (index: number) => MONTH_NAMES[index].slice(0, 3).toLowerCase();

export function bucketLabel(granularity: Granularity, key: string): string {
  if (granularity === 'month') return `${shortMonth(Number(key.slice(5, 7)) - 1)}/${key.slice(2, 4)}`;
  return `${key.slice(8, 10)}/${key.slice(5, 7)}`;
}

export function bucketTitle(granularity: Granularity, key: string): string {
  if (granularity === 'month') return monthTitle(key);
  if (granularity === 'week') return `Semana de ${formatDate(key)}`;
  return formatDate(key);
}

export function monthTitle(key: string): string {
  return `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} de ${key.slice(0, 4)}`;
}

export type ChartBucket = { key: string; label: string; title: string; inflow: number; outflow: number; net: number };

export function chartBuckets(rows: SeriesRow[], granularity: Granularity, from: string, to: string): ChartBucket[] {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return bucketKeys(granularity, from, to).map((key) => {
    const row = byKey.get(key);
    return {
      key,
      label: bucketLabel(granularity, key),
      title: bucketTitle(granularity, key),
      inflow: row ? toCents(row.inflow) ?? 0 : 0,
      outflow: row ? toCents(row.outflow) ?? 0 : 0,
      net: row ? toCents(row.net) ?? 0 : 0,
    };
  });
}

export function niceTicks(maxCents: number, count = 4): number[] {
  if (maxCents <= 0) return [0];
  const rough = maxCents / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough)!;
  const ticks: number[] = [];
  for (let value = 0; value < maxCents + step; value += step) {
    ticks.push(Math.round(value));
    if (value >= maxCents) break;
  }
  return ticks;
}

const compact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function compactMoney(cents: number): string {
  return compact.format(cents / 100).replace(/ /g, ' ');
}

export function share(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export type BreakdownRow = { key: string; label: string; cents: number };

export function toRows(buckets: MetricBucket[], labelOf: (bucket: MetricBucket) => string = (bucket) => bucket.label): BreakdownRow[] {
  return buckets.map((bucket) => ({ key: bucket.key, label: labelOf(bucket), cents: toCents(bucket.value) ?? 0 }));
}

export const OTHERS_KEY = '__others__';

export function foldTop(rows: BreakdownRow[], limit = TOP_ROWS): BreakdownRow[] {
  if (rows.length <= limit + 1) return rows;
  const others = rows.slice(limit).reduce((sum, row) => sum + row.cents, 0);
  return [...rows.slice(0, limit), { key: OTHERS_KEY, label: 'Outros', cents: others }];
}

export function expenseTypeLabel(bucket: MetricBucket): string {
  return EXPENSE_TYPE_LABELS[bucket.key as ExpenseType] ?? bucket.label;
}

export function weekdayRows(buckets: MetricBucket[]): BreakdownRow[] {
  const byKey = new Map(buckets.map((bucket) => [bucket.key, toCents(bucket.value) ?? 0]));
  return WEEKDAY_LABELS.map((label, index) => ({ key: String(index + 1), label, cents: byKey.get(String(index + 1)) ?? 0 }));
}

export function countLabel(count: number): string {
  return count === 1 ? '1 lançamento' : `${count} lançamentos`;
}

export function hasEntries(metrics: FinancialMetrics): boolean {
  return metrics.series.day.length > 0;
}
