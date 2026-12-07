import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { deleteTestCategories, insertTestCategory } from './categories.fixture';
import { fetchLoginCredentials, fetchSessionMemberships, fetchTeam, recordLogin } from './auth';
import { db, pool, withIdentity } from './client';

const admin = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
});

const suffix = randomUUID().slice(0, 8);
const ids = {
  demo: randomUUID(),
  real: randomUUID(),
  demoOwner: randomUUID(),
  demoStaff: randomUUID(),
  realOwner: randomUUID(),
  realStaff: randomUUID(),
  demoCategory: randomUUID(),
};
const names = {
  demoOwner: `demo.owner.${suffix}`,
  demoStaff: `demo.staff.${suffix}`,
  realOwner: `real.owner.${suffix}`,
  realStaff: `real.staff.${suffix}`,
};

const as = <T>(userId: string, businessId: string, fn: () => Promise<T>) => withIdentity({ userId, businessId }, fn);

async function credentials(username: string) {
  const { rows } = await admin.query(`SELECT failed_attempts, locked_until, session_version FROM user_credentials WHERE username = $1`, [username]);
  return rows[0];
}

beforeAll(async () => {
  await admin.query(`INSERT INTO businesses (id, name, is_demo) VALUES ($1, 'Auth demo', true), ($2, 'Auth real', false)`, [ids.demo, ids.real]);
  for (const [userId, businessId, role, username] of [
    [ids.demoOwner, ids.demo, 'owner', names.demoOwner],
    [ids.demoStaff, ids.demo, 'staff', names.demoStaff],
    [ids.realOwner, ids.real, 'owner', names.realOwner],
    [ids.realStaff, ids.real, 'staff', names.realStaff],
  ]) {
    await admin.query(`INSERT INTO users (id, email, full_name) VALUES ($1, $2, $3)`, [userId, `${userId}@auth.test`, `Name ${username}`]);
    await admin.query(`INSERT INTO memberships (user_id, business_id, role) VALUES ($1, $2, $3)`, [userId, businessId, role]);
    await admin.query(`INSERT INTO user_credentials (user_id, username, password_hash) VALUES ($1, $2, 'pbkdf2_sha256$1$AA==$AA==')`, [userId, username]);
  }
  await insertTestCategory(admin, { id: ids.demoCategory, businessId: ids.demo, name: 'Auth category', direction: 'inflow', group: 'Auth group', createdBy: ids.demoOwner });
});

afterAll(async () => {
  const businesses = [ids.demo, ids.real];
  await deleteTestCategories(admin, businesses);
  await admin.query(`DELETE FROM user_credentials WHERE username LIKE $1`, [`%.${suffix}`]);
  await admin.query(`DELETE FROM memberships WHERE business_id = ANY($1)`, [businesses]);
  await admin.query(`DELETE FROM users WHERE email LIKE '%@auth.test'`);
  await admin.query(`DELETE FROM businesses WHERE id = ANY($1)`, [businesses]);
  await admin.end();
  await pool.end();
});

describe('credentials', () => {
  it('cannot be read by the API role directly, with or without an identity', async () => {
    await expect(pool.query('SELECT * FROM user_credentials')).rejects.toMatchObject({ code: '42501' });
    await expect(as(ids.realOwner, ids.real, () => db().query('SELECT username FROM user_credentials'))).rejects.toMatchObject({ code: '42501' });
  });

  it('are found by username in any case through the login function', async () => {
    const found = await fetchLoginCredentials(names.realOwner.toUpperCase());
    expect(found).toMatchObject({ user_id: ids.realOwner, session_version: 1, locked_until: null });
    await expect(fetchLoginCredentials(`missing.${suffix}`)).resolves.toBeNull();
  });

  it('lock for 15 minutes after 5 failures in a row, and a success resets the count', async () => {
    await recordLogin(ids.realStaff, false);
    await recordLogin(ids.realStaff, false);
    await recordLogin(ids.realStaff, true);
    expect(await credentials(names.realStaff)).toMatchObject({ failed_attempts: 0, locked_until: null });

    for (let i = 0; i < 4; i += 1) await recordLogin(ids.realStaff, false);
    expect(await credentials(names.realStaff)).toMatchObject({ failed_attempts: 4, locked_until: null });

    await recordLogin(ids.realStaff, false);
    const locked = await credentials(names.realStaff);
    expect(locked.failed_attempts).toBe(0);
    const minutes = (locked.locked_until.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);

    await recordLogin(ids.realStaff, true);
    expect(await credentials(names.realStaff)).toMatchObject({ failed_attempts: 0, locked_until: null });
  });
});

