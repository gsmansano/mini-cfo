import { db } from './client';
import {
  insertEntryGroup,
  lockEntryGroup,
  replaceEntryGroup,
  softDeleteEntryGroup,
  type EntryGroupView,
  type EntryType,
  type ExpenseType,
} from './entry_groups';
import { occurrencesBetween, recurringHorizon, type Frequency, type RecurrenceRule } from '../core/finance/schedule';
import type { FeeConfig } from '../core/finance/card_fees';
import { fetchFeeConfig, priceGeneratedPayments, type PlannedPayment } from './card_fees';

export type SeriesKind = 'recurring' | 'installments';

export type SeriesTemplate = {
  description: string;
  entry_type: EntryType;
  items: { category_id: string; amount: string; expense_type: ExpenseType | null }[];
  payments: SeriesTemplatePayment[];
};

export type SeriesTemplatePayment = {
  payment_method: string;
  amount: string;
  card_installments?: number | null;
  card_fee_table_id?: string | null;
  saved_card_id?: string | null;
};

export function plannedPayment(payment: SeriesTemplatePayment, amount = payment.amount): PlannedPayment {
  return {
    paymentMethod: payment.payment_method,
    amount,
    cardInstallments: payment.card_installments ?? null,
    cardFeeTableId: payment.card_fee_table_id ?? null,
    savedCardId: payment.saved_card_id ?? null,
  };
}

export type SeriesRow = {
  id: string;
  kind: SeriesKind;
  template: SeriesTemplate;
  frequency: Frequency | null;
  interval_count: number | null;
  start_date: string;
  end_date: string | null;
  occurrence_count: number | null;
  generated_through: string | null;
  ended_on: string | null;
  amount_varies: boolean;
  created_by_user_id: string;
  updated_at: Date;
};

export type SeriesSummary = SeriesRow & {
  created_at: Date;
  paid_count: number;
  open_count: number;
  next_open_date: string | null;
  open_total: string;
};

export type OccurrencePlan = {
  index: number;
  date: string;
  items: { categoryId: string; amount: string; expenseType: ExpenseType | null }[];
  payments: PlannedPayment[];
};

const SERIES_COLUMNS = `
  s.id, s.kind, s.template, s.frequency, s.interval_count, s.start_date::text AS start_date,
  s.end_date::text AS end_date, s.occurrence_count, s.generated_through::text AS generated_through,
  s.ended_on::text AS ended_on, s.amount_varies, s.created_by_user_id, s.updated_at`;

export function ruleOf(series: Pick<SeriesRow, 'frequency' | 'interval_count' | 'start_date' | 'end_date' | 'occurrence_count'>): RecurrenceRule {
  return {
    frequency: series.frequency ?? 'month',
    interval: series.interval_count ?? 1,
    startDate: series.start_date,
    endDate: series.end_date,
    count: series.occurrence_count,
  };
}

export function templateOccurrence(template: SeriesTemplate, index: number, date: string): OccurrencePlan {
  return {
    index,
    date,
    items: template.items.map((item) => ({
      categoryId: item.category_id,
      amount: item.amount,
      expenseType: item.expense_type,
    })),
    payments: template.payments.map((payment) => plannedPayment(payment)),
  };
}

export type NewSeries = {
  id: string;
  businessId: string;
  userId: string;
  kind: SeriesKind;
  template: SeriesTemplate;
  startDate: string;
  rule: RecurrenceRule | null;
  occurrenceCount: number | null;
  amountVaries: boolean;
};

