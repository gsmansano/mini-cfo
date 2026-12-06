import { evaluateMetric, type GroupBy, type MetricBucket, type MetricFacts, type MetricSetting } from './metric_engine';
import { addDays, monthsBetween, type Period } from './periods';
import { feesTurnedOnWithin, summarizeCardFees } from './card_fees';

type ScalarSetting = MetricSetting & { groupBy?: undefined };
type GroupedSetting = MetricSetting & { groupBy: GroupBy };

export const PRESETS = {
  inflowTotal: { measure: 'total', flow: 'inflow' },
  outflowTotal: { measure: 'total', flow: 'outflow' },
  netTotal: { measure: 'total', flow: 'net' },
  inflowPerDay: { measure: 'average_per_day', flow: 'inflow' },
  inflowPerActiveDay: { measure: 'average_per_active_day', flow: 'inflow' },
  inflowPerWeekday: { measure: 'average_per_active_day', flow: 'inflow', groupBy: 'weekday' },
  inflowByCategory: { measure: 'total', flow: 'inflow', groupBy: 'category' },
  outflowByCategory: { measure: 'total', flow: 'outflow', groupBy: 'category' },
  outflowByGroup: { measure: 'total', flow: 'outflow', groupBy: 'category_group' },
  outflowByExpenseType: { measure: 'total', flow: 'outflow', groupBy: 'expense_type' },
  inflowByPaymentMethod: { measure: 'total', flow: 'inflow', groupBy: 'payment_method' },
  outflowByPaymentMethod: { measure: 'total', flow: 'outflow', groupBy: 'payment_method' },
  fixedCosts: { measure: 'total', flow: 'outflow', filter: { expenseTypes: ['fixed'] } },
} satisfies Record<string, ScalarSetting | GroupedSetting>;

export const SERIES_GRANULARITIES = ['day', 'week', 'month', 'year'] as const;

export type SeriesRow = { key: string; inflow: number; outflow: number; net: number };
export type OpenTotal = { total: number; count: number };
export type MonthExtreme = { key: string; value: number };
export type Extremes = { highest: MonthExtreme; lowest: MonthExtreme } | null;

export type Dashboard = {
  period: Period;
  totals: { inflow: number; outflow: number; net: number };
  averages: { inflowPerDay: number; inflowPerActiveDay: number };
  byWeekday: MetricBucket[];
  series: Record<(typeof SERIES_GRANULARITIES)[number], SeriesRow[]>;
  extremes: { inflow: Extremes; outflow: Extremes };
  byCategory: { inflow: MetricBucket[]; outflow: MetricBucket[] };
  byGroup: MetricBucket[];
  byExpenseType: MetricBucket[];
  byPaymentMethod: { inflow: MetricBucket[]; outflow: MetricBucket[] };
  open: { toPay: OpenTotal; toReceive: OpenTotal; overdue: { toPay: OpenTotal; toReceive: OpenTotal } };
  fixedCosts: { total: number; averagePerMonth: number };
  cardFees: { total: number; estimated: boolean; turnedOn: string | null };
};

const EARLIEST_DAY = '1900-01-01';

function series(facts: MetricFacts, period: Period, groupBy: GroupBy): SeriesRow[] {
  const rows = new Map<string, SeriesRow>();
  for (const flow of ['inflow', 'outflow', 'net'] as const) {
    for (const bucket of evaluateMetric({ measure: 'total', flow, groupBy }, facts, period)) {
      const row = rows.get(bucket.key) ?? { key: bucket.key, inflow: 0, outflow: 0, net: 0 };
      row[flow] = bucket.value;
      rows.set(bucket.key, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function elapsedMonths(period: Period): string[] {
  return period.elapsedTo ? monthsBetween(period.from, period.elapsedTo) : [];
}

function extremes(months: string[], rows: SeriesRow[], flow: 'inflow' | 'outflow'): Extremes {
  if (months.length < 2) return null;
  const byMonth = new Map(rows.map((row) => [row.key, row[flow]]));
  const values = months.map((key) => ({ key, value: byMonth.get(key) ?? 0 }));
  const pick = (better: (a: number, b: number) => boolean) =>
    values.reduce((best, current) => (better(current.value, best.value) ? current : best));
  return { highest: pick((a, b) => a > b), lowest: pick((a, b) => a < b) };
}

function openTotal(facts: MetricFacts, period: Period, flow: 'inflow' | 'outflow'): OpenTotal {
  const setting = { flow, filter: { payment: 'open' as const } };
  return {
    total: evaluateMetric({ ...setting, measure: 'total' }, facts, period),
    count: evaluateMetric({ ...setting, measure: 'count' }, facts, period),
  };
}

export function buildDashboard(
  facts: MetricFacts,
  period: Period,
  today: string,
  feesTurnedOnDays: string[] = []
): Dashboard {
  const run = (setting: ScalarSetting) => evaluateMetric(setting, facts, period);
  const group = (setting: GroupedSetting) => evaluateMetric(setting, facts, period);
  const monthRows = series(facts, period, 'month');
  const months = elapsedMonths(period);
  const yesterday = addDays(today, -1);
  const overduePeriod: Period = { from: EARLIEST_DAY, to: yesterday, elapsedTo: yesterday };
  const fixedTotal = run(PRESETS.fixedCosts);

  return {
    period,
    totals: { inflow: run(PRESETS.inflowTotal), outflow: run(PRESETS.outflowTotal), net: run(PRESETS.netTotal) },
    averages: { inflowPerDay: run(PRESETS.inflowPerDay), inflowPerActiveDay: run(PRESETS.inflowPerActiveDay) },
    byWeekday: group(PRESETS.inflowPerWeekday),
    series: {
      day: series(facts, period, 'day'),
      week: series(facts, period, 'week'),
      month: monthRows,
      year: series(facts, period, 'year'),
    },
    extremes: { inflow: extremes(months, monthRows, 'inflow'), outflow: extremes(months, monthRows, 'outflow') },
    byCategory: { inflow: group(PRESETS.inflowByCategory), outflow: group(PRESETS.outflowByCategory) },
    byGroup: group(PRESETS.outflowByGroup),
    byExpenseType: group(PRESETS.outflowByExpenseType),
    byPaymentMethod: { inflow: group(PRESETS.inflowByPaymentMethod), outflow: group(PRESETS.outflowByPaymentMethod) },
    open: {
      toPay: openTotal(facts, period, 'outflow'),
      toReceive: openTotal(facts, period, 'inflow'),
      overdue: { toPay: openTotal(facts, overduePeriod, 'outflow'), toReceive: openTotal(facts, overduePeriod, 'inflow') },
    },
    fixedCosts: { total: fixedTotal, averagePerMonth: months.length > 0 ? Math.round(fixedTotal / months.length) : 0 },
    cardFees: { ...summarizeCardFees(facts, period), turnedOn: feesTurnedOnWithin(feesTurnedOnDays, period) },
  };
}
