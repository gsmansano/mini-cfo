import type { SessionMembership } from '../core/auth/identity';
import { db } from './client';

export type LoginCredentials = {
  user_id: string;
  password_hash: string;
  session_version: number;
  locked_until: Date | null;
};

export async function fetchLoginCredentials(username: string): Promise<LoginCredentials | null> {
  const result = await db().query<LoginCredentials>(
    `SELECT user_id, password_hash, session_version, locked_until FROM app.login_credentials($1)`,
    [username]
  );
  return result.rows[0] ?? null;
}

export async function recordLogin(userId: string, success: boolean): Promise<void> {
  await db().query(`SELECT app.record_login($1, $2)`, [userId, success]);
}

type SessionMembershipRow = {
  business_id: string;
  business_name: string;
  role: string;
  is_demo: boolean;
  demo_staff_user_id: string | null;
  full_name: string;
  username: string;
};

export async function fetchSessionMemberships(userId: string, version: number): Promise<SessionMembership[]> {
  const result = await db().query<SessionMembershipRow>(
    `SELECT business_id, business_name, role, is_demo, demo_staff_user_id, full_name, username
     FROM app.session_memberships($1, $2)`,
    [userId, version]
  );
  return result.rows.map((row) => ({
    businessId: row.business_id,
    businessName: row.business_name,
    role: row.role,
    isDemo: row.is_demo,
    demoStaffUserId: row.demo_staff_user_id,
    fullName: row.full_name,
    username: row.username,
  }));
}

export type BusinessProfile = {
  name: string;
  is_demo: boolean;
  created_at: Date | null;
};

export async function fetchBusinessProfile(businessId: string): Promise<BusinessProfile | null> {
  const result = await db().query<BusinessProfile>(
    `SELECT name, is_demo, created_at FROM businesses WHERE id = $1`,
    [businessId]
  );
  return result.rows[0] ?? null;
}

export type TeamMember = {
  user_id: string;
  full_name: string | null;
  username: string | null;
  role: string;
  member_since: Date | null;
};

export async function fetchTeam(businessId: string): Promise<TeamMember[]> {
  const result = await db().query<TeamMember>(
    `SELECT m.user_id, u.full_name, l.username, m.role, m.created_at AS member_since
     FROM memberships m
     LEFT JOIN users u ON u.id = m.user_id
     LEFT JOIN app.business_logins() l ON l.user_id = m.user_id
     WHERE m.business_id = $1
     ORDER BY CASE m.role WHEN 'owner' THEN 0 ELSE 1 END, u.full_name, m.user_id`,
    [businessId]
  );
  return result.rows;
}
