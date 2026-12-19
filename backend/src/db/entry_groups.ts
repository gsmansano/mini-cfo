import { randomUUID } from 'crypto';
import { db } from './client';

import type { EntryType } from '../core/finance/metric_engine';
import type { ExpenseType } from '../core/finance/entry_group';

export type { EntryType, ExpenseType };
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type EntryGroupItemView = {
  id: string;
  category_id: string;
  category_name: string | null;
  amount: string;
  expense_type: ExpenseType | null;
};

export type EntryGroupPaymentView = {
  id: string;
  payment_method: string;
  amount: string;
  card_installments: number | null;
  card_fee_table_id: string | null;
  card_fee_table_name: string | null;
  card_fee_rate?: string | null;
  card_fee_amount?: string | null;
  card_fee_estimated?: boolean;
  saved_card_id: string | null;
  saved_card_nickname: string | null;
};

export type EntryGroupSeries = {
  id: string;
  kind: 'recurring' | 'installments';
  index: number;
  count: number | null;
  amount_varies: boolean;
};

export type EntryGroupView = {
  entry_group_id: string;
  business_id: string;
  description: string;
  entry_type: EntryType;
  competence_date: string;
  payment_date: string | null;
  approval_status: ApprovalStatus;
  total: string;
  items: EntryGroupItemView[];
  payments: EntryGroupPaymentView[];
  series: EntryGroupSeries | null;
  created_by_user_id: string;
  created_at: Date;
  updated_at: Date;
};

export type AuditedEntryGroupView = EntryGroupView & {
  created_by_name: string | null;
  updated_by_user_id: string | null;
  updated_by_name: string | null;
  approved_by_user_id: string | null;
  approved_by_name: string | null;
  approved_at: Date | null;
  deleted_at: Date | null;
  deleted_by_user_id: string | null;
  deleted_by_name: string | null;
};

export type PendingEntryGroupView = EntryGroupView & { possible_duplicates: number };

const shownRows = (scope: string) => `
group_rows AS (
  SELECT le.*,
    bool_and(le.deleted_at IS NOT NULL) OVER (PARTITION BY le.entry_group_id) AS group_deleted,
    max(le.deleted_at) OVER (PARTITION BY le.entry_group_id) AS group_deleted_at
  FROM ledger_entries le
  WHERE le.business_id = $1 AND ${scope}
),
shown_rows AS (
  SELECT r.*, fc.name AS category_name
  FROM group_rows r
  LEFT JOIN financial_categories fc ON fc.id = r.category_id
  WHERE r.deleted_at IS NULL OR (r.group_deleted AND r.deleted_at = r.group_deleted_at)
)`;

