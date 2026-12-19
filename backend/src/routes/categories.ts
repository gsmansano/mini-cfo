import { Context, Hono } from 'hono';
import {
  fetchCategories,
  fetchCategory,
  fetchCategoryUsage,
  fetchGroup,
  fetchLiveGroups,
  fetchManagedCategories,
  insertCategory,
  isUniqueViolation,
  lockCategory,
  restoreCategory,
  shareLiveGroup,
  softDeleteCategory,
  updateCategory,
} from '../db/categories';
import { collapseSpaces, isCategoryInUse, resolveCategoryExpenseType, type Direction } from '../core/finance/categories';
import { isPersonalGroup } from '../core/finance/personal';
import { ownerOnly } from '../middleware/owner';
import { isId } from '../utils/ids';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import { type Checked, fail, type Failure } from '../utils/failure';
import {
  createCategorySchema,
  restoreCategorySchema,
  updateCategorySchema,
  versionOnlySchema,
  type CreateCategoryInput,
  type RestoreCategoryInput,
  type UpdateCategoryInput,
  type VersionOnlyInput,
} from './categories.schema';

export const categoriesRoute = new Hono();


const categoryNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Category not found') });
const groupNotFound = (): Failure => ({
  status: 400,
  body: createError('VALIDATION_ERROR', 'Group not found', { field: 'group_id', reason: 'group_not_found' }),
});
const otherKindGroup = (): Failure => ({
  status: 400,
  body: createError('VALIDATION_ERROR', 'The group holds the other kind of category', {
    field: 'group_id',
    reason: 'group_kind',
  }),
});
const nameTaken = (): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'A category with this name already exists', { field: 'name', reason: 'name_taken' }),
});
const personalSwap = (): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'A category cannot move into or out of the personal group', {
    field: 'group_id',
    reason: 'personal_group',
  }),
});
const changed = (updatedAt: Date): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'Category changed since it was loaded', { reason: 'changed', updated_at: updatedAt }),
});


async function checkGroup(
  businessId: string,
  groupId: string,
  direction?: Direction
): Promise<Checked<{ direction: Direction; personal: boolean }>> {
  const group = await shareLiveGroup(businessId, groupId);
  if (!group) {
    return { ok: false, failure: groupNotFound() };
  }
  if (direction && group.direction !== direction) {
    return { ok: false, failure: otherKindGroup() };
  }
  return { ok: true, direction: group.direction, personal: isPersonalGroup(group) };
}

async function staysOnItsSide(businessId: string, fromGroupId: string, toGroupId: string, toPersonal: boolean) {
  if (fromGroupId.toLowerCase() === toGroupId.toLowerCase()) {
    return true;
  }
  const from = await fetchGroup(businessId, fromGroupId);
  return from !== null && isPersonalGroup(from) === toPersonal;
}

function expenseTypeFailure(reason: 'missing' | 'not_allowed'): Failure {
  const message = reason === 'missing' ? 'Expense categories need a type' : 'Income categories carry no type';
  return { status: 400, body: createError('VALIDATION_ERROR', message, { field: 'expense_type', reason }) };
}

function withPersonal<T extends { group_name: string; direction: Direction }>(category: T): T & { personal: boolean } {
  return { ...category, personal: isPersonalGroup({ name: category.group_name, direction: category.direction }) };
}

async function respondWithCategory(c: Context, businessId: string, id: string, status: 200 | 201 = 200) {
  const category = await fetchCategory(businessId, id);
  return category ? c.json(withPersonal(category), status) : fail(c, categoryNotFound());
}

async function withNameCheck(c: Context, write: () => Promise<Response>): Promise<Response> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail(c, nameTaken());
    }
    throw error;
  }
}

categoriesRoute.get('/', async (c) => {
  return c.json((await fetchCategories(c.get('user').businessId)).map(withPersonal));
});

categoriesRoute.get('/manage', ownerOnly, async (c) => {
  const businessId = c.get('user').businessId;
  const [groups, categories] = await Promise.all([fetchLiveGroups(businessId), fetchManagedCategories(businessId)]);
  const live = categories.filter((category) => category.deleted_at === null);
  return c.json({
    groups: groups.map((group) => ({
      ...group,
      personal: isPersonalGroup(group),
      categories: live
        .filter((category) => category.group_id === group.id)
        .map(({ deleted_at, group_deleted, ...category }) => withPersonal(category)),
    })),
    deleted: categories.filter((category) => category.deleted_at !== null).map(withPersonal),
  });
});

