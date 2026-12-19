import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';

vi.mock('../db/categories', () => ({
  fetchCategories: vi.fn(),
  fetchCategory: vi.fn(),
  fetchCategoryUsage: vi.fn(),
  fetchGroup: vi.fn(),
  fetchLiveGroups: vi.fn(),
  fetchManagedCategories: vi.fn(),
  insertCategory: vi.fn(),
  insertGroup: vi.fn(),
  lockCategory: vi.fn(),
  lockGroup: vi.fn(),
  renameGroup: vi.fn(),
  restoreCategory: vi.fn(),
  shareLiveGroup: vi.fn(),
  softDeleteCategory: vi.fn(),
  softDeleteGroup: vi.fn(),
  countLiveCategories: vi.fn(),
  updateCategory: vi.fn(),
  isUniqueViolation: (error: { code?: string }) => error?.code === '23505',
}));

import {
  countLiveCategories,
  fetchCategory,
  fetchCategoryUsage,
  fetchGroup,
  fetchLiveGroups,
  fetchManagedCategories,
  insertCategory,
  insertGroup,
  lockCategory,
  lockGroup,
  renameGroup,
  restoreCategory,
  shareLiveGroup,
  softDeleteCategory,
  softDeleteGroup,
  updateCategory,
} from '../db/categories';
import { categoriesRoute } from './categories';
import { categoryGroupsRoute } from './category_groups';

const BUSINESS_ID = '00000000-0000-0000-0000-000000000001';
const OWNER_ID = '22222222-bbbb-2222-bbbb-222222222222';
const CATEGORY_ID = 'c0000000-0000-4000-8000-000000000001';
const GROUP_ID = 'a0000000-0000-4000-8000-000000000001';
const OTHER_GROUP_ID = 'a0000000-0000-4000-8000-000000000002';
const VERSION = '2026-12-05T10:00:00.000Z';
const UPDATED = new Date(VERSION);

function call(method: string, path: string, body?: unknown, role = 'owner') {
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('user', { userId: OWNER_ID, role, businessId: BUSINESS_ID });
    await next();
  });
  app.route('/categories', categoriesRoute);
  app.route('/category-groups', categoryGroupsRoute);
  return app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const view = {
  id: CATEGORY_ID,
  name: 'Energia',
  direction: 'outflow',
  group_id: GROUP_ID,
  group_name: 'Contas',
  expense_type: 'fixed',
  updated_at: UPDATED,
};

const lockedCategory = (overrides: Record<string, unknown> = {}) => ({
  row: {
    id: CATEGORY_ID,
    name: 'Energia',
    direction: 'outflow',
    group_id: GROUP_ID,
    expense_type: 'fixed',
    deleted_at: null,
    updated_at: UPDATED,
    ...overrides,
  },
  versionMatches: true,
});

const noUsage = { recurring_count: 0, open_count: 0, pending_count: 0 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchCategory).mockResolvedValue(view as never);
  vi.mocked(insertCategory).mockResolvedValue(CATEGORY_ID);
  vi.mocked(shareLiveGroup).mockResolvedValue({ id: GROUP_ID, name: 'Contas', direction: 'outflow' });
  vi.mocked(lockCategory).mockResolvedValue(lockedCategory() as never);
  vi.mocked(fetchGroup).mockResolvedValue({ id: GROUP_ID, name: 'Contas', direction: 'outflow', updated_at: UPDATED });
  vi.mocked(fetchCategoryUsage).mockResolvedValue(noUsage);
});

describe('roles', () => {
  it('lets staff read the picker list but nothing else', async () => {
    const write = { name: 'Água', group_id: GROUP_ID, expense_type: 'fixed' };
    expect((await call('GET', '/categories/manage', undefined, 'staff')).status).toBe(403);
    expect((await call('POST', '/categories', write, 'staff')).status).toBe(403);
    expect((await call('PATCH', `/categories/${CATEGORY_ID}`, { ...write, updated_at: VERSION }, 'staff')).status).toBe(403);
    expect((await call('DELETE', `/categories/${CATEGORY_ID}`, { updated_at: VERSION }, 'staff')).status).toBe(403);
    expect((await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION }, 'staff')).status).toBe(403);
    expect((await call('POST', '/category-groups', { name: 'X', direction: 'inflow' }, 'staff')).status).toBe(403);
    expect(insertCategory).not.toHaveBeenCalled();
    expect(insertGroup).not.toHaveBeenCalled();
  });
});