const groupView = (scope = 'TRUE') => `${shownRows(scope)},
groups AS (
  SELECT
    s.entry_group_id,
    s.business_id,
    (array_agg(s.description ORDER BY s.created_at, s.id))[1] AS description,
    (array_agg(s.entry_type ORDER BY s.created_at, s.id))[1] AS entry_type,
    (array_agg(s.competence_date ORDER BY s.created_at, s.id))[1] AS competence_date,
    (array_agg(s.payment_date ORDER BY s.created_at, s.id))[1] AS payment_date,
    (array_agg(s.approval_status ORDER BY s.created_at, s.id))[1] AS approval_status,
    (array_agg(s.created_by_user_id ORDER BY s.created_at, s.id))[1] AS created_by_user_id,
    (array_agg(s.approved_by_user_id ORDER BY s.created_at, s.id))[1] AS approved_by_user_id,
    (array_agg(s.approved_at ORDER BY s.created_at, s.id))[1] AS approved_at,
    (array_agg(s.updated_by_user_id ORDER BY s.updated_at DESC, s.id))[1] AS updated_by_user_id,
    min(s.created_at) AS created_at,
    max(s.updated_at) AS updated_at,
    bool_and(s.group_deleted) AS is_deleted,
    max(s.deleted_at) AS deleted_at,
    (array_agg(s.deleted_by_user_id ORDER BY s.deleted_at DESC NULLS LAST, s.id))[1] AS deleted_by_user_id,
    sum(s.amount) AS total,
    jsonb_agg(
      jsonb_build_object(
        'id', s.id, 'category_id', s.category_id, 'category_name', s.category_name, 'amount', s.amount::text,
        'expense_type', s.expense_type
      ) ORDER BY s.created_at, s.id
    ) AS items,
    array_agg(s.category_id) AS category_ids,
    string_agg(coalesce(s.category_name, ''), ' ') AS category_names,
    array_agg(s.category_id::text || ':' || s.amount::text ORDER BY s.category_id, s.amount) AS signature
  FROM shown_rows s
  GROUP BY s.business_id, s.entry_group_id
),
group_payments AS (
  SELECT p.entry_group_id,
    jsonb_agg(
      jsonb_build_object(
        'id', p.id, 'payment_method', p.payment_method, 'amount', p.amount::text,
        'card_installments', p.card_installments, 'card_fee_table_id', p.card_fee_table_id,
        'card_fee_table_name', ft.name, 'card_fee_rate', p.card_fee_rate::text,
        'card_fee_amount', p.card_fee_amount::text, 'card_fee_estimated', p.card_fee_estimated,
        'saved_card_id', p.saved_card_id, 'saved_card_nickname', sc.nickname
      ) ORDER BY p.created_at, p.id
    ) AS payments
  FROM ledger_entry_payments p
  JOIN groups g ON g.entry_group_id = p.entry_group_id
  LEFT JOIN card_fee_tables ft ON ft.business_id = p.business_id AND ft.id = p.card_fee_table_id
  LEFT JOIN saved_cards sc ON sc.business_id = p.business_id AND sc.id = p.saved_card_id
  WHERE p.business_id = $1
    AND (p.deleted_at IS NULL OR (g.is_deleted AND p.deleted_at = g.deleted_at))
  GROUP BY p.entry_group_id
),
group_view AS (
  SELECT g.*, coalesce(gp.payments, '[]'::jsonb) AS payments,
    CASE WHEN es.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', es.id, 'kind', es.kind, 'index', eo.occurrence_index, 'amount_varies', es.amount_varies,
      'count', CASE WHEN es.kind = 'installments' THEN es.occurrence_count END
    ) END AS series
  FROM groups g
  LEFT JOIN group_payments gp ON gp.entry_group_id = g.entry_group_id
  LEFT JOIN entry_series_occurrences eo ON eo.business_id = $1 AND eo.entry_group_id = g.entry_group_id
  LEFT JOIN entry_series es ON es.business_id = eo.business_id AND es.id = eo.series_id
)`;

const GROUP_HEADS = `
first_rows AS (
  SELECT DISTINCT ON (s.entry_group_id)
    s.entry_group_id, s.description, s.entry_type, s.competence_date, s.payment_date, s.approval_status,
    s.created_by_user_id, s.created_at, s.group_deleted AS is_deleted
  FROM shown_rows s
  ORDER BY s.entry_group_id, s.created_at, s.id
),
row_lists AS (
  SELECT s.entry_group_id,
    array_agg(s.category_id) AS category_ids,
    string_agg(coalesce(s.category_name, ''), ' ') AS category_names
  FROM shown_rows s
  GROUP BY s.entry_group_id
),
heads AS (
  SELECT f.*, l.category_ids, l.category_names
  FROM first_rows f
  JOIN row_lists l ON l.entry_group_id = f.entry_group_id
)`;

const inGroups = (param: number) => `le.entry_group_id = ANY($${param}::uuid[])`;

const GROUP_COLUMNS = `
  g.entry_group_id, g.business_id, g.description, g.entry_type,
  g.competence_date::text AS competence_date, g.payment_date::text AS payment_date,
  g.approval_status, g.total::text AS total, g.items, g.payments, g.series,
  g.created_by_user_id, g.created_at, g.updated_at`;

