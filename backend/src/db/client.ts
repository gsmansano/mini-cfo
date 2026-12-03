import { Pool, PoolClient } from 'pg';
import { AsyncLocalStorage } from 'async_hooks';
import fs from 'fs';

const isDocker = fs.existsSync('/.dockerenv');
const defaultHost = isDocker ? 'db' : '127.0.0.1';
const defaultPort = 5432;

export const pool = new Pool({
  user: process.env.DB_APP_USER || 'app_user',
  password: process.env.DB_APP_PASSWORD || 'app_local',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || defaultHost,
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : defaultPort,
});

export type Identity = {
  userId: string;
  businessId: string;
};

const requestClient = new AsyncLocalStorage<PoolClient>();

export function db(): Pick<Pool, 'query'> {
  return requestClient.getStore() ?? pool;
}

export async function withIdentity<T>(identity: Identity, fn: () => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.business_id', $2, true)`,
      [identity.userId, identity.businessId]
    );
    const result = await requestClient.run(client, fn);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export type LedgerEntry = {
  id: string;
  business_id: string;
  category_id: string;
  description: string;
  amount: number;
  entry_type: 'inflow' | 'outflow';
  payment_method: string;
  competence_date: Date;
  payment_date: Date | null;
  source: string;
  external_id: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_by_user_id: string | null;
  approved_at: Date | null;
  created_at: Date;
  created_by_user_id: string;
  updated_at: Date;
  updated_by_user_id: string | null;
  deleted_at: Date | null;
  deleted_by_user_id: string | null;
};

export type CalendarException = {
  id: string;
  business_id: string;
  context_date: Date;
  status: string;
  notes: string | null;
  created_at: Date;
  created_by_user_id: string;
  updated_at: Date;
  updated_by_user_id: string | null;
};

export async function fetchLedgerEntries(businessId: string, startDate: string, endDate: string): Promise<LedgerEntry[]> {
  const result = await db().query<LedgerEntry>(
    `SELECT * FROM ledger_entries 
     WHERE business_id = $1
     AND competence_date >= $2 AND competence_date <= $3
     AND deleted_at IS NULL
     AND approval_status = 'approved'
     ORDER BY competence_date ASC`,
    [businessId, startDate, endDate]
  );
  return result.rows;
}

export type FinancialCategory = {
  id: string;
  business_id: string;
  name: string;
  direction: string;
  macro_group: string;
  created_at: Date;
  created_by_user_id: string;
  updated_at: Date;
  updated_by_user_id: string | null;
};

export async function fetchCategories(businessId: string): Promise<FinancialCategory[]> {
  const result = await db().query<FinancialCategory>(
    `SELECT * FROM financial_categories 
     WHERE business_id = $1
     AND deleted_at IS NULL
     AND approval_status = 'approved'
     ORDER BY name ASC`,
    [businessId]
  );
  return result.rows;
}

export async function fetchCalendarExceptions(businessId: string, startDate: string, endDate: string): Promise<CalendarException[]> {
  const result = await db().query<CalendarException>(
    `SELECT * FROM business_calendar_context 
     WHERE business_id = $1
     AND context_date >= $2 AND context_date <= $3
     ORDER BY context_date ASC`,
    [businessId, startDate, endDate]
  );
  return result.rows;
}

export type NewLedgerEntry = {
  business_id: string;
  category_id: string;
  description: string;
  amount: string;
  entry_type: 'inflow' | 'outflow';
  payment_method: string;
  competence_date: string;
  payment_date: string | null;
  approval_status: 'pending' | 'approved';
  created_by_user_id: string;
};

