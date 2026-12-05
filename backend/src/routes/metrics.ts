import { Hono } from 'hono';
import { fetchMetricItems, fetchMetricPayments, type MetricItemRow, type MetricPaymentRow } from '../db/metrics';
import { centsToDecimal, toCents } from '../core/finance/entry_group';
import type { MetricBucket, MetricFacts } from '../core/finance/metric_engine';
import { canReadReports } from '../core/finance/permissions';
import { buildDashboard, type Dashboard, type Extremes, type OpenTotal, type SeriesRow } from '../core/finance/presets';
import { resolvePeriod } from '../core/finance/periods';
import { validateQuery } from '../middleware/validate';
import { createError } from '../utils/errors';
import { metricsQuerySchema, toPeriodInput, type MetricsQuery } from './metrics.schema';

export const metricsRoute = new Hono();

function serverToday(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toFacts(items: MetricItemRow[], payments: MetricPaymentRow[]): MetricFacts {
  return {
    items: items.map((row) => ({
      entryGroupId: row.entry_group_id,
      entryType: row.entry_type,
      amountCents: toCents(Number(row.amount)),
      date: row.date,
      paid: row.paid,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categoryGroup: row.category_group,
      expenseType: row.expense_type,
    })),
    payments: payments.map((row) => ({
      entryGroupId: row.entry_group_id,
      entryType: row.entry_type,
      method: row.payment_method,
      amountCents: toCents(Number(row.amount)),
      date: row.date,
    })),
  };
}

const money = centsToDecimal;
const buckets = (list: MetricBucket[]) => list.map((bucket) => ({ ...bucket, value: money(bucket.value) }));
const seriesRows = (rows: SeriesRow[]) =>
  rows.map((row) => ({ key: row.key, inflow: money(row.inflow), outflow: money(row.outflow), net: money(row.net) }));
const open = (value: OpenTotal) => ({ total: money(value.total), count: value.count });
const extreme = (value: Extremes) =>
  value && {
    highest: { key: value.highest.key, value: money(value.highest.value) },
    lowest: { key: value.lowest.key, value: money(value.lowest.value) },
  };

function toResponse(dashboard: Dashboard) {
  return {
    period: { from: dashboard.period.from, to: dashboard.period.to, elapsed_to: dashboard.period.elapsedTo },
    totals: {
      inflow: money(dashboard.totals.inflow),
      outflow: money(dashboard.totals.outflow),
      net: money(dashboard.totals.net),
    },
    averages: {
      inflow_per_day: money(dashboard.averages.inflowPerDay),
      inflow_per_active_day: money(dashboard.averages.inflowPerActiveDay),
    },
    by_weekday: buckets(dashboard.byWeekday),
    series: {
      day: seriesRows(dashboard.series.day),
      week: seriesRows(dashboard.series.week),
      month: seriesRows(dashboard.series.month),
      year: seriesRows(dashboard.series.year),
    },
    extremes: { inflow: extreme(dashboard.extremes.inflow), outflow: extreme(dashboard.extremes.outflow) },
    by_category: { inflow: buckets(dashboard.byCategory.inflow), outflow: buckets(dashboard.byCategory.outflow) },
    by_group: buckets(dashboard.byGroup),
    by_expense_type: buckets(dashboard.byExpenseType),
    by_payment_method: {
      inflow: buckets(dashboard.byPaymentMethod.inflow),
      outflow: buckets(dashboard.byPaymentMethod.outflow),
    },
    open: {
      to_pay: open(dashboard.open.toPay),
      to_receive: open(dashboard.open.toReceive),
      overdue: { to_pay: open(dashboard.open.overdue.toPay), to_receive: open(dashboard.open.overdue.toReceive) },
    },
    fixed_costs: {
      total: money(dashboard.fixedCosts.total),
      average_per_month: money(dashboard.fixedCosts.averagePerMonth),
    },
  };
}

metricsRoute.use('*', async (c, next) => {
  if (!canReadReports(c.get('user').role)) {
    return c.json(createError('FORBIDDEN', 'Only the owner can do this'), 403);
  }
  await next();
});

metricsRoute.get('/', validateQuery(metricsQuerySchema), async (c) => {
  const user = c.get('user');
  const query = c.get('validatedQuery') as MetricsQuery;
  const today = query.today ?? serverToday();
  const period = resolvePeriod(toPeriodInput(query), today);
  const range = { businessId: user.businessId, from: period.from, to: period.to };
  const items = await fetchMetricItems({ ...range, today });
  const payments = await fetchMetricPayments(range);
  return c.json(toResponse(buildDashboard(toFacts(items, payments), period, today)));
});