const AUDIT_COLUMNS = `
  creator.full_name AS created_by_name,
  g.updated_by_user_id, updater.full_name AS updated_by_name,
  g.approved_by_user_id, approver.full_name AS approved_by_name, g.approved_at,
  g.deleted_at, g.deleted_by_user_id, deleter.full_name AS deleted_by_name`;

const AUDIT_JOINS = `
  LEFT JOIN users creator ON creator.id = g.created_by_user_id
  LEFT JOIN users updater ON updater.id = g.updated_by_user_id
  LEFT JOIN users approver ON approver.id = g.approved_by_user_id
  LEFT JOIN users deleter ON deleter.id = g.deleted_by_user_id`;

const INPUT_SIGNATURE = (categoriesParam: number, amountsParam: number) => `
  (SELECT array_agg(t.c::text || ':' || t.a::numeric(15,2)::text ORDER BY t.c, t.a)
   FROM unnest($${categoriesParam}::uuid[], $${amountsParam}::numeric[]) AS t(c, a))`;

export async function fetchEntryGroup(businessId: string, groupId: string): Promise<EntryGroupView | null> {
  const result = await db().query<EntryGroupView>(
    `WITH ${groupView('le.entry_group_id = $2')}
     SELECT ${GROUP_COLUMNS} FROM group_view g
     WHERE g.entry_group_id = $2`,
    [businessId, groupId]
  );
  return result.rows[0] || null;
}

export async function fetchOwnRecentGroups(
  businessId: string,
  userId: string,
  limit: number
): Promise<EntryGroupView[]> {
  const picked = await db().query<{ id: string }>(
    `WITH ${shownRows('TRUE')}, ${GROUP_HEADS}
     SELECT g.entry_group_id AS id FROM heads g
     WHERE g.created_by_user_id = $2 AND NOT g.is_deleted
     ORDER BY g.created_at DESC, g.entry_group_id DESC
     LIMIT $3`,
    [businessId, userId, limit]
  );
  const ids = picked.rows.map((row) => row.id);
  if (ids.length === 0) return [];
  const result = await db().query<EntryGroupView>(
    `WITH ${groupView(inGroups(2))}
     SELECT ${GROUP_COLUMNS} FROM group_view g
     ORDER BY g.created_at DESC, g.entry_group_id DESC`,
    [businessId, ids]
  );
  return result.rows;
}

export type LedgerListFilter = {
  businessId: string;
  limit: number;
  offset: number;
  from: string | null;
  to: string | null;
  text: string | null;
  categoryId: string | null;
  entryType: EntryType | null;
  status: ApprovalStatus | null;
  payment: 'paid' | 'open' | null;
  order: 'newest' | 'oldest';
  includeDeleted: boolean;
};

export type LedgerPage = {
  items: AuditedEntryGroupView[];
  total: number;
  limit: number;
  offset: number;
};

const LEDGER_LIST_WHERE = `
  ($8::boolean OR NOT g.is_deleted)
  AND ($2::date IS NULL OR g.competence_date >= $2::date)
  AND ($3::date IS NULL OR g.competence_date <= $3::date)
  AND ($4::uuid IS NULL OR $4::uuid = ANY(g.category_ids))
  AND ($5::text IS NULL OR g.entry_type = $5::text)
  AND ($6::text IS NULL OR g.approval_status = $6::text)
  AND ($7::text IS NULL
       OR strpos(app.normalize_description(g.description), app.normalize_description($7::text)) > 0
       OR strpos(app.normalize_description(g.category_names), app.normalize_description($7::text)) > 0)
  AND ($9::text IS NULL
       OR ($9::text = 'paid' AND g.payment_date IS NOT NULL)
       OR ($9::text = 'open' AND g.payment_date IS NULL AND g.approval_status <> 'rejected' AND NOT g.is_deleted))`;

