import { db } from './client';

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
};

export type MetricFactsFilter = {
  businessId: string;
  from: string;
  to: string;
  today: string;
};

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
     WHERE e.business_id = $1
       AND e.deleted_at IS NULL
       AND e.approval_status = 'approved'
       AND (
         e.payment_date BETWEEN $2::date AND $3::date
         OR (e.payment_date IS NULL AND (e.competence_date BETWEEN $2::date AND $3::date OR e.competence_date < $4::date))
       )`,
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
            to_char(g.payment_date, 'YYYY-MM-DD') AS date
     FROM ledger_entry_payments p
     JOIN (
       SELECT DISTINCT entry_group_id, entry_type, payment_date
       FROM ledger_entries
       WHERE business_id = $1
         AND deleted_at IS NULL
         AND approval_status = 'approved'
         AND payment_date BETWEEN $2::date AND $3::date
     ) g ON g.entry_group_id = p.entry_group_id
     WHERE p.business_id = $1
       AND p.deleted_at IS NULL`,
    [filter.businessId, filter.from, filter.to]
  );
  return result.rows;
}
