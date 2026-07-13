import { Pool } from 'pg';
import fs from 'fs';

const isDocker = fs.existsSync('/.dockerenv');
const defaultHost = isDocker ? 'db' : '127.0.0.1';
const defaultPort = isDocker ? 5432 : 54322;

export const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || defaultHost,
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : defaultPort,
});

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

export async function fetchLedgerEntries(startDate: string, endDate: string): Promise<LedgerEntry[]> {
  const result = await pool.query<LedgerEntry>(
    `SELECT * FROM ledger_entries 
     WHERE competence_date >= $1 AND competence_date <= $2
     AND deleted_at IS NULL
     AND approval_status = 'approved'
     ORDER BY competence_date ASC`,
    [startDate, endDate]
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
  const result = await pool.query<FinancialCategory>(
    `SELECT * FROM financial_categories 
     WHERE business_id = $1
     ORDER BY name ASC`,
    [businessId]
  );
  return result.rows;
}

export async function fetchCalendarExceptions(startDate: string, endDate: string): Promise<CalendarException[]> {
  const result = await pool.query<CalendarException>(
    `SELECT * FROM business_calendar_context 
     WHERE context_date >= $1 AND context_date <= $2
     ORDER BY context_date ASC`,
    [startDate, endDate]
  );
  return result.rows;
}

export async function insertLedgerEntry(entry: Partial<LedgerEntry>): Promise<LedgerEntry> {
  const columns = Object.keys(entry);
  const values = Object.values(entry);
  const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
  
  const result = await pool.query<LedgerEntry>(
    `INSERT INTO ledger_entries (${columns.join(', ')})
     VALUES (${placeholders})
     RETURNING *`,
    values
  );
  return result.rows[0];
}

export async function updateLedgerApproval(id: string, status: 'approved' | 'rejected', userId: string): Promise<LedgerEntry> {
  const result = await pool.query<LedgerEntry>(
    `UPDATE ledger_entries 
     SET approval_status = $1, approved_by_user_id = $2, approved_at = NOW(), updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [status, userId, id]
  );
  return result.rows[0];
}

export async function fetchPendingLedgers(): Promise<LedgerEntry[]> {
  const result = await pool.query<LedgerEntry>(
    `SELECT * FROM ledger_entries 
     WHERE approval_status = 'pending' AND deleted_at IS NULL
     ORDER BY created_at DESC`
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
  const result = await pool.query<Membership>(
    `SELECT * FROM memberships WHERE user_id = $1 AND business_id = $2`,
    [userId, businessId]
  );
  return result.rows[0] || null;
}