const LEDGER_ORDER = {
  newest: 'g.competence_date DESC, g.created_at DESC, g.entry_group_id DESC',
  oldest: 'g.competence_date ASC, g.created_at ASC, g.entry_group_id ASC',
} as const;

export async function fetchLedgerPage(filter: LedgerListFilter): Promise<LedgerPage> {
  const params = [
    filter.businessId,
    filter.from,
    filter.to,
    filter.categoryId,
    filter.entryType,
    filter.status,
    filter.text,
    filter.includeDeleted,
    filter.payment,
  ];
  const picked = await db().query<{ ids: string[]; total: number }>(
    `WITH ${shownRows('TRUE')}, ${GROUP_HEADS},
     matched AS (SELECT g.* FROM heads g WHERE ${LEDGER_LIST_WHERE})
     SELECT
       ARRAY(SELECT g.entry_group_id FROM matched g ORDER BY ${LEDGER_ORDER[filter.order]} LIMIT $10 OFFSET $11) AS ids,
       (SELECT count(*)::int FROM matched) AS total`,
    [...params, filter.limit, filter.offset]
  );
  const { ids, total } = picked.rows[0] ?? { ids: [], total: 0 };
  if (ids.length === 0) return { items: [], total, limit: filter.limit, offset: filter.offset };
  const items = await db().query<AuditedEntryGroupView>(
    `WITH ${groupView(inGroups(2))}
     SELECT ${GROUP_COLUMNS}, ${AUDIT_COLUMNS}
     FROM group_view g
     ${AUDIT_JOINS}
     ORDER BY ${LEDGER_ORDER[filter.order]}`,
    [filter.businessId, ids]
  );
  return { items: items.rows, total, limit: filter.limit, offset: filter.offset };
}

const PENDING_SCOPE = `le.entry_group_id IN (
       SELECT c.entry_group_id FROM ledger_entries c
       WHERE c.business_id = $1 AND c.deleted_at IS NULL
         AND (c.entry_type, c.competence_date) IN (
           SELECT p.entry_type, p.competence_date FROM ledger_entries p
           WHERE p.business_id = $1 AND p.deleted_at IS NULL AND p.approval_status = 'pending'))`;

export async function fetchPendingGroups(businessId: string): Promise<PendingEntryGroupView[]> {
  const result = await db().query<PendingEntryGroupView>(
    `WITH ${groupView(PENDING_SCOPE)}
     SELECT ${GROUP_COLUMNS},
       (SELECT count(*)::int
        FROM group_view d
        WHERE d.entry_group_id <> g.entry_group_id
          AND NOT d.is_deleted
          AND d.approval_status <> 'rejected'
          AND d.entry_type = g.entry_type
          AND d.competence_date = g.competence_date
          AND d.signature = g.signature
          AND (g.entry_type = 'outflow' OR app.descriptions_match(d.description, g.description))
       ) AS possible_duplicates
     FROM group_view g
     WHERE g.approval_status = 'pending' AND NOT g.is_deleted
     ORDER BY g.competence_date ASC, g.created_at ASC, g.entry_group_id ASC`,
    [businessId]
  );
  return result.rows;
}

export type DuplicateGroupCheck = {
  businessId: string;
  onlyCreatedBy: string | null;
  entryType: EntryType;
  competenceDate: string;
  description: string;
  items: { categoryId: string; amount: string }[];
};

const DUPLICATE_SCOPE = `le.entry_group_id IN (
       SELECT c.entry_group_id FROM ledger_entries c
       WHERE c.business_id = $1 AND c.deleted_at IS NULL AND c.entry_type = $2 AND c.competence_date = $3::date)`;

