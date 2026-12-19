import { db } from './client';
import type { CategoryUsage, Direction } from '../core/finance/categories';
import type { ExpenseType } from '../core/finance/entry_group';

export type CategoryView = {
  id: string;
  name: string;
  direction: Direction;
  group_id: string;
  group_name: string;
  expense_type: ExpenseType | null;
  updated_at: Date;
};

export type ManagedCategory = CategoryView & {
  deleted_at: Date | null;
  group_deleted: boolean;
};

export type GroupView = {
  id: string;
  name: string;
  direction: Direction;
  updated_at: Date;
};

export type Locked<T> = { row: T; versionMatches: boolean };

export type LockedCategory = {
  id: string;
  name: string;
  direction: Direction;
  group_id: string;
  expense_type: ExpenseType | null;
  deleted_at: Date | null;
  updated_at: Date;
};

export type LockedGroup = {
  id: string;
  name: string;
  direction: Direction;
  deleted_at: Date | null;
  updated_at: Date;
};

const CATEGORY_COLUMNS = `
  c.id, c.name, c.direction, c.group_id, g.name AS group_name, c.expense_type, c.updated_at`;

const BY_NAME = (alias: string) => `app.normalize_name(${alias}.name), ${alias}.name, ${alias}.id`;

export async function fetchCategories(businessId: string): Promise<CategoryView[]> {
  const result = await db().query<CategoryView>(
    `SELECT ${CATEGORY_COLUMNS}
     FROM financial_categories c
     JOIN category_groups g ON g.business_id = c.business_id AND g.id = c.group_id
     WHERE c.business_id = $1
       AND c.deleted_at IS NULL
       AND c.approval_status = 'approved'
     ORDER BY ${BY_NAME('c')}`,
    [businessId]
  );
  return result.rows;
}

export async function fetchLiveGroups(businessId: string): Promise<GroupView[]> {
  const result = await db().query<GroupView>(
    `SELECT g.id, g.name, g.direction, g.updated_at
     FROM category_groups g
     WHERE g.business_id = $1 AND g.deleted_at IS NULL
     ORDER BY ${BY_NAME('g')}`,
    [businessId]
  );
  return result.rows;
}

export async function fetchManagedCategories(businessId: string): Promise<ManagedCategory[]> {
  const result = await db().query<ManagedCategory>(
    `SELECT ${CATEGORY_COLUMNS}, c.deleted_at, g.deleted_at IS NOT NULL AS group_deleted
     FROM financial_categories c
     JOIN category_groups g ON g.business_id = c.business_id AND g.id = c.group_id
     WHERE c.business_id = $1 AND c.approval_status = 'approved'
     ORDER BY ${BY_NAME('c')}`,
    [businessId]
  );
  return result.rows;
}

export async function fetchCategory(businessId: string, id: string): Promise<CategoryView | null> {
  const result = await db().query<CategoryView>(
    `SELECT ${CATEGORY_COLUMNS}
     FROM financial_categories c
     JOIN category_groups g ON g.business_id = c.business_id AND g.id = c.group_id
     WHERE c.business_id = $1 AND c.id = $2`,
    [businessId, id]
  );
  return result.rows[0] ?? null;
}

export async function fetchGroup(businessId: string, id: string): Promise<GroupView | null> {
  const result = await db().query<GroupView>(
    `SELECT id, name, direction, updated_at FROM category_groups WHERE business_id = $1 AND id = $2`,
    [businessId, id]
  );
  return result.rows[0] ?? null;
}

export type SharedGroup = { id: string; name: string; direction: Direction };

export async function shareLiveGroup(businessId: string, id: string): Promise<SharedGroup | null> {
  const result = await db().query<SharedGroup>(
    `SELECT id, name, direction FROM category_groups
     WHERE business_id = $1 AND id = $2 AND deleted_at IS NULL
     FOR SHARE`,
    [businessId, id]
  );
  return result.rows[0] ?? null;
}

export async function lockCategory(businessId: string, id: string, version: string): Promise<Locked<LockedCategory> | null> {
  const result = await db().query<LockedCategory & { version_matches: boolean }>(
    `SELECT id, name, direction, group_id, expense_type, deleted_at, updated_at,
       date_trunc('milliseconds', updated_at) = $3::timestamptz AS version_matches
     FROM financial_categories
     WHERE business_id = $1 AND id = $2 AND approval_status = 'approved'
     FOR UPDATE`,
    [businessId, id, version]
  );
  const found = result.rows[0];
  if (!found) {
    return null;
  }
  const { version_matches, ...row } = found;
  return { row, versionMatches: version_matches };
}