export async function insertSeries(series: NewSeries): Promise<void> {
  await db().query(
    `INSERT INTO entry_series (
       id, business_id, kind, template, frequency, interval_count, start_date, end_date, occurrence_count,
       created_by_user_id, amount_varies
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      series.id,
      series.businessId,
      series.kind,
      JSON.stringify(series.template),
      series.rule?.frequency ?? null,
      series.rule?.interval ?? null,
      series.startDate,
      series.rule?.endDate ?? null,
      series.rule ? series.rule.count : series.occurrenceCount,
      series.userId,
      series.amountVaries,
    ]
  );
}

export type GenerationContext = {
  businessId: string;
  userId: string;
  seriesId: string;
  approvalStatus: 'pending' | 'approved';
  description: string;
  entryType: EntryType;
  firstPaymentDate: string | null;
  fees: FeeConfig | null;
};

export async function generateOccurrences(context: GenerationContext, plans: OccurrencePlan[]): Promise<EntryGroupView[]> {
  const created: EntryGroupView[] = [];
  for (const plan of plans) {
    const group = await insertEntryGroup({
      businessId: context.businessId,
      userId: context.userId,
      approvalStatus: context.approvalStatus,
      fields: {
        description: context.description,
        entryType: context.entryType,
        competenceDate: plan.date,
        paymentDate: plan.index === 0 ? context.firstPaymentDate : null,
        itemPaymentMethod: plan.payments.length === 1 ? plan.payments[0].paymentMethod : null,
      },
      items: plan.items,
      payments: priceGeneratedPayments(context.entryType, plan.payments, context.fees),
    });
    await db().query(
      `INSERT INTO entry_series_occurrences (business_id, series_id, occurrence_index, entry_group_id)
       VALUES ($1, $2, $3, $4)`,
      [context.businessId, context.seriesId, plan.index, group.entry_group_id]
    );
    created.push(group);
  }
  return created;
}

export async function setGeneratedThrough(businessId: string, seriesId: string, through: string): Promise<void> {
  await db().query(
    `UPDATE entry_series SET generated_through = $3
     WHERE business_id = $1 AND id = $2`,
    [businessId, seriesId, through]
  );
}

export async function lockSeriesToTopUp(businessId: string, horizon: string): Promise<SeriesRow[]> {
  const result = await db().query<SeriesRow>(
    `SELECT ${SERIES_COLUMNS}
     FROM entry_series s
     WHERE s.business_id = $1
       AND s.kind = 'recurring'
       AND s.deleted_at IS NULL
       AND s.ended_on IS NULL
       AND s.end_date IS NULL
       AND s.occurrence_count IS NULL
       AND (s.generated_through IS NULL OR s.generated_through < $2::date)
     ORDER BY s.created_at, s.id
     FOR UPDATE SKIP LOCKED`,
    [businessId, horizon]
  );
  return result.rows;
}

export async function nextOccurrenceIndex(businessId: string, seriesId: string): Promise<number> {
  const result = await db().query<{ next: number }>(
    `SELECT coalesce(max(occurrence_index) + 1, 0)::int AS next
     FROM entry_series_occurrences
     WHERE business_id = $1 AND series_id = $2`,
    [businessId, seriesId]
  );
  return result.rows[0].next;
}

const GROUP_STATE_CTE = `
group_state AS MATERIALIZED (
  SELECT le.entry_group_id,
    min(le.competence_date) AS competence_date,
    bool_and(le.payment_date IS NOT NULL) AS paid,
    bool_or(le.approval_status = 'rejected') AS rejected,
    sum(le.amount) AS total
  FROM ledger_entries le
  WHERE le.business_id = $1 AND le.deleted_at IS NULL
    AND le.entry_group_id IN (SELECT so.entry_group_id FROM entry_series_occurrences so WHERE so.business_id = $1)
  GROUP BY le.entry_group_id
)`;

export async function fetchSeriesList(businessId: string): Promise<SeriesSummary[]> {
  const result = await db().query<SeriesSummary>(
    `WITH ${GROUP_STATE_CTE}
     SELECT ${SERIES_COLUMNS}, s.created_at,
       count(gs.entry_group_id) FILTER (WHERE gs.paid AND NOT gs.rejected)::int AS paid_count,
       count(gs.entry_group_id) FILTER (WHERE NOT gs.paid AND NOT gs.rejected)::int AS open_count,
       (min(gs.competence_date) FILTER (WHERE NOT gs.paid AND NOT gs.rejected))::text AS next_open_date,
       coalesce(sum(gs.total) FILTER (WHERE NOT gs.paid AND NOT gs.rejected), 0)::text AS open_total
     FROM entry_series s
     LEFT JOIN entry_series_occurrences o ON o.business_id = s.business_id AND o.series_id = s.id
     LEFT JOIN group_state gs ON gs.entry_group_id = o.entry_group_id
     WHERE s.business_id = $1 AND s.deleted_at IS NULL
     GROUP BY s.id
     ORDER BY (s.ended_on IS NOT NULL), next_open_date NULLS LAST, s.created_at DESC, s.id`,
    [businessId]
  );
  return result.rows;
}

export async function fetchSeriesSummary(businessId: string, seriesId: string): Promise<SeriesSummary | null> {
  const list = await fetchSeriesList(businessId);
  return list.find((series) => series.id === seriesId) ?? null;
}

export type LockedSeries = SeriesRow & { version_matches: boolean };

export async function lockSeries(businessId: string, seriesId: string, version: string): Promise<LockedSeries | null> {
  const result = await db().query<LockedSeries>(
    `SELECT ${SERIES_COLUMNS},
       date_trunc('milliseconds', s.updated_at) = $3::timestamptz AS version_matches
     FROM entry_series s
     WHERE s.business_id = $1 AND s.id = $2 AND s.deleted_at IS NULL
     FOR UPDATE`,
    [businessId, seriesId, version]
  );
  return result.rows[0] ?? null;
}

export async function updateSeriesTemplate(
  businessId: string,
  seriesId: string,
  userId: string,
  template: SeriesTemplate,
  amountVaries: boolean
): Promise<void> {
  await db().query(
    `UPDATE entry_series
     SET template = $3, amount_varies = $5, updated_by_user_id = $4, updated_at = NOW()
     WHERE business_id = $1 AND id = $2`,
    [businessId, seriesId, JSON.stringify(template), userId, amountVaries]
  );
}

export async function markSeriesEnded(businessId: string, seriesId: string, userId: string, endedOn: string): Promise<void> {
  await db().query(
    `UPDATE entry_series
     SET ended_on = $3, updated_by_user_id = $4, updated_at = NOW()
     WHERE business_id = $1 AND id = $2`,
    [businessId, seriesId, endedOn, userId]
  );
}

type OpenOccurrence = { entry_group_id: string; competence_date: string };

async function openOccurrences(
  businessId: string,
  seriesId: string,
  after: { date: string; inclusive: boolean },
  onlyUnedited: boolean
): Promise<OpenOccurrence[]> {
  const result = await db().query<OpenOccurrence>(
    `WITH ${GROUP_STATE_CTE}
     SELECT o.entry_group_id, gs.competence_date::text AS competence_date
     FROM entry_series_occurrences o
     JOIN group_state gs ON gs.entry_group_id = o.entry_group_id
     WHERE o.business_id = $1 AND o.series_id = $2
       AND NOT gs.paid AND NOT gs.rejected
       AND (gs.competence_date > $3::date OR ($4::boolean AND gs.competence_date = $3::date))
       AND (NOT $5::boolean OR NOT o.edited)
     ORDER BY o.occurrence_index`,
    [businessId, seriesId, after.date, after.inclusive, onlyUnedited]
  );
  return result.rows;
}

export type OccurrenceFeeChange = { count: number; oldCents: number; newCents: number };

export async function previewOpenOccurrenceFees(
  businessId: string,
  seriesId: string,
  template: SeriesTemplate,
  fromDate: string
): Promise<OccurrenceFeeChange> {
  const targets = await openOccurrences(businessId, seriesId, { date: fromDate, inclusive: true }, true);
  if (targets.length === 0 || template.entry_type !== 'inflow') {
    return { count: 0, oldCents: 0, newCents: 0 };
  }
  const stored = await db().query<{ entry_group_id: string; fee_cents: string }>(
    `SELECT entry_group_id, coalesce(sum(round(card_fee_amount * 100)), 0)::text AS fee_cents
     FROM ledger_entry_payments
     WHERE business_id = $1 AND entry_group_id = ANY($2::uuid[]) AND deleted_at IS NULL
     GROUP BY entry_group_id`,
    [businessId, targets.map((target) => target.entry_group_id)]
  );
  const oldByGroup = new Map(stored.rows.map((row) => [row.entry_group_id, Number(row.fee_cents)]));
  const fees = await fetchFeeConfig(businessId);
  const change: OccurrenceFeeChange = { count: 0, oldCents: 0, newCents: 0 };
  for (const target of targets) {
    const plan = templateOccurrence(template, 1, target.competence_date);
    const newCents = priceGeneratedPayments(template.entry_type, plan.payments, fees).reduce(
      (total, payment) => total + (payment.cardFeeAmount === null ? 0 : Math.round(Number(payment.cardFeeAmount) * 100)),
      0
    );
    const oldCents = oldByGroup.get(target.entry_group_id) ?? 0;
    if (newCents !== oldCents) {
      change.count += 1;
      change.oldCents += oldCents;
      change.newCents += newCents;
    }
  }
  return change;
}

export async function rewriteOpenOccurrences(
  businessId: string,
  seriesId: string,
  userId: string,
  template: SeriesTemplate,
  fromDate: string
): Promise<void> {
  const targets = await openOccurrences(businessId, seriesId, { date: fromDate, inclusive: true }, true);
  const fees = targets.length > 0 ? await fetchFeeConfig(businessId) : null;
  for (const target of targets) {
    const locked = await lockEntryGroup(businessId, target.entry_group_id, new Date(0).toISOString());
    if (!locked) continue;
    const plan = templateOccurrence(template, 1, target.competence_date);
    await replaceEntryGroup(
      { businessId, groupId: target.entry_group_id, userId },
      locked,
      {
        fields: {
          description: template.description,
          entryType: template.entry_type,
          competenceDate: target.competence_date,
          paymentDate: null,
          itemPaymentMethod: plan.payments.length === 1 ? plan.payments[0].paymentMethod : null,
        },
        items: plan.items.map((item, index) => ({ ...item, id: locked.rows[index]?.id })),
        payments: priceGeneratedPayments(template.entry_type, plan.payments, fees),
      }
    );
  }
}

export async function removeOpenOccurrencesAfter(
  businessId: string,
  seriesId: string,
  userId: string,
  endDate: string
): Promise<number> {
  const targets = await openOccurrences(businessId, seriesId, { date: endDate, inclusive: false }, false);
  for (const target of targets) {
    await softDeleteEntryGroup({ businessId, groupId: target.entry_group_id, userId });
  }
  return targets.length;
}

export type GuessedSeries = { id: string; template: SeriesTemplate };

export async function lockSeriesGuess(businessId: string, groupId: string): Promise<GuessedSeries | null> {
  const result = await db().query<GuessedSeries>(
    `SELECT s.id, s.template
     FROM entry_series s
     JOIN entry_series_occurrences o ON o.business_id = s.business_id AND o.series_id = s.id
     WHERE o.business_id = $1 AND o.entry_group_id = $2
       AND s.kind = 'recurring' AND s.amount_varies AND s.ended_on IS NULL AND s.deleted_at IS NULL
       AND NOT EXISTS (
         SELECT 1
         FROM entry_series_occurrences later
         JOIN ledger_entries le ON le.business_id = later.business_id AND le.entry_group_id = later.entry_group_id
         WHERE later.business_id = $1 AND later.series_id = s.id AND later.occurrence_index > o.occurrence_index
           AND le.deleted_at IS NULL AND le.payment_date IS NOT NULL AND le.approval_status <> 'rejected'
       )
     FOR UPDATE OF s`,
    [businessId, groupId]
  );
  return result.rows[0] ?? null;
}

export async function markOccurrenceEdited(businessId: string, groupId: string): Promise<void> {
  await db().query(
    `UPDATE entry_series_occurrences SET edited = true
     WHERE business_id = $1 AND entry_group_id = $2 AND NOT edited`,
    [businessId, groupId]
  );
}

export type PendingPlan = { groupIds: string[]; versionMatches: boolean; updatedAt: Date };

export async function lockPendingPlan(businessId: string, groupId: string, version: string): Promise<PendingPlan | null> {
  const plan = await db().query<{ entry_group_id: string }>(
    `SELECT DISTINCT le.entry_group_id
     FROM entry_series_occurrences target
     JOIN entry_series s ON s.business_id = target.business_id AND s.id = target.series_id AND s.kind = 'installments'
     JOIN entry_series_occurrences o ON o.business_id = s.business_id AND o.series_id = s.id
     JOIN ledger_entries le ON le.business_id = o.business_id AND le.entry_group_id = o.entry_group_id
     WHERE target.business_id = $1 AND target.entry_group_id = $2
       AND le.deleted_at IS NULL AND le.approval_status = 'pending'`,
    [businessId, groupId]
  );
  const groupIds = plan.rows.map((row) => row.entry_group_id);
  if (groupIds.length < 2 || !groupIds.includes(groupId)) {
    return null;
  }
  await db().query(
    `SELECT id FROM ledger_entries
     WHERE business_id = $1 AND entry_group_id = ANY($2::uuid[]) AND deleted_at IS NULL
     FOR UPDATE`,
    [businessId, groupIds]
  );
  const state = await db().query<{ version_matches: boolean; updated_at: Date }>(
    `SELECT date_trunc('milliseconds', max(updated_at)) = $3::timestamptz AS version_matches,
       max(updated_at) AS updated_at
     FROM ledger_entries
     WHERE business_id = $1 AND entry_group_id = ANY($2::uuid[]) AND deleted_at IS NULL`,
    [businessId, groupIds, version]
  );
  return { groupIds, versionMatches: state.rows[0].version_matches, updatedAt: state.rows[0].updated_at };
}

export async function topUpRecurringSeries(businessId: string, userId: string, today: string): Promise<number> {
  const horizon = recurringHorizon(today);
  const due = await lockSeriesToTopUp(businessId, horizon);
  const fees = due.length > 0 ? await fetchFeeConfig(businessId) : null;
  let generated = 0;
  for (const series of due) {
    const from = await nextOccurrenceIndex(businessId, series.id);
    const plans = occurrencesBetween(ruleOf(series), from, horizon).map((occurrence) =>
      templateOccurrence(series.template, occurrence.index, occurrence.date)
    );
    await generateOccurrences(
      {
        businessId,
        userId,
        seriesId: series.id,
        approvalStatus: 'approved',
        description: series.template.description,
        entryType: series.template.entry_type,
        firstPaymentDate: null,
        fees,
      },
      plans
    );
    await setGeneratedThrough(businessId, series.id, horizon);
    generated += plans.length;
  }
  return generated;
}
