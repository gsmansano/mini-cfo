import { db } from './client';

export type CalendarPeriodTotals = {
  period: string;
  inflow: string;
  outflow: string;
  entry_count: number;
  open_count: number;
};

export type CalendarTotalsFilter = {
  businessId: string;
  from: string;
  to: string;
  by: 'day' | 'month';
};

const PERIOD_FORMAT = { day: 'YYYY-MM-DD', month: 'YYYY-MM' } as const;

export async function fetchCalendarTotals(filter: CalendarTotalsFilter): Promise<CalendarPeriodTotals[]> {
  const result = await db().query<CalendarPeriodTotals>(
    `SELECT to_char(e.competence_date, $4::text) AS period,
            COALESCE(sum(e.amount) FILTER (WHERE e.approval_status = 'approved' AND e.entry_type = 'inflow'), 0)::numeric(15,2)::text AS inflow,
            COALESCE(sum(e.amount) FILTER (WHERE e.approval_status = 'approved' AND e.entry_type = 'outflow'), 0)::numeric(15,2)::text AS outflow,
            count(DISTINCT e.entry_group_id)::int AS entry_count,
            count(DISTINCT e.entry_group_id) FILTER (WHERE e.payment_date IS NULL AND e.approval_status <> 'rejected')::int AS open_count
     FROM ledger_entries e
     WHERE e.business_id = $1
       AND e.deleted_at IS NULL
       AND e.approval_status <> 'rejected'
       AND e.competence_date BETWEEN $2::date AND $3::date
     GROUP BY 1
     ORDER BY 1`,
    [filter.businessId, filter.from, filter.to, PERIOD_FORMAT[filter.by]]
  );
  return result.rows;
}