export async function lockGroup(businessId: string, id: string, version: string): Promise<Locked<LockedGroup> | null> {
  const result = await db().query<LockedGroup & { version_matches: boolean }>(
    `SELECT id, name, direction, deleted_at, updated_at,
       date_trunc('milliseconds', updated_at) = $3::timestamptz AS version_matches
     FROM category_groups
     WHERE business_id = $1 AND id = $2
     FOR UPDATE`,
    [businessId, id, version]
  );
  const found = result.rows[0];
  if (!found) {
    return null;
  }
  const { version_matches, ...row } = found;
  return { row, versionMatches: version_matches };
}

export type NewGroup = { businessId: string; userId: string; name: string; direction: Direction };

export async function insertGroup(group: NewGroup): Promise<string> {
  const result = await db().query<{ id: string }>(
    `INSERT INTO category_groups (business_id, name, direction, created_by_user_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [group.businessId, group.name, group.direction, group.userId]
  );
  return result.rows[0].id;
}

export async function renameGroup(businessId: string, id: string, userId: string, name: string): Promise<void> {
  await db().query(
    `UPDATE category_groups
     SET name = $4, updated_at = now(), updated_by_user_id = $3
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, userId, name]
  );
}

export async function softDeleteGroup(businessId: string, id: string, userId: string): Promise<void> {
  await db().query(
    `UPDATE category_groups
     SET deleted_at = now(), deleted_by_user_id = $3, updated_at = now(), updated_by_user_id = $3
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, userId]
  );
}

export async function countLiveCategories(businessId: string, groupId: string): Promise<number> {
  const result = await db().query<{ count: number }>(
    `SELECT count(*)::int AS count FROM financial_categories
     WHERE business_id = $1 AND group_id = $2 AND deleted_at IS NULL`,
    [businessId, groupId]
  );
  return result.rows[0].count;
}

export type NewCategory = {
  businessId: string;
  userId: string;
  name: string;
  direction: Direction;
  groupId: string;
  expenseType: ExpenseType | null;
};

export async function insertCategory(category: NewCategory): Promise<string> {
  const result = await db().query<{ id: string }>(
    `INSERT INTO financial_categories (
       business_id, name, direction, group_id, expense_type, created_by_user_id,
       approval_status, approved_by_user_id, approved_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, 'approved', $6, now())
     RETURNING id`,
    [category.businessId, category.name, category.direction, category.groupId, category.expenseType, category.userId]
  );
  return result.rows[0].id;
}

export type CategoryChange = { name: string; groupId: string; expenseType: ExpenseType | null };

export async function updateCategory(businessId: string, id: string, userId: string, change: CategoryChange): Promise<void> {
  await db().query(
    `UPDATE financial_categories
     SET name = $4, group_id = $5, expense_type = $6, updated_at = now(), updated_by_user_id = $3
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, userId, change.name, change.groupId, change.expenseType]
  );
}

export async function softDeleteCategory(businessId: string, id: string, userId: string): Promise<void> {
  await db().query(
    `UPDATE financial_categories
     SET deleted_at = now(), deleted_by_user_id = $3, updated_at = now(), updated_by_user_id = $3
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, userId]
  );
}

export async function restoreCategory(businessId: string, id: string, userId: string, groupId: string): Promise<void> {
  await db().query(
    `UPDATE financial_categories
     SET deleted_at = NULL, deleted_by_user_id = NULL, group_id = $4, updated_at = now(), updated_by_user_id = $3
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, userId, groupId]
  );
}

export async function fetchCategoryUsage(businessId: string, id: string): Promise<CategoryUsage> {
  const result = await db().query<CategoryUsage>(
    `SELECT
       (SELECT count(*) FROM entry_series s
        WHERE s.business_id = $1
          AND s.kind = 'recurring'
          AND s.deleted_at IS NULL
          AND s.ended_on IS NULL
          AND s.end_date IS NULL
          AND s.occurrence_count IS NULL
          AND EXISTS (
            SELECT 1 FROM jsonb_array_elements(s.template->'items') item
            WHERE lower(item->>'category_id') = lower($2::text)
          ))::int AS recurring_count,
       (SELECT count(DISTINCT e.entry_group_id) FROM ledger_entries e
        WHERE e.business_id = $1 AND e.category_id = $2::uuid AND e.deleted_at IS NULL
          AND e.payment_date IS NULL AND e.approval_status <> 'rejected')::int AS open_count,
       (SELECT count(DISTINCT e.entry_group_id) FROM ledger_entries e
        WHERE e.business_id = $1 AND e.category_id = $2::uuid AND e.deleted_at IS NULL
          AND e.payment_date IS NOT NULL AND e.approval_status = 'pending')::int AS pending_count`,
    [businessId, id]
  );
  return result.rows[0];
}

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}