describe('GET /categories/manage', () => {
  it('nests live categories under their groups and lists deleted ones apart', async () => {
    vi.mocked(fetchLiveGroups).mockResolvedValue([
      { id: GROUP_ID, name: 'Contas', direction: 'outflow', updated_at: UPDATED },
      { id: OTHER_GROUP_ID, name: 'Vazio', direction: 'outflow', updated_at: UPDATED },
    ]);
    vi.mocked(fetchManagedCategories).mockResolvedValue([
      { ...view, deleted_at: null, group_deleted: false },
      { ...view, id: 'c2', name: 'Telefone', deleted_at: UPDATED, group_deleted: false },
    ] as never);
    const response = await call('GET', '/categories/manage');
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.groups[0].categories.map((c: { name: string }) => c.name)).toEqual(['Energia']);
    expect(body.groups[0].categories[0]).not.toHaveProperty('deleted_at');
    expect(body.groups[1].categories).toEqual([]);
    expect(body.deleted.map((c: { name: string }) => c.name)).toEqual(['Telefone']);
  });

  it('marks the personal group and its categories', async () => {
    vi.mocked(fetchLiveGroups).mockResolvedValue([
      { id: GROUP_ID, name: 'Pessoal', direction: 'outflow', updated_at: UPDATED },
      { id: OTHER_GROUP_ID, name: 'Pessoal', direction: 'inflow', updated_at: UPDATED },
    ]);
    vi.mocked(fetchManagedCategories).mockResolvedValue([
      { ...view, group_name: 'Pessoal', deleted_at: null, group_deleted: false },
    ] as never);
    const body = await (await call('GET', '/categories/manage')).json();
    expect(body.groups.map((g: { personal: boolean }) => g.personal)).toEqual([true, false]);
    expect(body.groups[0].categories[0].personal).toBe(true);
  });
});

describe('POST /categories', () => {
  it('creates an expense category with the group kind and a trimmed name', async () => {
    const response = await call('POST', '/categories', { name: '  Água   e esgoto ', group_id: GROUP_ID, expense_type: 'fixed' });
    expect(response.status).toBe(201);
    expect(insertCategory).toHaveBeenCalledWith({
      businessId: BUSINESS_ID,
      userId: OWNER_ID,
      name: 'Água e esgoto',
      direction: 'outflow',
      groupId: GROUP_ID,
      expenseType: 'fixed',
    });
  });

  it('requires a type on expenses and refuses one on income', async () => {
    const missing = await call('POST', '/categories', { name: 'Água', group_id: GROUP_ID });
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.details.reason).toBe('missing');

    vi.mocked(shareLiveGroup).mockResolvedValue({ id: GROUP_ID, name: 'Contas', direction: 'inflow' });
    const notAllowed = await call('POST', '/categories', { name: 'Consulta', group_id: GROUP_ID, expense_type: 'fixed' });
    expect(notAllowed.status).toBe(400);
    expect((await notAllowed.json()).error.details.reason).toBe('not_allowed');
    expect(insertCategory).not.toHaveBeenCalled();
  });

  it('refuses a missing or deleted group', async () => {
    vi.mocked(shareLiveGroup).mockResolvedValue(null);
    const response = await call('POST', '/categories', { name: 'Água', group_id: GROUP_ID, expense_type: 'fixed' });
    expect(response.status).toBe(400);
    expect((await response.json()).error.details.reason).toBe('group_not_found');
  });

  it('answers 409 when the name is taken', async () => {
    vi.mocked(insertCategory).mockRejectedValue(Object.assign(new Error('duplicate'), { code: '23505' }));
    const response = await call('POST', '/categories', { name: 'Energia', group_id: GROUP_ID, expense_type: 'fixed' });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatchObject({ code: 'CONFLICT', details: { reason: 'name_taken' } });
  });

  it('refuses unknown fields, a blank name and a direction', async () => {
    expect((await call('POST', '/categories', { name: '   ', group_id: GROUP_ID, expense_type: 'fixed' })).status).toBe(400);
    expect(
      (await call('POST', '/categories', { name: 'X', group_id: GROUP_ID, expense_type: 'fixed', direction: 'inflow' })).status
    ).toBe(400);
    expect((await call('POST', '/categories', { name: 'X'.repeat(61), group_id: GROUP_ID, expense_type: 'fixed' })).status).toBe(400);
  });
});

