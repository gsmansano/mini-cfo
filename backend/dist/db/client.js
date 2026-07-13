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
export async function fetchLedgerEntries(startDate, endDate) {
    const result = await pool.query(`SELECT * FROM ledger_entries 
     WHERE competence_date >= $1 AND competence_date <= $2
     AND deleted_at IS NULL
     AND approval_status = 'approved'
     ORDER BY competence_date ASC`, [startDate, endDate]);
    return result.rows;
}
export async function fetchCategories(businessId) {
    const result = await pool.query(`SELECT * FROM financial_categories 
     WHERE business_id = $1
     ORDER BY name ASC`, [businessId]);
    return result.rows;
}
export async function fetchCalendarExceptions(startDate, endDate) {
    const result = await pool.query(`SELECT * FROM business_calendar_context 
     WHERE context_date >= $1 AND context_date <= $2
     ORDER BY context_date ASC`, [startDate, endDate]);
    return result.rows;
}
export async function insertLedgerEntry(entry) {
    const columns = Object.keys(entry);
    const values = Object.values(entry);
    const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
    const result = await pool.query(`INSERT INTO ledger_entries (${columns.join(', ')})
     VALUES (${placeholders})
     RETURNING *`, values);
    return result.rows[0];
}
export async function updateLedgerApproval(id, status, userId) {
    const result = await pool.query(`UPDATE ledger_entries 
     SET approval_status = $1, approved_by_user_id = $2, approved_at = NOW(), updated_at = NOW()
     WHERE id = $3
     RETURNING *`, [status, userId, id]);
    return result.rows[0];
}
export async function fetchPendingLedgers() {
    const result = await pool.query(`SELECT * FROM ledger_entries 
     WHERE approval_status = 'pending' AND deleted_at IS NULL
     ORDER BY created_at DESC`);
    return result.rows;
}
export async function fetchUserMembership(userId, businessId) {
    const result = await pool.query(`SELECT * FROM memberships WHERE user_id = $1 AND business_id = $2`, [userId, businessId]);
    return result.rows[0] || null;
}
