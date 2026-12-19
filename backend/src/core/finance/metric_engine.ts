import type { ExpenseType } from './entry_group';
import { eachDay, monthKey, weekday, weekStart, yearKey, type Period } from './periods';

export type EntryType = 'inflow' | 'outflow';

export type ItemFact = {
  entryGroupId: string;
  entryType: EntryType;
  amountCents: number;
  date: string;
  paid: boolean;
  categoryId: string;
  categoryName: string;
  categoryGroupId: string;
  categoryGroup: string;
  expenseType: ExpenseType | null;
  personal?: boolean;
  cardFee?: boolean;
  cardFeeEstimated?: boolean;
};

export type PaymentFact = {
  entryGroupId: string;
  entryType: EntryType;
  method: string;
  amountCents: number;
  date: string;
  feeCents?: number;
  savedCardId?: string | null;
  savedCardName?: string | null;
};

export type MetricFacts = { items: ItemFact[]; payments: PaymentFact[] };

export type Measure = 'total' | 'average_per_day' | 'average_per_active_day' | 'count';
export type Flow = 'inflow' | 'outflow' | 'net';
export type GroupBy =
  | 'day'
  | 'week'
  | 'month'
  | 'year'
  | 'weekday'
  | 'category'
  | 'category_group'
  | 'expense_type'
  | 'payment_method';

export type MetricFilter = {
  payment?: 'paid' | 'open';
  expenseTypes?: ExpenseType[];
  categoryIds?: string[];
};

export type MetricSetting = {
  measure: Measure;
  flow: Flow;
  groupBy?: GroupBy;
  filter?: MetricFilter;
};

export type MetricBucket = { key: string; label: string; value: number };

type Fact = {
  entryGroupId: string;
  entryType: EntryType;
  amountCents: number;
  date: string;
  key: (groupBy: GroupBy) => { key: string; label: string };
};

const TIME_KEYS: Partial<Record<GroupBy, (day: string) => string>> = {
  day: (day) => day,
  week: weekStart,
  month: monthKey,
  year: yearKey,
  weekday: (day) => String(weekday(day)),
};

const TOTAL_KEY = '';

function timeKey(groupBy: GroupBy | undefined, day: string): string | null {
  if (!groupBy) return TOTAL_KEY;
  const keyOf = TIME_KEYS[groupBy];
  return keyOf ? keyOf(day) : null;
}

function itemFact(item: ItemFact): Fact {
  return {
    ...item,
    key: (groupBy) => {
      switch (groupBy) {
        case 'category':
          return { key: item.categoryId, label: item.categoryName };
        case 'category_group':
          return { key: item.categoryGroupId, label: item.categoryGroup };
        case 'expense_type':
          return { key: item.expenseType ?? '', label: item.expenseType ?? '' };
        default: {
          const key = TIME_KEYS[groupBy]!(item.date);
          return { key, label: key };
        }
      }
    },
  };
}

function paymentFact(payment: PaymentFact): Fact {
  return {
    ...payment,
    key: (groupBy) => {
      if (groupBy === 'payment_method') {
        return payment.savedCardId
          ? { key: `card:${payment.savedCardId}`, label: payment.savedCardName ?? payment.method }
          : { key: payment.method, label: payment.method };
      }
      const key = TIME_KEYS[groupBy]!(payment.date);
      return { key, label: key };
    },
  };
}

function selectFacts(setting: MetricSetting, facts: MetricFacts, period: Period): Fact[] {
  const filter = setting.filter ?? {};
  const inRange = (fact: { date: string; entryType: EntryType }) =>
    fact.date >= period.from &&
    fact.date <= period.to &&
    (setting.flow === 'net' || fact.entryType === setting.flow);

  if (setting.groupBy === 'payment_method') {
    if (filter.payment === 'open' || filter.expenseTypes || filter.categoryIds) {
      throw new Error('payment_method grouping supports paid entries without item filters');
    }
    return facts.payments.filter(inRange).map(paymentFact);
  }

  const wantPaid = (filter.payment ?? 'paid') === 'paid';
  return facts.items
    .filter(
      (item) =>
        inRange(item) &&
        item.paid === wantPaid &&
        (!filter.expenseTypes || (item.expenseType !== null && filter.expenseTypes.includes(item.expenseType))) &&
        (!filter.categoryIds || filter.categoryIds.includes(item.categoryId))
    )
    .map(itemFact);
}

function signed(fact: Fact, flow: Flow): number {
  return flow === 'net' && fact.entryType === 'outflow' ? -fact.amountCents : fact.amountCents;
}

function divide(cents: number, days: number): number {
  return days > 0 ? Math.round(cents / days) : 0;
}

type Accumulator = { label: string; cents: number; groups: Set<string>; days: Set<string> };

function measureValue(setting: MetricSetting, bucketKey: string, acc: Accumulator, period: Period): number {
  switch (setting.measure) {
    case 'total':
      return acc.cents;
    case 'count':
      return acc.groups.size;
    case 'average_per_active_day':
      return divide(acc.cents, acc.days.size);
    case 'average_per_day': {
      if (!period.elapsedTo) return 0;
      const days = eachDay(period.from, period.elapsedTo);
      const inBucket = days.filter((day) => {
        const key = timeKey(setting.groupBy, day);
        return key === null || key === bucketKey;
      });
      return divide(acc.cents, inBucket.length);
    }
  }
}

function compareBuckets(groupBy: GroupBy) {
  if (TIME_KEYS[groupBy]) {
    return (a: MetricBucket, b: MetricBucket) => a.key.localeCompare(b.key);
  }
  return (a: MetricBucket, b: MetricBucket) => b.value - a.value || a.label.localeCompare(b.label);
}

export function evaluateMetric(setting: MetricSetting & { groupBy?: undefined }, facts: MetricFacts, period: Period): number;
export function evaluateMetric(setting: MetricSetting & { groupBy: GroupBy }, facts: MetricFacts, period: Period): MetricBucket[];
export function evaluateMetric(setting: MetricSetting, facts: MetricFacts, period: Period): number | MetricBucket[] {
  const buckets = new Map<string, Accumulator>();
  for (const fact of selectFacts(setting, facts, period)) {
    const { key, label } = setting.groupBy ? fact.key(setting.groupBy) : { key: TOTAL_KEY, label: TOTAL_KEY };
    const acc = buckets.get(key) ?? { label, cents: 0, groups: new Set(), days: new Set() };
    acc.cents += signed(fact, setting.flow);
    acc.groups.add(fact.entryGroupId);
    acc.days.add(fact.date);
    buckets.set(key, acc);
  }

  if (!setting.groupBy) {
    const acc = buckets.get(TOTAL_KEY) ?? { label: TOTAL_KEY, cents: 0, groups: new Set(), days: new Set() };
    return measureValue(setting, TOTAL_KEY, acc, period);
  }

  return [...buckets.entries()]
    .map(([key, acc]) => ({ key, label: acc.label, value: measureValue(setting, key, acc, period) }))
    .sort(compareBuckets(setting.groupBy));
}