describe('PATCH /categories/:id', () => {
  const edit = { name: 'Luz', group_id: OTHER_GROUP_ID, updated_at: VERSION };

  it('renames, moves and keeps the type when none is sent', async () => {
    const response = await call('PATCH', `/categories/${CATEGORY_ID}`, edit);
    expect(response.status).toBe(200);
    expect(shareLiveGroup).toHaveBeenCalledWith(BUSINESS_ID, OTHER_GROUP_ID);
    expect(updateCategory).toHaveBeenCalledWith(BUSINESS_ID, CATEGORY_ID, OWNER_ID, {
      name: 'Luz',
      groupId: OTHER_GROUP_ID,
      expenseType: 'fixed',
    });
  });

  it('refuses a group of the other kind', async () => {
    vi.mocked(shareLiveGroup).mockResolvedValue({ id: OTHER_GROUP_ID, name: 'Contas', direction: 'inflow' });
    const response = await call('PATCH', `/categories/${CATEGORY_ID}`, edit);
    expect(response.status).toBe(400);
    expect((await response.json()).error.details.reason).toBe('group_kind');
    expect(updateCategory).not.toHaveBeenCalled();
  });

  it('answers 409 on a stale version and 404 on a deleted or unknown category', async () => {
    vi.mocked(lockCategory).mockResolvedValue({ ...lockedCategory(), versionMatches: false } as never);
    expect((await call('PATCH', `/categories/${CATEGORY_ID}`, edit)).status).toBe(409);

    vi.mocked(lockCategory).mockResolvedValue(lockedCategory({ deleted_at: UPDATED }) as never);
    expect((await call('PATCH', `/categories/${CATEGORY_ID}`, edit)).status).toBe(404);

    vi.mocked(lockCategory).mockResolvedValue(null);
    expect((await call('PATCH', `/categories/${CATEGORY_ID}`, edit)).status).toBe(404);
    expect((await call('PATCH', '/categories/not-an-id', edit)).status).toBe(404);
    expect(updateCategory).not.toHaveBeenCalled();
  });
});

describe('DELETE /categories/:id', () => {
  it('soft-deletes a category nothing open uses', async () => {
    const response = await call('DELETE', `/categories/${CATEGORY_ID}`, { updated_at: VERSION });
    expect(response.status).toBe(200);
    expect(softDeleteCategory).toHaveBeenCalledWith(BUSINESS_ID, CATEGORY_ID, OWNER_ID);
  });

  it('refuses with the counts while something still uses it', async () => {
    vi.mocked(fetchCategoryUsage).mockResolvedValue({ recurring_count: 1, open_count: 3, pending_count: 0 });
    const response = await call('DELETE', `/categories/${CATEGORY_ID}`, { updated_at: VERSION });
    expect(response.status).toBe(409);
    expect((await response.json()).error.details).toEqual({
      reason: 'in_use',
      recurring_count: 1,
      open_count: 3,
      pending_count: 0,
    });
    expect(softDeleteCategory).not.toHaveBeenCalled();
  });
});