describe('session memberships', () => {
  it('give the demo owner the staff member to switch to', async () => {
    const [membership] = await fetchSessionMemberships(ids.demoOwner, 1);
    expect(membership).toEqual({
      businessId: ids.demo,
      businessName: 'Auth demo',
      role: 'owner',
      isDemo: true,
      demoStaffUserId: ids.demoStaff,
      fullName: `Name ${names.demoOwner}`,
      username: names.demoOwner,
    });
  });

  it('give no switch on a real business or to staff', async () => {
    const [realOwner] = await fetchSessionMemberships(ids.realOwner, 1);
    const [demoStaff] = await fetchSessionMemberships(ids.demoStaff, 1);
    expect(realOwner).toMatchObject({ businessId: ids.real, isDemo: false, demoStaffUserId: null });
    expect(demoStaff).toMatchObject({ businessId: ids.demo, role: 'staff', demoStaffUserId: null });
  });

  it('are empty for an old session version', async () => {
    await admin.query(`UPDATE user_credentials SET session_version = 2 WHERE user_id = $1`, [ids.demoStaff]);
    await expect(fetchSessionMemberships(ids.demoStaff, 1)).resolves.toEqual([]);
    await expect(fetchSessionMemberships(ids.demoStaff, 2)).resolves.toHaveLength(1);
    await admin.query(`UPDATE user_credentials SET session_version = 1 WHERE user_id = $1`, [ids.demoStaff]);
  });
});

describe('team view', () => {
  it('shows the owner only their own business members with usernames', async () => {
    const team = await as(ids.realOwner, ids.real, () => fetchTeam(ids.real));
    expect(team.map((member) => [member.role, member.username, member.full_name])).toEqual([
      ['owner', names.realOwner, `Name ${names.realOwner}`],
      ['staff', names.realStaff, `Name ${names.realStaff}`],
    ]);

    const foreign = await as(ids.realOwner, ids.real, () => fetchTeam(ids.demo));
    expect(foreign).toEqual([]);
  });

  it('shows staff only their own membership and no usernames', async () => {
    const team = await as(ids.realStaff, ids.real, () => fetchTeam(ids.real));
    expect(team).toEqual([expect.objectContaining({ user_id: ids.realStaff, username: null, full_name: null })]);
    const logins = await as(ids.realStaff, ids.real, async () => (await db().query('SELECT * FROM app.business_logins()')).rows);
    expect(logins).toEqual([]);
  });
});

describe('isolation after login', () => {
  it('keeps the other business categories, groups and entries out of reach', async () => {
    const seen = await as(ids.realOwner, ids.real, async () => {
      const count = async (sql: string) => (await db().query(sql)).rows.length;
      return {
        categories: await count('SELECT id FROM financial_categories'),
        groups: await count('SELECT id FROM category_groups'),
        entries: await count('SELECT id FROM ledger_entries'),
        businesses: await count('SELECT id FROM businesses'),
      };
    });
    expect(seen).toEqual({ categories: 0, groups: 0, entries: 0, businesses: 1 });

    const demo = await as(ids.demoOwner, ids.demo, async () => (await db().query('SELECT id FROM financial_categories')).rows);
    expect(demo.map((row) => row.id)).toEqual([ids.demoCategory]);
  });

  it('refuses an identity that mixes one business with another business member', async () => {
    const rows = await as(ids.realOwner, ids.demo, async () => (await db().query('SELECT id FROM financial_categories')).rows);
    expect(rows).toEqual([]);
  });
});