export async function countDuplicateGroups(check: DuplicateGroupCheck): Promise<number> {
  const result = await db().query<{ count: number }>(
    `WITH ${groupView(DUPLICATE_SCOPE)}
     SELECT count(*)::int AS count
     FROM group_view g
     WHERE NOT g.is_deleted
       AND g.approval_status <> 'rejected'
       AND g.entry_type = $2
       AND g.competence_date = $3::date
       AND g.signature = ${INPUT_SIGNATURE(5, 6)}
       AND ($7::uuid IS NULL OR g.created_by_user_id = $7::uuid)
       AND (g.entry_type = 'outflow' OR app.descriptions_match(g.description, $4))`,
    [
      check.businessId,
      check.entryType,
      check.competenceDate,
      check.description,
      check.items.map((item) => item.categoryId),
      check.items.map((item) => item.amount),
      check.onlyCreatedBy,
    ]
  );
  return result.rows[0]?.count ?? 0;
}

export type ActiveCategory = { id: string; direction: string; expense_type: ExpenseType | null; group_name: string };

export async function fetchActiveCategories(
  businessId: string,
  categoryIds: string[],
  keptIds: string[] = []
): Promise<ActiveCategory[]> {
  const result = await db().query<ActiveCategory>(
    `SELECT c.id, c.direction, c.expense_type, g.name AS group_name
     FROM financial_categories c
     JOIN category_groups g ON g.business_id = c.business_id AND g.id = c.group_id
     WHERE c.business_id = $1 AND c.id = ANY($2::uuid[])
     AND c.approval_status = 'approved'
     AND (c.deleted_at IS NULL OR c.id = ANY($3::uuid[]))`,
    [businessId, categoryIds, keptIds]
  );
  return result.rows;
}

export type GroupFields = {
  description: string;
  entryType: EntryType;
  competenceDate: string;
  paymentDate: string | null;
  itemPaymentMethod: string | null;
};

export type GroupItemInput = { id?: string; categoryId: string; amount: string; expenseType: ExpenseType | null };
export type GroupPaymentInput = {
  paymentMethod: string;
  amount: string;
  cardInstallments?: number | null;
  cardFeeTableId?: string | null;
  cardFeeRate?: number | null;
  cardFeeAmount?: string | null;
  cardFeeEstimated?: boolean;
  savedCardId?: string | null;
};

type RowStatus = {
  approvalStatus: ApprovalStatus;
  approvedByUserId: string | null;
  approvedAt: Date | null;
};

async function insertItemRow(
  businessId: string,
  groupId: string,
  userId: string,
  fields: GroupFields,
  item: GroupItemInput,
  status: RowStatus,
  source = 'manual'
): Promise<void> {
  await db().query(
    `INSERT INTO ledger_entries (
       business_id, entry_group_id, category_id, description, amount, entry_type, payment_method,
       competence_date, payment_date, approval_status, approved_by_user_id, approved_at,
       created_by_user_id, expense_type, source, created_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, clock_timestamp())`,
    [
      businessId,
      groupId,
      item.categoryId,
      fields.description,
      item.amount,
      fields.entryType,
      fields.itemPaymentMethod,
      fields.competenceDate,
      fields.paymentDate,
      status.approvalStatus,
      status.approvedByUserId,
      status.approvedAt,
      userId,
      item.expenseType,
      source,
    ]
  );
}

async function insertPayments(
  businessId: string,
  groupId: string,
  userId: string,
  payments: GroupPaymentInput[]
): Promise<void> {
  for (const payment of payments) {
    await db().query(
      `INSERT INTO ledger_entry_payments (
         business_id, entry_group_id, payment_method, amount, created_by_user_id, created_at,
         card_installments, card_fee_table_id, card_fee_rate, card_fee_amount, card_fee_estimated, saved_card_id
       )
       VALUES ($1, $2, $3, $4, $5, clock_timestamp(), $6, $7, $8, $9, $10, $11)`,
      [
        businessId,
        groupId,
        payment.paymentMethod,
        payment.amount,
        userId,
        payment.cardInstallments ?? null,
        payment.cardFeeTableId ?? null,
        payment.cardFeeRate ?? null,
        payment.cardFeeAmount ?? null,
        payment.cardFeeEstimated ?? false,
        payment.savedCardId ?? null,
      ]
    );
  }
}

