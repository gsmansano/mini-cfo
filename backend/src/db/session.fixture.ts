import type { Pool } from 'pg';
import { signSession } from '../utils/session';

const usernameFor = (userId: string) => `t.${userId.toLowerCase()}`;

export async function sessionHeaders(admin: Pool, userId: string, businessId: string): Promise<Record<string, string>> {
  await admin.query(
    `INSERT INTO user_credentials (user_id, username, password_hash)
     VALUES ($1, $2, 'pbkdf2_sha256$1$AA==$AA==')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, usernameFor(userId)]
  );
  const token = await signSession({ userId, version: 1 });
  return { Cookie: `ellie_session=${token}`, 'X-Business-Id': businessId };
}

export async function deleteTestCredentials(admin: Pool, emailPattern: string) {
  await admin.query(
    `DELETE FROM user_credentials WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1)`,
    [emailPattern]
  );
}
