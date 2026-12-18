import { db } from './client';
import { appTimeZone } from '../utils/today';

export type MetricItemRow = {
  entry_group_id: string;
  entry_type: 'inflow' | 'outflow';
  amount: string;
  date: string;
  paid: boolean;
  category_id: string;
  category_name: string;
  category_group_id: string;
  category_group: string;
  expense_type: 'fixed' | 'variable' | 'exceptional' | null;
};

export type MetricPaymentRow = {
  entry_group_id: string;
  entry_type: 'inflow' | 'outflow';
  payment_method: string;
  amount: string;
  date: string;
  card_fee_amount: string | null;
  saved_card_id: string | null;
  saved_card_nickname: string | null;
};

export type MetricGroupFeeRow = {
  entry_group_id: string;
  fee: string;
  estimated: boolean;
};

export type MetricFactsFilter = {
  businessId: string;
  from: string;
  to: string;
  today: string;
};

const METRIC_ITEMS_WHERE = `
  e.business_id = $1
  AND e.deleted_at IS NULL
  AND e.approval_status = 'approved'
  AND (
    e.payment_date BETWEEN $2::date AND $3::date
    OR (e.payment_date IS NULL AND (e.competence_date BETWEEN $2::date AND $3::date OR e.competence_date < $4::date))
  )`;

export async function fetchMetricItems(filter: MetricFactsFilter): Promise<MetricItemRow[]> {
  const result = await db().query<MetricItemRow>(
    `SELECT e.entry_group_id,
            e.entry_type,
            e.amount::text AS amount,
            to_char(COALESCE(e.payment_date, e.competence_date), 'YYYY-MM-DD') AS date,
            e.payment_date IS NOT NULL AS paid,
            e.category_id,
            c.name AS category_name,
            c.group_id AS category_group_id,
            g.name AS category_group,
            e.expense_type
     FROM ledger_entries e
     JOIN financial_categories c ON c.business_id = e.business_id AND c.id = e.category_id
     JOIN category_groups g ON g.business_id = c.business_id AND g.id = c.group_id
     WHERE ${METRIC_ITEMS_WHERE}`,
    [filter.businessId, filter.from, filter.to, filter.today]
  );
  return result.rows;
}

export async function fetchMetricPayments(filter: Omit<MetricFactsFilter, 'today'>): Promise<MetricPaymentRow[]> {
  const result = await db().query<MetricPaymentRow>(
    `SELECT p.entry_group_id,
            g.entry_type,
            p.payment_method,
            p.amount::text AS amount,
            to_char(g.payment_date, 'YYYY-MM-DD') AS date,
            p.card_fee_amount::text AS card_fee_amount,
            p.saved_card_id,
            sc.nickname AS saved_card_nickname
     FROM ledger_entry_payments p
     JOIN (
       SELECT DISTINCT entry_group_id, entry_type, payment_date
       FROM ledger_entries
       WHERE business_id = $1
         AND deleted_at IS NULL
         AND approval_status = 'approved'
         AND payment_date BETWEEN $2::date AND $3::date
     ) g ON g.entry_group_id = p.entry_group_id
     LEFT JOIN saved_cards sc ON sc.business_id = p.business_id AND sc.id = p.saved_card_id
     WHERE p.business_id = $1
       AND p.deleted_at IS NULL`,
    [filter.businessId, filter.from, filter.to]
  );
  return result.rows;
}

export async function fetchMetricGroupFees(filter: MetricFactsFilter): Promise<MetricGroupFeeRow[]> {
  const result = await db().query<MetricGroupFeeRow>(
    `SELECT p.entry_group_id, sum(p.card_fee_amount)::text AS fee, bool_or(p.card_fee_estimated) AS estimated
     FROM ledger_entry_payments p
     WHERE p.business_id = $1
       AND p.deleted_at IS NULL
       AND p.card_fee_amount IS NOT NULL
       AND p.entry_group_id IN (SELECT e.entry_group_id FROM ledger_entries e WHERE ${METRIC_ITEMS_WHERE})
     GROUP BY p.entry_group_id`,
    [filter.businessId, filter.from, filter.to, filter.today]
  );
  return result.rows;
}

export async function fetchFeesTurnedOnDays(filter: Omit<MetricFactsFilter, 'today'>): Promise<string[]> {
  const result = await db().query<{ day: string }>(
    `SELECT DISTINCT to_char((changed_at AT TIME ZONE $4)::date, 'YYYY-MM-DD') AS day
     FROM card_fee_changes
     WHERE business_id = $1
       AND subject = 'settings'
       AND new_values->>'mode' <> 'off'
       AND coalesce(old_values->>'mode', 'off') = 'off'
       AND (changed_at AT TIME ZONE $4)::date BETWEEN $2::date AND $3::date`,
    [filter.businessId, filter.from, filter.to, appTimeZone()]
  );
  return result.rows.map((row) => row.day);
}