export type NewEntryGroup = {
  businessId: string;
  userId: string;
  approvalStatus: 'pending' | 'approved';
  fields: GroupFields;
  items: GroupItemInput[];
  payments: GroupPaymentInput[];
  source?: string;
};

export async function insertEntryGroup(group: NewEntryGroup): Promise<EntryGroupView> {
  const groupId = randomUUID();
  const status: RowStatus = { approvalStatus: group.approvalStatus, approvedByUserId: null, approvedAt: null };
  for (const item of group.items) {
    await insertItemRow(group.businessId, groupId, group.userId, group.fields, item, status, group.source);
  }
  await insertPayments(group.businessId, groupId, group.userId, group.payments);
  const created = await fetchEntryGroup(group.businessId, groupId);
  if (!created) {
    throw new Error('Entry group not readable after insert');
  }
  return created;
}

export type LockedItemRow = {
  id: string;
  category_id: string;
  amount: string;
  created_by_user_id: string;
  approval_status: ApprovalStatus;
  approved_by_user_id: string | null;
  approved_at: Date | null;
};

export type LockedPayment = {
  payment_method: string;
  amount: string;
  card_installments: number | null;
  card_fee_table_id: string | null;
  card_fee_rate: number | null;
  card_fee_amount: number | null;
  card_fee_estimated: boolean;
  saved_card_id: string | null;
};