categoriesRoute.post('/', ownerOnly, validateBody(createCategorySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as CreateCategoryInput;

  const group = await checkGroup(user.businessId, input.group_id);
  if (!group.ok) {
    return fail(c, group.failure);
  }
  const expenseType = resolveCategoryExpenseType(group.direction, input.expense_type);
  if (!expenseType.ok) {
    return fail(c, expenseTypeFailure(expenseType.reason));
  }

  return withNameCheck(c, async () => {
    const id = await insertCategory({
      businessId: user.businessId,
      userId: user.userId,
      name: collapseSpaces(input.name),
      direction: group.direction,
      groupId: input.group_id,
      expenseType: expenseType.value,
    });
    return respondWithCategory(c, user.businessId, id, 201);
  });
});

categoriesRoute.patch('/:id', ownerOnly, validateBody(updateCategorySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as UpdateCategoryInput;
  const id = c.req.param('id');

  const locked = isId(id) ? await lockCategory(user.businessId, id, input.updated_at) : null;
  if (!locked || locked.row.deleted_at) {
    return fail(c, categoryNotFound());
  }
  if (!locked.versionMatches) {
    return fail(c, changed(locked.row.updated_at));
  }
  const group = await checkGroup(user.businessId, input.group_id, locked.row.direction);
  if (!group.ok) {
    return fail(c, group.failure);
  }
  if (!(await staysOnItsSide(user.businessId, locked.row.group_id, input.group_id, group.personal))) {
    return fail(c, personalSwap());
  }
  const expenseType = resolveCategoryExpenseType(locked.row.direction, input.expense_type, locked.row.expense_type);
  if (!expenseType.ok) {
    return fail(c, expenseTypeFailure(expenseType.reason));
  }

  return withNameCheck(c, async () => {
    await updateCategory(user.businessId, locked.row.id, user.userId, {
      name: collapseSpaces(input.name),
      groupId: input.group_id,
      expenseType: expenseType.value,
    });
    return respondWithCategory(c, user.businessId, locked.row.id);
  });
});

categoriesRoute.delete('/:id', ownerOnly, validateBody(versionOnlySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as VersionOnlyInput;
  const id = c.req.param('id');

  const locked = isId(id) ? await lockCategory(user.businessId, id, input.updated_at) : null;
  if (!locked || locked.row.deleted_at) {
    return fail(c, categoryNotFound());
  }
  if (!locked.versionMatches) {
    return fail(c, changed(locked.row.updated_at));
  }
  const usage = await fetchCategoryUsage(user.businessId, locked.row.id);
  if (isCategoryInUse(usage)) {
    return fail(c, {
      status: 409,
      body: createError('CONFLICT', 'Category is still in use', { reason: 'in_use', ...usage }),
    });
  }

  await softDeleteCategory(user.businessId, locked.row.id, user.userId);
  return c.json({ id: locked.row.id, deleted: true });
});

categoriesRoute.post('/:id/restore', ownerOnly, validateBody(restoreCategorySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as RestoreCategoryInput;
  const id = c.req.param('id');

  const locked = isId(id) ? await lockCategory(user.businessId, id, input.updated_at) : null;
  if (!locked || !locked.row.deleted_at) {
    return fail(c, categoryNotFound());
  }
  if (!locked.versionMatches) {
    return fail(c, changed(locked.row.updated_at));
  }
  const groupId = input.group_id ?? locked.row.group_id;
  const group = await checkGroup(user.businessId, groupId, locked.row.direction);
  if (!group.ok) {
    if (!input.group_id) {
      return fail(c, {
        status: 409,
        body: createError('CONFLICT', 'The category group was deleted; choose another group', {
          field: 'group_id',
          reason: 'group_deleted',
        }),
      });
    }
    return fail(c, group.failure);
  }
  if (!(await staysOnItsSide(user.businessId, locked.row.group_id, groupId, group.personal))) {
    return fail(c, personalSwap());
  }

  return withNameCheck(c, async () => {
    await restoreCategory(user.businessId, locked.row.id, user.userId, groupId);
    return respondWithCategory(c, user.businessId, locked.row.id);
  });
});
