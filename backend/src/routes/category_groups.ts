import { Context, Hono } from 'hono';
import { z } from 'zod';
import {
  countLiveCategories,
  fetchGroup,
  insertGroup,
  isUniqueViolation,
  lockGroup,
  renameGroup,
  softDeleteGroup,
} from '../db/categories';
import { collapseSpaces } from '../core/finance/categories';
import { ownerOnly } from '../middleware/owner';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import type { Failure } from './entry_checks';
import {
  createGroupSchema,
  renameGroupSchema,
  versionOnlySchema,
  type CreateGroupInput,
  type RenameGroupInput,
  type VersionOnlyInput,
} from './categories.schema';

export const categoryGroupsRoute = new Hono();

categoryGroupsRoute.use('*', ownerOnly);

const isId = (id: string | undefined): id is string => z.guid().safeParse(id).success;

const groupNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Group not found') });
const nameTaken = (): Failure => ({
  status: 409,
  body: createError('CONFLICT', 'A group with this name already exists', { field: 'name', reason: 'name_taken' }),
});

const fail = (c: Context, failure: Failure) => c.json(failure.body, failure.status);

async function respondWithGroup(c: Context, businessId: string, id: string, status: 200 | 201 = 200) {
  const group = await fetchGroup(businessId, id);
  return group ? c.json(group, status) : fail(c, groupNotFound());
}

async function lockLiveGroup(c: Context, businessId: string, version: string) {
  const id = c.req.param('id');
  const locked = isId(id) ? await lockGroup(businessId, id, version) : null;
  if (!locked || locked.row.deleted_at) {
    return { ok: false as const, failure: groupNotFound() };
  }
  if (!locked.versionMatches) {
    return {
      ok: false as const,
      failure: {
        status: 409 as const,
        body: createError('CONFLICT', 'Group changed since it was loaded', {
          reason: 'changed',
          updated_at: locked.row.updated_at,
        }),
      },
    };
  }
  return { ok: true as const, id: locked.row.id };
}

categoryGroupsRoute.post('/', validateBody(createGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as CreateGroupInput;
  try {
    const id = await insertGroup({
      businessId: user.businessId,
      userId: user.userId,
      name: collapseSpaces(input.name),
      direction: input.direction,
    });
    return respondWithGroup(c, user.businessId, id, 201);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail(c, nameTaken());
    }
    throw error;
  }
});

categoryGroupsRoute.patch('/:id', validateBody(renameGroupSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as RenameGroupInput;
  const locked = await lockLiveGroup(c, user.businessId, input.updated_at);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  try {
    await renameGroup(user.businessId, locked.id, user.userId, collapseSpaces(input.name));
    return respondWithGroup(c, user.businessId, locked.id);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail(c, nameTaken());
    }
    throw error;
  }
});

categoryGroupsRoute.delete('/:id', validateBody(versionOnlySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as VersionOnlyInput;
  const locked = await lockLiveGroup(c, user.businessId, input.updated_at);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  const categoryCount = await countLiveCategories(user.businessId, locked.id);
  if (categoryCount > 0) {
    return fail(c, {
      status: 409,
      body: createError('CONFLICT', 'Move or delete the categories of this group first', {
        reason: 'not_empty',
        category_count: categoryCount,
      }),
    });
  }
  await softDeleteGroup(user.businessId, locked.id, user.userId);
  return c.json({ id: locked.id, deleted: true });
});