export type LockedGroup = {
  rows: LockedItemRow[];
  payments: LockedPayment[];
  versionMatches: boolean;
  approvalStatus: ApprovalStatus;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export async function lockEntryGroup(
  businessId: string,
  groupId: string,
  version: string
): Promise<LockedGroup | null> {
  await db().query(
    `SELECT id FROM ledger_entries
     WHERE business_id = $1 AND entry_group_id = $2 AND deleted_at IS NULL
     FOR UPDATE`,
    [businessId, groupId]
  );
  const rows = await db().query<LockedItemRow>(
    `SELECT id, category_id, amount::text AS amount, created_by_user_id, approval_status,
       approved_by_user_id, approved_at
     FROM ledger_entries
     WHERE business_id = $1 AND entry_group_id = $2 AND deleted_at IS NULL
     ORDER BY created_at, id`,
    [businessId, groupId]
  );
  if (rows.rows.length === 0) {
    return null;
  }
  const state = await db().query<{ version_matches: boolean; updated_at: Date; created_at: Date }>(
    `SELECT date_trunc('milliseconds', max(updated_at)) = $3::timestamptz AS version_matches,
       max(updated_at) AS updated_at, min(created_at) AS created_at
     FROM ledger_entries
     WHERE business_id = $1 AND entry_group_id = $2 AND deleted_at IS NULL`,
    [businessId, groupId, version]
  );
  const payments = await db().query<LockedPayment>(
    `SELECT payment_method, amount::text AS amount, card_installments, card_fee_table_id,
       card_fee_rate::float8 AS card_fee_rate, card_fee_amount::float8 AS card_fee_amount,
       card_fee_estimated, saved_card_id
     FROM ledger_entry_payments
     WHERE business_id = $1 AND entry_group_id = $2 AND deleted_at IS NULL
     ORDER BY created_at, id`,
    [businessId, groupId]
  );
  const head = rows.rows[0];
  return {
    rows: rows.rows,
    payments: payments.rows,
    versionMatches: state.rows[0].version_matches,
    approvalStatus: head.approval_status,
    createdByUserId: head.created_by_user_id,
    createdAt: state.rows[0].created_at,
    updatedAt: state.rows[0].updated_at,
  };
}

export type GroupTarget = { businessId: string; groupId: string; userId: string };

export async function reviewEntryGroup(target: GroupTarget, status: 'approved' | 'rejected'): Promise<void> {
  await db().query(
    `UPDATE ledger_entries
     SET approval_status = $1, approved_by_user_id = $2, approved_at = NOW(),
         updated_by_user_id = $2, updated_at = NOW()
     WHERE business_id = $3 AND entry_group_id = $4
       AND deleted_at IS NULL AND approval_status = 'pending'`,
    [status, target.userId, target.businessId, target.groupId]
  );
}

async function softDeletePayments(target: GroupTarget): Promise<void> {
  await db().query(
    `UPDATE ledger_entry_payments
     SET deleted_at = NOW(), deleted_by_user_id = $1
     WHERE business_id = $2 AND entry_group_id = $3 AND deleted_at IS NULL`,
    [target.userId, target.businessId, target.groupId]
  );
}

export type GroupReplacement = {
  fields: GroupFields;
  items: GroupItemInput[];
  payments: GroupPaymentInput[] | null;
};

export async function replaceEntryGroup(
  target: GroupTarget,
  locked: LockedGroup,
  replacement: GroupReplacement
): Promise<void> {
  const keptIds = new Set(replacement.items.flatMap((item) => (item.id ? [item.id] : [])));
  const removedIds = locked.rows.filter((row) => !keptIds.has(row.id)).map((row) => row.id);
  const { fields } = replacement;

  if (removedIds.length > 0) {
    await db().query(
      `UPDATE ledger_entries
       SET deleted_at = NOW(), deleted_by_user_id = $1, updated_by_user_id = $1, updated_at = NOW()
       WHERE business_id = $2 AND entry_group_id = $3 AND id = ANY($4::uuid[])`,
      [target.userId, target.businessId, target.groupId, removedIds]
    );
  }

  for (const item of replacement.items) {
    if (!item.id) {
      continue;
    }
    await db().query(
      `UPDATE ledger_entries
       SET category_id = $1, amount = $2, description = $3, entry_type = $4, payment_method = $5,
           competence_date = $6, payment_date = $7, updated_by_user_id = $8, updated_at = NOW(),
           expense_type = $12
       WHERE business_id = $9 AND entry_group_id = $10 AND id = $11`,
      [
        item.categoryId,
        item.amount,
        fields.description,
        fields.entryType,
        fields.itemPaymentMethod,
        fields.competenceDate,
        fields.paymentDate,
        target.userId,
        target.businessId,
        target.groupId,
        item.id,
        item.expenseType,
      ]
    );
  }

  const head = locked.rows[0];
  const status: RowStatus = {
    approvalStatus: head.approval_status,
    approvedByUserId: head.approved_by_user_id,
    approvedAt: head.approved_at,
  };
  for (const item of replacement.items) {
    if (!item.id) {
      await insertItemRow(target.businessId, target.groupId, target.userId, fields, item, status);
    }
  }

  if (replacement.payments) {
    await softDeletePayments(target);
    await insertPayments(target.businessId, target.groupId, target.userId, replacement.payments);
  }
}

export async function setEntryGroupPaymentDate(target: GroupTarget, paymentDate: string | null): Promise<void> {
  await db().query(
    `UPDATE ledger_entries
     SET payment_date = $1, updated_by_user_id = $2, updated_at = NOW()
     WHERE business_id = $3 AND entry_group_id = $4 AND deleted_at IS NULL`,
    [paymentDate, target.userId, target.businessId, target.groupId]
  );
}

export async function softDeleteEntryGroup(target: GroupTarget): Promise<void> {
  await softDeletePayments(target);
  await db().query(
    `UPDATE ledger_entries
     SET deleted_at = NOW(), deleted_by_user_id = $1, updated_by_user_id = $1, updated_at = NOW()
     WHERE business_id = $2 AND entry_group_id = $3 AND deleted_at IS NULL`,
    [target.userId, target.businessId, target.groupId]
  );
}
