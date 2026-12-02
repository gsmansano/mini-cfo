import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import {
  db,
  fetchEntryForChange,
  fetchOwnRecentEntries,
  fetchPendingLedgers,
  pool,
  softDeleteLedgerEntry,
  updateLedgerEntry,
  withIdentity,
} from './client';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const ids = {
  businessA: randomUUID(),
  businessB: randomUUID(),
  ownerA: randomUUID(),
  staffA: randomUUID(),
  otherStaffA: randomUUID(),
  ownerB: randomUUID(),
  categoryA: randomUUID(),
  categoryB: randomUUID(),
  staffPendingA: randomUUID(),
  staffApprovedA: randomUUID(),
  otherStaffPendingA: randomUUID(),
  ownerEntryA: randomUUID(),
  entryB: randomUUID(),
};

const as = <T>(userId: string, businessId: string, fn: () => Promise<T>) =>
  withIdentity({ userId, businessId }, fn);

const ownerA = <T>(fn: () => Promise<T>) => as(ids.ownerA, ids.businessA, fn);
const staffA = <T>(fn: () => Promise<T>) => as(ids.staffA, ids.businessA, fn);

async function expectDenied(fn: () => Promise<unknown>) {
  await expect(fn()).rejects.toMatchObject({ code: '42501' });
}

async function insertEntry(id: string, businessId: string, categoryId: string, createdBy: string, status: string) {
  await admin.query(
    `INSERT INTO ledger_entries (id, business_id, category_id, description, amount, entry_type, payment_method,
       competence_date, approval_status, created_by_user_id)
     VALUES ($1, $2, $3, 'RLS test', 10, 'inflow', 'Pix', '2026-06-01', $4, $5)`,
    [id, businessId, categoryId, status, createdBy]
  );
}

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name) VALUES ($1, 'RLS A'), ($2, 'RLS B')`, [ids.businessA, ids.businessB]);
  for (const [userId, businessId, role] of [
    [ids.ownerA, ids.businessA, 'owner'],
    [ids.staffA, ids.businessA, 'staff'],
    [ids.otherStaffA, ids.businessA, 'staff'],
    [ids.ownerB, ids.businessB, 'owner'],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, 'RLS test user')`, [
      userId,
      `${userId}@rls.test`,
    ]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
  }
  for (const [categoryId, businessId, createdBy] of [
    [ids.categoryA, ids.businessA, ids.ownerA],
    [ids.categoryB, ids.businessB, ids.ownerB],
  ]) {
    await admin.query(
      `INSERT INTO financial_categories (id, business_id, name, direction, macro_group, created_by_user_id, approval_status)
       VALUES ($1, $2, 'RLS category', 'inflow', 'RLS', $3, 'approved')`,
      [categoryId, businessId, createdBy]
    );
  }
  await insertEntry(ids.staffPendingA, ids.businessA, ids.categoryA, ids.staffA, 'pending');
  await insertEntry(ids.staffApprovedA, ids.businessA, ids.categoryA, ids.staffA, 'approved');
  await insertEntry(ids.otherStaffPendingA, ids.businessA, ids.categoryA, ids.otherStaffA, 'pending');
  await insertEntry(ids.ownerEntryA, ids.businessA, ids.categoryA, ids.ownerA, 'approved');
  await insertEntry(ids.entryB, ids.businessB, ids.categoryB, ids.ownerB, 'approved');
});

