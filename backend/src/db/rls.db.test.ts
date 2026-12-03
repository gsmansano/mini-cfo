import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { db, pool, withIdentity } from './client';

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
    `INSERT INTO ledger_entries (id, entry_group_id, business_id, category_id, description, amount, entry_type,
       payment_method, competence_date, approval_status, created_by_user_id)
     VALUES ($1, $1, $2, $3, 'RLS test', 10, 'inflow', 'Pix', '2026-06-01', $4, $5)`,
    [id, businessId, categoryId, status, createdBy]
  );
  await admin.query(
    `INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id)
     VALUES ($1, $2, 'Pix', 10, $3)`,
    [businessId, id, createdBy]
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
  await admin.query(`DELETE FROM ledger_entry_payments WHERE business_id = ANY($1)`, [businesses]);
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

describe('payment lines', () => {
  const paymentGroups = async (run: <T>(fn: () => Promise<T>) => Promise<T>) =>
    run(async () => (await db().query('SELECT entry_group_id FROM ledger_entry_payments')).rows.map((row) => row.entry_group_id));

  const insertPayment = (groupId: string, createdBy: string, businessId = ids.businessA) =>
    db().query(
      `INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id)
       VALUES ($1, $2, 'Dinheiro', 5, $3)`,
      [businessId, groupId, createdBy]
    );

  it('shows the owner only their business lines and staff only lines of their own groups', async () => {
    const owner = await paymentGroups(ownerA);
    expect(owner.sort()).toEqual([ids.staffPendingA, ids.staffApprovedA, ids.otherStaffPendingA, ids.ownerEntryA].sort());
    const staff = await paymentGroups(staffA);
    expect(staff.sort()).toEqual([ids.staffPendingA, ids.staffApprovedA].sort());
  });

  it('lets staff add a line only to their own pending group', async () => {
    const added = await staffA(() => insertPayment(ids.staffPendingA, ids.staffA));
    expect(added.rowCount).toBe(1);
    await expectDenied(() => staffA(() => insertPayment(ids.staffApprovedA, ids.staffA)));
    await expectDenied(() => staffA(() => insertPayment(ids.otherStaffPendingA, ids.staffA)));
    await expectDenied(() => staffA(() => insertPayment(ids.staffPendingA, ids.ownerA)));
  });

  it('blocks a staff change to the lines of a reviewed group', async () => {
    const result = await staffA(() =>
      db().query(`UPDATE ledger_entry_payments SET deleted_at = NOW() WHERE entry_group_id = $1`, [ids.staffApprovedA])
    );
    expect(result.rowCount).toBe(0);
  });

  it('keeps lines inside the caller business, even for the owner', async () => {
    await expectDenied(() => ownerA(() => insertPayment(ids.entryB, ids.ownerA, ids.businessB)));
    const result = await ownerA(() =>
      db().query(`UPDATE ledger_entry_payments SET amount = 1 WHERE entry_group_id = $1`, [ids.entryB])
    );
    expect(result.rowCount).toBe(0);
  });

  it('rejects a hard DELETE and a zero amount', async () => {
    await expectDenied(() => ownerA(() => db().query(`DELETE FROM ledger_entry_payments WHERE entry_group_id = $1`, [ids.ownerEntryA])));
    await expect(
      ownerA(() =>
        db().query(
          `INSERT INTO ledger_entry_payments (business_id, entry_group_id, payment_method, amount, created_by_user_id)
           VALUES ($1, $2, 'Pix', 0, $3)`,
          [ids.businessA, ids.ownerEntryA, ids.ownerA]
        )
      )
    ).rejects.toMatchObject({ code: '23514' });
  });
});

describe('category ownership', () => {
  it('refuses an entry whose category belongs to another business, even for a superuser', async () => {
    await expect(
      admin.query(
        `INSERT INTO ledger_entries (business_id, category_id, description, amount, entry_type, payment_method,
           competence_date, approval_status, created_by_user_id)
         VALUES ($1, $2, 'x', 1, 'inflow', 'Pix', '2026-06-01', 'approved', $3)`,
        [ids.businessA, ids.categoryB, ids.ownerA]
      )
    ).rejects.toMatchObject({ code: '23503' });
  });
});
