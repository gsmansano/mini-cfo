import type { Pool } from 'pg';

export type TestCategory = {
  id?: string;
  businessId: string;
  name: string;
  direction: string;
  group: string;
  createdBy: string;
  expenseType?: string | null;
  approvalStatus?: string;
};

export async function insertTestGroup(admin: Pool, businessId: string, name: string, direction: string, createdBy: string) {
  const { rows } = await admin.query<{ id: string }>(
    `INSERT INTO category_groups (business_id, name, direction, created_by_user_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (business_id, direction, app.normalize_name(name)) WHERE deleted_at IS NULL
     DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [businessId, name, direction, createdBy]
  );
  return rows[0].id;
}

export async function insertTestCategory(admin: Pool, category: TestCategory) {
  const groupDirection = category.direction === 'outflow' ? 'outflow' : 'inflow';
  const groupId = await insertTestGroup(admin, category.businessId, category.group, groupDirection, category.createdBy);
  const expenseType =
    category.expenseType !== undefined ? category.expenseType : category.direction === 'outflow' ? 'variable' : null;
  const { rows } = await admin.query<{ id: string }>(
    `INSERT INTO financial_categories (id, business_id, name, direction, group_id, created_by_user_id, approval_status, expense_type)
     VALUES (coalesce($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      category.id ?? null,
      category.businessId,
      category.name,
      category.direction,
      groupId,
      category.createdBy,
      category.approvalStatus ?? 'approved',
      expenseType,
    ]
  );
  return rows[0].id;
}

export async function deleteTestCategories(admin: Pool, businessIds: string[]) {
  await admin.query(`DELETE FROM financial_categories WHERE business_id = ANY($1)`, [businessIds]);
  await admin.query(`DELETE FROM category_groups WHERE business_id = ANY($1)`, [businessIds]);
}
