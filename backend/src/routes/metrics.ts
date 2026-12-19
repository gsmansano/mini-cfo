import { Hono } from 'hono';
import {
  fetchFeesTurnedOnDays,
  fetchMetricGroupFees,
  fetchMetricItems,
  fetchMetricPayments,
  type MetricGroupFeeRow,
  type MetricItemRow,
  type MetricPaymentRow,
} from '../db/metrics';
import { applyCardFees } from '../core/finance/card_fees';
import { centsToDecimal, toCents } from '../core/finance/entry_group';
import type { MetricBucket, MetricFacts } from '../core/finance/metric_engine';
import { canReadReports } from '../core/finance/permissions';
import { buildDashboard, type Dashboard, type Extremes, type OpenTotal, type SeriesRow } from '../core/finance/presets';
import { resolvePeriod } from '../core/finance/periods';
import { isPersonalGroup, personalOutflow, splitPersonal } from '../core/finance/personal';
import { validateQuery } from '../middleware/validate';
import { createError } from '../utils/errors';
import { serverToday } from '../utils/today';
import { metricsQuerySchema, toPeriodInput, type MetricsQuery } from './metrics.schema';

export const metricsRoute = new Hono();

function toFacts(items: MetricItemRow[], payments: MetricPaymentRow[], fees: MetricGroupFeeRow[] = []): MetricFacts {
  return applyCardFees(baseFacts(items, payments), fees.map((row) => ({
    entryGroupId: row.entry_group_id,
    cents: toCents(Number(row.fee)),
    estimated: row.estimated,
  })));
}

function baseFacts(items: MetricItemRow[], payments: MetricPaymentRow[]): MetricFacts {
  return {
    items: items.map((row) => ({
      entryGroupId: row.entry_group_id,
      entryType: row.entry_type,
      amountCents: toCents(Number(row.amount)),
      date: row.date,
      paid: row.paid,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categoryGroupId: row.category_group_id,
      categoryGroup: row.category_group,
      expenseType: row.expense_type,
      personal: isPersonalGroup({ name: row.category_group, direction: row.entry_type }),
    })),
    payments: payments.map((row) => ({
      entryGroupId: row.entry_group_id,
      entryType: row.entry_type,
      method: row.payment_method,
      amountCents: toCents(Number(row.amount)),
      date: row.date,
      feeCents: row.card_fee_amount === null ? 0 : toCents(Number(row.card_fee_amount)),
      savedCardId: row.saved_card_id,
      savedCardName: row.saved_card_nickname,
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

function toResponse(dashboard: Dashboard, personal: { hidden: boolean; outflow: number }) {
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
    card_fees: {
      total: money(dashboard.cardFees.total),
      estimated: dashboard.cardFees.estimated,
      turned_on: dashboard.cardFees.turnedOn,
    },
    personal: { hidden: personal.hidden, outflow: money(personal.outflow) },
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
  const fees = await fetchMetricGroupFees({ ...range, today });
  const turnedOn = await fetchFeesTurnedOnDays(range);
  const facts = toFacts(items, payments, fees);
  const hidden = query.personal === 'hide';
  const shown = hidden ? splitPersonal(facts).business : facts;
  return c.json(
    toResponse(buildDashboard(shown, period, today, turnedOn), { hidden, outflow: personalOutflow(facts, period) })
  );
});