afterAll(async () => {
  const businesses = [ids.businessA, ids.businessB];
  await admin.query(`DELETE FROM ledger_entry_history WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM ledger_entries WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM financial_categories WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@rls.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('tenant isolation', () => {
  it('returns only the caller business rows from a SELECT without WHERE', async () => {
    const rows = await ownerA(async () => (await db().query('SELECT business_id FROM ledger_entries')).rows);
    expect(rows).toHaveLength(4);
    expect(rows.every((row) => row.business_id === ids.businessA)).toBe(true);
  });

  it('hides other businesses in every business-owned table', async () => {
    const counts = await ownerA(async () => {
      const count = async (sql: string) => (await db().query(sql)).rows.length;
      return {
        businesses: await count('SELECT id FROM businesses'),
        memberships: await count('SELECT id FROM memberships'),
        categories: await count('SELECT id FROM financial_categories'),
      };
    });
    expect(counts).toEqual({ businesses: 1, memberships: 1, categories: 1 });
  });

  it('returns nothing without an identity', async () => {
    const { rows } = await pool.query('SELECT id FROM ledger_entries');
    expect(rows).toHaveLength(0);
  });

  it('returns nothing for a user who is not a member of the business', async () => {
    const rows = await as(ids.ownerB, ids.businessA, async () => (await db().query('SELECT id FROM ledger_entries')).rows);
    expect(rows).toHaveLength(0);
  });

  it('does not let an owner update another business entry', async () => {
    const result = await ownerA(() => db().query(`UPDATE ledger_entries SET description = 'x' WHERE id = $1`, [ids.entryB]));
    expect(result.rowCount).toBe(0);
  });

  it('rejects inserting into another business', async () => {
    await expectDenied(() =>
      ownerA(() =>
        db().query(
          `INSERT INTO ledger_entries (business_id, category_id, description, amount, entry_type, payment_method,
             competence_date, approval_status, created_by_user_id)
           VALUES ($1, $2, 'x', 1, 'inflow', 'Pix', '2026-06-01', 'approved', $3)`,
          [ids.businessB, ids.categoryB, ids.ownerA]
        )
      )
    );
  });
});

describe('staff rules', () => {
  it('shows staff only their own entries', async () => {
    const rows = await staffA(async () => (await db().query('SELECT id FROM ledger_entries')).rows);
    expect(rows.map((row) => row.id).sort()).toEqual([ids.staffApprovedA, ids.staffPendingA].sort());
  });

  it('blocks a staff update of an approved entry', async () => {
    const result = await staffA(() =>
      db().query(`UPDATE ledger_entries SET amount = 999 WHERE id = $1`, [ids.staffApprovedA])
    );
    expect(result.rowCount).toBe(0);
    const { rows } = await admin.query('SELECT amount FROM ledger_entries WHERE id = $1', [ids.staffApprovedA]);
    expect(rows[0].amount).toBe('10.00');
  });

  it('blocks a staff update of another staff member entry', async () => {
    const result = await staffA(() =>
      db().query(`UPDATE ledger_entries SET amount = 999 WHERE id = $1`, [ids.otherStaffPendingA])
    );
    expect(result.rowCount).toBe(0);
  });

  it('lets staff edit their own pending entry but not approve it', async () => {
    const result = await staffA(() =>
      db().query(`UPDATE ledger_entries SET description = 'edited' WHERE id = $1`, [ids.staffPendingA])
    );
    expect(result.rowCount).toBe(1);
    await expectDenied(() =>
      staffA(() => db().query(`UPDATE ledger_entries SET approval_status = 'approved' WHERE id = $1`, [ids.staffPendingA]))
    );
  });

  it('rejects a staff insert that is approved or claims another author', async () => {
    const insert = (status: string, createdBy: string) =>
      staffA(() =>
        db().query(
          `INSERT INTO ledger_entries (business_id, category_id, description, amount, entry_type, payment_method,
             competence_date, approval_status, created_by_user_id)
           VALUES ($1, $2, 'x', 1, 'inflow', 'Pix', '2026-06-01', $3, $4)`,
          [ids.businessA, ids.categoryA, status, createdBy]
        )
      );
    await expectDenied(() => insert('approved', ids.staffA));
    await expectDenied(() => insert('pending', ids.ownerA));
  });

  it('does not let staff write categories', async () => {
    await expectDenied(() =>
      staffA(() =>
        db().query(
          `INSERT INTO financial_categories (business_id, name, direction, macro_group, created_by_user_id)
           VALUES ($1, 'x', 'inflow', 'x', $2)`,
          [ids.businessA, ids.staffA]
        )
      )
    );
  });
});

describe('deletes and history', () => {
  it('rejects a hard DELETE even for the owner', async () => {
    await expectDenied(() => ownerA(() => db().query(`DELETE FROM ledger_entries WHERE id = $1`, [ids.ownerEntryA])));
  });

  it('records the old values and the author of every update', async () => {
    await ownerA(() => db().query(`UPDATE ledger_entries SET amount = 25 WHERE id = $1`, [ids.ownerEntryA]));
    const rows = await ownerA(
      async () =>
        (
          await db().query(
            `SELECT old_values, changed_by_user_id FROM ledger_entry_history WHERE ledger_entry_id = $1`,
            [ids.ownerEntryA]
          )
        ).rows
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].old_values.amount).toBe(10);
    expect(rows[0].changed_by_user_id).toBe(ids.ownerA);
  });

  it('keeps history readable only by the owner and writable only by the trigger', async () => {
    const staffRows = await staffA(async () => (await db().query('SELECT id FROM ledger_entry_history')).rows);
    expect(staffRows).toHaveLength(0);
    await expectDenied(() =>
      ownerA(() =>
        db().query(
          `INSERT INTO ledger_entry_history (ledger_entry_id, business_id, old_values) VALUES ($1, $2, '{}')`,
          [ids.ownerEntryA, ids.businessA]
        )
      )
    );
  });
});

describe('entry edit and soft delete queries', () => {
  const versionOf = async (id: string) =>
    (await admin.query(`SELECT updated_at FROM ledger_entries WHERE id = $1`, [id])).rows[0].updated_at.toISOString();

  const target = (id: string, version: string, userId = ids.staffA, onlyOwnPending = true) => ({
    id,
    businessId: ids.businessA,
    userId,
    version,
    onlyOwnPending,
  });

  it('lists only the caller own entries, with dates and amounts as text', async () => {
    const rows = await staffA(() => fetchOwnRecentEntries(ids.businessA, ids.staffA, 20));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.created_by_user_id === ids.staffA)).toBe(true);
    expect(rows[0].competence_date).toBe('2026-06-01');
    expect(typeof rows[0].amount).toBe('string');
    expect(rows[0].category_name).toBe('RLS category');
  });

  it('edits a staff pending entry only with the current version', async () => {
    const id = randomUUID();
    await insertEntry(id, ids.businessA, ids.categoryA, ids.staffA, 'pending');
    const version = await versionOf(id);

    const stale = await staffA(() => updateLedgerEntry(target(id, '2000-01-01T00:00:00.000Z'), { amount: '42.50' }));
    expect(stale).toBeNull();

    const updated = await staffA(() => updateLedgerEntry(target(id, version), { amount: '42.50', payment_date: null }));
    expect(updated).toMatchObject({ amount: '42.50', payment_date: null, approval_status: 'pending' });
  });

  it('refuses a staff edit or delete of an approved entry', async () => {
    const version = await versionOf(ids.staffApprovedA);
    expect(await staffA(() => updateLedgerEntry(target(ids.staffApprovedA, version), { description: 'x' }))).toBeNull();
    expect(await staffA(() => softDeleteLedgerEntry(target(ids.staffApprovedA, version)))).toBeNull();
  });

  it('soft-deletes a pending entry, hides it and keeps its history', async () => {
    const id = randomUUID();
    await insertEntry(id, ids.businessA, ids.categoryA, ids.staffA, 'pending');
    const version = await versionOf(id);
    const deleted = await staffA(() => softDeleteLedgerEntry(target(id, version)));
    expect(deleted?.id).toBe(id);

    expect(await staffA(() => fetchEntryForChange(id, ids.businessA))).toBeNull();
    const row = (await admin.query(`SELECT deleted_by_user_id FROM ledger_entries WHERE id = $1`, [id])).rows[0];
    expect(row.deleted_by_user_id).toBe(ids.staffA);
    const history = (await admin.query(`SELECT 1 FROM ledger_entry_history WHERE ledger_entry_id = $1`, [id])).rows;
    expect(history).toHaveLength(1);
  });

  it('lets the owner edit an approved entry and keeps it approved', async () => {
    const version = await versionOf(ids.staffApprovedA);
    const updated = await ownerA(() =>
      updateLedgerEntry(target(ids.staffApprovedA, version, ids.ownerA, false), { description: 'Corrigido' })
    );
    expect(updated).toMatchObject({ description: 'Corrigido', approval_status: 'approved' });
  });
});

describe('pending queue', () => {
  it('lists only pending, non-deleted entries of the business, oldest first, in the view shape', async () => {
    const rows = await ownerA(() => fetchPendingLedgers(ids.businessA));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.approval_status === 'pending' && row.business_id === ids.businessA)).toBe(true);
    expect(rows.map((row) => row.id)).not.toContain(ids.ownerEntryA);
    const dates = rows.map((row) => row.competence_date);
    expect([...dates].sort()).toEqual(dates);
    expect(rows[0]).toHaveProperty('category_name');
    expect(rows[0].competence_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
