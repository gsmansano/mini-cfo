import { db } from './client';
import { insertCategory, insertGroup } from './categories';
import type { Direction } from '../core/finance/categories';

export type KeepAliveTarget = { isDemo: boolean; role: string };

export async function fetchKeepAliveTarget(businessId: string, userId: string): Promise<KeepAliveTarget | null> {
  const result = await db().query<{ is_demo: boolean; role: string }>(
    `SELECT b.is_demo, m.role
     FROM businesses b
     JOIN memberships m ON m.business_id = b.id
     WHERE b.id = $1 AND m.user_id = $2`,
    [businessId, userId]
  );
  const row = result.rows[0];
  return row ? { isDemo: row.is_demo, role: row.role } : null;
}

async function findLiveId(table: 'category_groups' | 'financial_categories', businessId: string, direction: Direction, name: string) {
  const result = await db().query<{ id: string }>(
    `SELECT id FROM ${table}
     WHERE business_id = $1 AND direction = $2 AND deleted_at IS NULL
       AND app.normalize_name(name) = app.normalize_name($3)
     LIMIT 1`,
    [businessId, direction, name]
  );
  return result.rows[0]?.id ?? null;
}

export async function ensureKeepAliveCategory(businessId: string, userId: string, name: string): Promise<string> {
  const direction: Direction = 'inflow';
  const existing = await findLiveId('financial_categories', businessId, direction, name);
  if (existing) return existing;
  const groupId =
    (await findLiveId('category_groups', businessId, direction, name)) ??
    (await insertGroup({ businessId, userId, name, direction }));
  return insertCategory({ businessId, userId, name, direction, groupId, expenseType: null });
}