describe('the personal group boundary', () => {
  const pessoal = (id: string) => ({ id, name: 'Pessoal', direction: 'outflow' as const });
  const contas = (id: string) => ({ id, name: 'Contas', direction: 'outflow' as const });
  const move = { name: 'Luz', group_id: OTHER_GROUP_ID, updated_at: VERSION };

  async function expectPersonalRefusal(response: Response) {
    expect(response.status).toBe(409);
    expect((await response.json()).error.details).toEqual({ field: 'group_id', reason: 'personal_group' });
  }

  it('refuses to move a category into the personal group', async () => {
    vi.mocked(shareLiveGroup).mockResolvedValue(pessoal(OTHER_GROUP_ID));
    vi.mocked(fetchGroup).mockResolvedValue({ ...contas(GROUP_ID), updated_at: UPDATED });
    await expectPersonalRefusal(await call('PATCH', `/categories/${CATEGORY_ID}`, move));
    expect(updateCategory).not.toHaveBeenCalled();
  });

  it('refuses to move a personal category out', async () => {
    vi.mocked(shareLiveGroup).mockResolvedValue(contas(OTHER_GROUP_ID));
    vi.mocked(fetchGroup).mockResolvedValue({ ...pessoal(GROUP_ID), updated_at: UPDATED });
    await expectPersonalRefusal(await call('PATCH', `/categories/${CATEGORY_ID}`, move));
    expect(updateCategory).not.toHaveBeenCalled();
  });

  it('lets a personal category be renamed in place', async () => {
    vi.mocked(shareLiveGroup).mockResolvedValue(pessoal(GROUP_ID));
    const response = await call('PATCH', `/categories/${CATEGORY_ID}`, { ...move, group_id: GROUP_ID });
    expect(response.status).toBe(200);
    expect(fetchGroup).not.toHaveBeenCalled();
  });

  it('refuses to restore a category into a group on the other side', async () => {
    vi.mocked(lockCategory).mockResolvedValue(lockedCategory({ deleted_at: UPDATED }) as never);
    vi.mocked(shareLiveGroup).mockResolvedValue(pessoal(OTHER_GROUP_ID));
    vi.mocked(fetchGroup).mockResolvedValue({ ...contas(GROUP_ID), updated_at: UPDATED });
    await expectPersonalRefusal(
      await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION, group_id: OTHER_GROUP_ID })
    );
    expect(restoreCategory).not.toHaveBeenCalled();
  });
});

describe('POST /categories/:id/restore', () => {
  beforeEach(() => {
    vi.mocked(lockCategory).mockResolvedValue(lockedCategory({ deleted_at: UPDATED }) as never);
  });

  it('restores into its own group', async () => {
    const response = await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION });
    expect(response.status).toBe(200);
    expect(restoreCategory).toHaveBeenCalledWith(BUSINESS_ID, CATEGORY_ID, OWNER_ID, GROUP_ID);
  });

  it('asks for a group when its own was deleted, then restores into the chosen one', async () => {
    vi.mocked(shareLiveGroup).mockResolvedValueOnce(null);
    const refused = await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION });
    expect(refused.status).toBe(409);
    expect((await refused.json()).error.details.reason).toBe('group_deleted');

    const response = await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION, group_id: OTHER_GROUP_ID });
    expect(response.status).toBe(200);
    expect(restoreCategory).toHaveBeenCalledWith(BUSINESS_ID, CATEGORY_ID, OWNER_ID, OTHER_GROUP_ID);
  });

  it('answers 404 for a live category and 409 when the name was reused', async () => {
    vi.mocked(lockCategory).mockResolvedValueOnce(lockedCategory() as never);
    expect((await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION })).status).toBe(404);

    vi.mocked(restoreCategory).mockRejectedValue(Object.assign(new Error('duplicate'), { code: '23505' }));
    const response = await call('POST', `/categories/${CATEGORY_ID}/restore`, { updated_at: VERSION });
    expect(response.status).toBe(409);
    expect((await response.json()).error.details.reason).toBe('name_taken');
  });
});