export async function insertLedgerEntry(entry: NewLedgerEntry): Promise<LedgerEntry> {
  const result = await db().query<LedgerEntry>(
    `INSERT INTO ledger_entries (
       business_id, category_id, description, amount, entry_type, payment_method,
       competence_date, payment_date, approval_status, created_by_user_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      entry.business_id,
      entry.category_id,
      entry.description,
      entry.amount,
      entry.entry_type,
      entry.payment_method,
      entry.competence_date,
      entry.payment_date,
      entry.approval_status,
      entry.created_by_user_id,
    ]
  );
  return result.rows[0];
}

export type ActiveCategory = {
  id: string;
  direction: string;
};

export async function fetchActiveCategory(categoryId: string, businessId: string): Promise<ActiveCategory | null> {
  const result = await db().query<ActiveCategory>(
    `SELECT id, direction FROM financial_categories
     WHERE id = $1 AND business_id = $2
     AND deleted_at IS NULL
     AND approval_status = 'approved'`,
    [categoryId, businessId]
  );
  return result.rows[0] || null;
}

export type ReviewInput = {
  id: string;
  businessId: string;
  status: 'approved' | 'rejected';
  version: string;
  reviewerId: string;
};

export async function reviewPendingLedger(input: ReviewInput): Promise<LedgerEntry | null> {
  const result = await db().query<LedgerEntry>(
    `UPDATE ledger_entries
     SET approval_status = $1,
         approved_by_user_id = $2, approved_at = NOW(),
         updated_by_user_id = $2, updated_at = NOW()
     WHERE id = $3 AND business_id = $4
     AND deleted_at IS NULL
     AND approval_status = 'pending'
     AND date_trunc('milliseconds', updated_at) = $5::timestamptz
     RETURNING *`,
    [input.status, input.reviewerId, input.id, input.businessId, input.version]
  );
  return result.rows[0] || null;
}

export type LedgerEntryState = {
  approval_status: string;
  updated_at: Date;
};

export async function fetchLedgerEntryState(id: string, businessId: string): Promise<LedgerEntryState | null> {
  const result = await db().query<LedgerEntryState>(
    `SELECT approval_status, updated_at FROM ledger_entries
     WHERE id = $1 AND business_id = $2 AND deleted_at IS NULL`,
    [id, businessId]
  );
  return result.rows[0] || null;
}


export type LedgerEntryView = {
  id: string;
  business_id: string;
  category_id: string;
  category_name: string | null;
  description: string;
  amount: string;
  entry_type: 'inflow' | 'outflow';
  payment_method: string;
  competence_date: string;
  payment_date: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  created_by_user_id: string;
  created_at: Date;
  updated_at: Date;
};

const ENTRY_VIEW_COLUMNS = `
  le.id, le.business_id, le.category_id, fc.name AS category_name, le.description,
  le.amount::text AS amount, le.entry_type, le.payment_method,
  le.competence_date::text AS competence_date, le.payment_date::text AS payment_date,
  le.approval_status, le.created_by_user_id, le.created_at, le.updated_at`;

export async function fetchOwnRecentEntries(
  businessId: string,
  userId: string,
  limit: number
): Promise<LedgerEntryView[]> {
  const result = await db().query<LedgerEntryView>(
    `SELECT ${ENTRY_VIEW_COLUMNS}
     FROM ledger_entries le
     LEFT JOIN financial_categories fc ON fc.id = le.category_id
     WHERE le.business_id = $1 AND le.created_by_user_id = $2 AND le.deleted_at IS NULL
     ORDER BY le.created_at DESC
     LIMIT $3`,
    [businessId, userId, limit]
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
  entryType: 'inflow' | 'outflow' | null;
  status: 'pending' | 'approved' | 'rejected' | null;
  includeDeleted: boolean;
};

export type AuditedEntryView = LedgerEntryView & {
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

export type LedgerPage = {
  items: AuditedEntryView[];
  total: number;
  limit: number;
  offset: number;
};

const LEDGER_LIST_WHERE = `
  le.business_id = $1
  AND ($8::boolean OR le.deleted_at IS NULL)
  AND ($2::date IS NULL OR le.competence_date >= $2::date)
  AND ($3::date IS NULL OR le.competence_date <= $3::date)
  AND ($4::uuid IS NULL OR le.category_id = $4::uuid)
  AND ($5::text IS NULL OR le.entry_type = $5::text)
  AND ($6::text IS NULL OR le.approval_status = $6::text)
  AND ($7::text IS NULL
       OR strpos(app.normalize_description(le.description), app.normalize_description($7::text)) > 0
       OR strpos(app.normalize_description(fc.name), app.normalize_description($7::text)) > 0)`;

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
  ];
  const items = await db().query<AuditedEntryView>(
    `SELECT ${ENTRY_VIEW_COLUMNS},
       creator.full_name AS created_by_name,
       le.updated_by_user_id, updater.full_name AS updated_by_name,
       le.approved_by_user_id, approver.full_name AS approved_by_name, le.approved_at,
       le.deleted_at, le.deleted_by_user_id, deleter.full_name AS deleted_by_name
     FROM ledger_entries le
     LEFT JOIN financial_categories fc ON fc.id = le.category_id
     LEFT JOIN users creator ON creator.id = le.created_by_user_id
     LEFT JOIN users updater ON updater.id = le.updated_by_user_id
     LEFT JOIN users approver ON approver.id = le.approved_by_user_id
     LEFT JOIN users deleter ON deleter.id = le.deleted_by_user_id
     WHERE ${LEDGER_LIST_WHERE}
     ORDER BY le.competence_date DESC, le.created_at DESC, le.id DESC
     LIMIT $9 OFFSET $10`,
    [...params, filter.limit, filter.offset]
  );
  const total = await db().query<{ total: number }>(
    `SELECT count(*)::int AS total
     FROM ledger_entries le
     LEFT JOIN financial_categories fc ON fc.id = le.category_id
     WHERE ${LEDGER_LIST_WHERE}`,
    params
  );
  return { items: items.rows, total: total.rows[0]?.total ?? 0, limit: filter.limit, offset: filter.offset };
}

export type DuplicateCheck = {
  businessId: string;
  onlyCreatedBy: string | null;
  amount: string;
  entryType: 'inflow' | 'outflow';
  competenceDate: string;
  categoryId: string;
  description: string;
};

export async function countPossibleDuplicates(check: DuplicateCheck): Promise<number> {
  const result = await db().query<{ count: number }>(
    `SELECT count(*)::int AS count
     FROM ledger_entries le
     WHERE le.business_id = $1
       AND le.deleted_at IS NULL
       AND le.approval_status <> 'rejected'
       AND le.amount = $2::numeric
       AND le.entry_type = $3
       AND le.competence_date = $4::date
       AND le.category_id = $5
       AND ($6::uuid IS NULL OR le.created_by_user_id = $6::uuid)
       AND (le.entry_type = 'outflow' OR app.descriptions_match(le.description, $7))`,
    [
      check.businessId,
      check.amount,
      check.entryType,
      check.competenceDate,
      check.categoryId,
      check.onlyCreatedBy,
      check.description,
    ]
  );
  return result.rows[0]?.count ?? 0;
}

export type PendingEntryView = LedgerEntryView & { possible_duplicates: number };

export async function fetchPendingLedgers(businessId: string): Promise<PendingEntryView[]> {
  const result = await db().query<PendingEntryView>(
    `SELECT ${ENTRY_VIEW_COLUMNS},
       (SELECT count(*)::int
        FROM ledger_entries d
        WHERE d.business_id = le.business_id
          AND d.id <> le.id
          AND d.deleted_at IS NULL
          AND d.approval_status <> 'rejected'
          AND d.amount = le.amount
          AND d.entry_type = le.entry_type
          AND d.competence_date = le.competence_date
          AND d.category_id = le.category_id
          AND (le.entry_type = 'outflow' OR app.descriptions_match(d.description, le.description))
       ) AS possible_duplicates
     FROM ledger_entries le
     LEFT JOIN financial_categories fc ON fc.id = le.category_id
     WHERE le.business_id = $1 AND le.approval_status = 'pending' AND le.deleted_at IS NULL
     ORDER BY le.competence_date ASC, le.created_at ASC`,
    [businessId]
  );
  return result.rows;
}

export type EntryForChange = {
  created_by_user_id: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  category_id: string;
  entry_type: 'inflow' | 'outflow';
  updated_at: Date;
};

export async function fetchEntryForChange(id: string, businessId: string): Promise<EntryForChange | null> {
  const result = await db().query<EntryForChange>(
    `SELECT created_by_user_id, approval_status, category_id, entry_type, updated_at
     FROM ledger_entries
     WHERE id = $1 AND business_id = $2 AND deleted_at IS NULL`,
    [id, businessId]
  );
  return result.rows[0] || null;
}

export const EDITABLE_ENTRY_COLUMNS = [
  'category_id',
  'description',
  'amount',
  'entry_type',
  'payment_method',
  'competence_date',
  'payment_date',
] as const;

export type EditableEntryColumn = (typeof EDITABLE_ENTRY_COLUMNS)[number];

export type EntryChangeTarget = {
  id: string;
  businessId: string;
  userId: string;
  version: string;
  onlyOwnPending: boolean;
};

function changeTargetClause(firstParam: number): string {
  const p = (offset: number) => `$${firstParam + offset}`;
  return `le.id = ${p(0)} AND le.business_id = ${p(1)}
     AND le.deleted_at IS NULL
     AND date_trunc('milliseconds', le.updated_at) = ${p(2)}::timestamptz
     AND (${p(3)}::boolean = false OR (le.created_by_user_id = ${p(4)} AND le.approval_status = 'pending'))`;
}

function changeTargetParams(target: EntryChangeTarget): unknown[] {
  return [target.id, target.businessId, target.version, target.onlyOwnPending, target.userId];
}

export async function updateLedgerEntry(
  target: EntryChangeTarget,
  changes: Partial<Record<EditableEntryColumn, string | null>>
): Promise<LedgerEntryView | null> {
  const columns = EDITABLE_ENTRY_COLUMNS.filter((column) => column in changes);
  const values = columns.map((column) => changes[column] ?? null);
  const assignments = columns.map((column, index) => `${column} = $${index + 2}`);
  const targetStart = columns.length + 2;

  const result = await db().query<LedgerEntryView>(
    `WITH changed AS (
       UPDATE ledger_entries le
       SET ${[...assignments, 'updated_by_user_id = $1', 'updated_at = NOW()'].join(', ')}
       WHERE ${changeTargetClause(targetStart)}
       RETURNING le.*
     )
     SELECT ${ENTRY_VIEW_COLUMNS}
     FROM changed le
     LEFT JOIN financial_categories fc ON fc.id = le.category_id`,
    [target.userId, ...values, ...changeTargetParams(target)]
  );
  return result.rows[0] || null;
}

export async function softDeleteLedgerEntry(target: EntryChangeTarget): Promise<LedgerEntryView | null> {
  const result = await db().query<LedgerEntryView>(
    `WITH changed AS (
       UPDATE ledger_entries le
       SET deleted_at = NOW(), deleted_by_user_id = $1, updated_by_user_id = $1, updated_at = NOW()
       WHERE ${changeTargetClause(2)}
       RETURNING le.*
     )
     SELECT ${ENTRY_VIEW_COLUMNS}
     FROM changed le
     LEFT JOIN financial_categories fc ON fc.id = le.category_id`,
    [target.userId, ...changeTargetParams(target)]
  );
  return result.rows[0] || null;
}

export type Membership = {
  id: string;
  user_id: string;
  business_id: string;
  role: string;
  created_at: Date;
  updated_at: Date;
};

export async function fetchUserMembership(userId: string, businessId: string): Promise<Membership | null> {
  const result = await db().query<Membership>(
    `SELECT * FROM memberships WHERE user_id = $1 AND business_id = $2`,
    [userId, businessId]
  );
  return result.rows[0] || null;
}
