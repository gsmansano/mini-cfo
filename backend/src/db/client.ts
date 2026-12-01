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

export async function fetchPendingLedgers(businessId: string): Promise<LedgerEntry[]> {
  const result = await db().query<LedgerEntry>(
    `SELECT * FROM ledger_entries 
     WHERE business_id = $1 AND approval_status = 'pending' AND deleted_at IS NULL
     ORDER BY created_at DESC`,
    [businessId]
  );
  return result.rows;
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