describe('/category-groups', () => {
  const lockedGroup = (overrides: Record<string, unknown> = {}) => ({
    row: { id: GROUP_ID, name: 'Contas', direction: 'outflow', deleted_at: null, updated_at: UPDATED, ...overrides },
    versionMatches: true,
  });

  beforeEach(() => {
    vi.mocked(insertGroup).mockResolvedValue(GROUP_ID);
    vi.mocked(fetchGroup).mockResolvedValue({ id: GROUP_ID, name: 'Contas', direction: 'outflow', updated_at: UPDATED });
    vi.mocked(lockGroup).mockResolvedValue(lockedGroup() as never);
    vi.mocked(countLiveCategories).mockResolvedValue(0);
  });

  it('creates a group of one kind', async () => {
    const response = await call('POST', '/category-groups', { name: ' Contas  da casa ', direction: 'outflow' });
    expect(response.status).toBe(201);
    expect(insertGroup).toHaveBeenCalledWith({ businessId: BUSINESS_ID, userId: OWNER_ID, name: 'Contas da casa', direction: 'outflow' });
    expect((await call('POST', '/category-groups', { name: 'X', direction: 'both' })).status).toBe(400);
  });

  it('answers 409 on a taken name', async () => {
    vi.mocked(insertGroup).mockRejectedValue(Object.assign(new Error('duplicate'), { code: '23505' }));
    const response = await call('POST', '/category-groups', { name: 'Contas', direction: 'outflow' });
    expect(response.status).toBe(409);
    expect((await response.json()).error.details.reason).toBe('name_taken');
  });

  it('renames with a version check and never changes the kind', async () => {
    expect((await call('PATCH', `/category-groups/${GROUP_ID}`, { name: 'Casa', updated_at: VERSION })).status).toBe(200);
    expect(
      (await call('PATCH', `/category-groups/${GROUP_ID}`, { name: 'Casa', direction: 'inflow', updated_at: VERSION })).status
    ).toBe(400);
    vi.mocked(lockGroup).mockResolvedValue({ ...lockedGroup(), versionMatches: false } as never);
    expect((await call('PATCH', `/category-groups/${GROUP_ID}`, { name: 'Casa', updated_at: VERSION })).status).toBe(409);
  });

  it('deletes only an empty group', async () => {
    vi.mocked(countLiveCategories).mockResolvedValueOnce(2);
    const refused = await call('DELETE', `/category-groups/${GROUP_ID}`, { updated_at: VERSION });
    expect(refused.status).toBe(409);
    expect((await refused.json()).error.details).toEqual({ reason: 'not_empty', category_count: 2 });
    expect(softDeleteGroup).not.toHaveBeenCalled();

    expect((await call('DELETE', `/category-groups/${GROUP_ID}`, { updated_at: VERSION })).status).toBe(200);
    expect(softDeleteGroup).toHaveBeenCalledWith(BUSINESS_ID, GROUP_ID, OWNER_ID);
  });

  it('never renames or deletes the personal group', async () => {
    vi.mocked(lockGroup).mockResolvedValue(lockedGroup({ name: 'Pessoal' }) as never);
    const rename = await call('PATCH', `/category-groups/${GROUP_ID}`, { name: 'Casa', updated_at: VERSION });
    expect(rename.status).toBe(409);
    expect((await rename.json()).error.details).toEqual({ reason: 'personal_group' });
    const remove = await call('DELETE', `/category-groups/${GROUP_ID}`, { updated_at: VERSION });
    expect(remove.status).toBe(409);
    expect(renameGroup).not.toHaveBeenCalled();
    expect(softDeleteGroup).not.toHaveBeenCalled();
  });

  it('refuses to give an expense group the personal name, but not an income group', async () => {
    const refused = await call('PATCH', `/category-groups/${GROUP_ID}`, { name: ' pessoal ', updated_at: VERSION });
    expect(refused.status).toBe(409);
    expect(renameGroup).not.toHaveBeenCalled();

    vi.mocked(lockGroup).mockResolvedValue(lockedGroup({ direction: 'inflow' }) as never);
    expect((await call('PATCH', `/category-groups/${GROUP_ID}`, { name: 'Pessoal', updated_at: VERSION })).status).toBe(200);
  });

  it('answers 404 for a deleted group', async () => {
    vi.mocked(lockGroup).mockResolvedValue(lockedGroup({ deleted_at: UPDATED }) as never);
    expect((await call('DELETE', `/category-groups/${GROUP_ID}`, { updated_at: VERSION })).status).toBe(404);
  });
});
