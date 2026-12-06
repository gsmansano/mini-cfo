import { Context, Hono } from 'hono';
import { z } from 'zod';
import {
  fetchSavedCard,
  fetchSavedCards,
  insertSavedCard,
  lockSavedCard,
  setSavedCardDeleted,
  updateSavedCard,
} from '../db/saved_cards';
import { isUniqueViolation } from '../db/categories';
import { collapseSpaces } from '../core/finance/categories';
import { ownerOnly } from '../middleware/owner';
import { validateBody } from '../middleware/validate';
import { createError } from '../utils/errors';
import type { Failure } from './entry_checks';
import { versionOnlySchema, type VersionOnlyInput } from './categories.schema';
import {
  createSavedCardSchema,
  updateSavedCardSchema,
  type CreateSavedCardInput,
  type UpdateSavedCardInput,
} from './saved_cards.schema';

export const savedCardsRoute = new Hono();

const isId = (id: string | undefined): id is string => z.guid().safeParse(id).success;

const fail = (c: Context, failure: Failure) => c.json(failure.body, failure.status);

const cardNotFound = (): Failure => ({ status: 404, body: createError('NOT_FOUND', 'Card not found') });

const optionalText = (value: string | null | undefined) => (value ? collapseSpaces(value) : null);

async function withNameCheck(c: Context, write: () => Promise<Response>): Promise<Response> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail(c, {
        status: 409,
        body: createError('CONFLICT', 'A card with this nickname already exists', {
          field: 'nickname',
          reason: 'name_taken',
        }),
      });
    }
    throw error;
  }
}

async function lockCard(
  businessId: string,
  id: string | undefined,
  version: string,
  deleted: boolean
): Promise<{ ok: true; id: string } | { ok: false; failure: Failure }> {
  const locked = isId(id) ? await lockSavedCard(businessId, id, version) : null;
  if (!locked || (locked.row.deleted_at !== null) !== deleted) {
    return { ok: false, failure: cardNotFound() };
  }
  if (!locked.versionMatches) {
    return {
      ok: false,
      failure: {
        status: 409,
        body: createError('CONFLICT', 'Card changed since it was loaded', {
          reason: 'changed',
          updated_at: locked.row.updated_at,
        }),
      },
    };
  }
  return { ok: true, id: locked.row.id };
}

async function respondWithCard(c: Context, id: string, status: 200 | 201 = 200) {
  const card = await fetchSavedCard(c.get('user').businessId, id);
  return card ? c.json(card, status) : fail(c, cardNotFound());
}

savedCardsRoute.get('/', async (c) => {
  const user = c.get('user');
  const cards = await fetchSavedCards(user.businessId);
  const live = cards.filter((card) => card.deleted_at === null);
  return c.json({
    cards: live,
    deleted: user.role === 'owner' ? cards.filter((card) => card.deleted_at !== null) : [],
  });
});

savedCardsRoute.post('/', ownerOnly, validateBody(createSavedCardSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as CreateSavedCardInput;
  return withNameCheck(c, async () => {
    const id = await insertSavedCard(user.businessId, user.userId, {
      nickname: collapseSpaces(input.nickname),
      bank: optionalText(input.bank),
      brand: optionalText(input.brand),
      kind: input.kind,
    });
    return respondWithCard(c, id, 201);
  });
});

savedCardsRoute.patch('/:id', ownerOnly, validateBody(updateSavedCardSchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as UpdateSavedCardInput;
  const locked = await lockCard(user.businessId, c.req.param('id'), input.updated_at, false);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  return withNameCheck(c, async () => {
    await updateSavedCard(user.businessId, locked.id, user.userId, {
      nickname: collapseSpaces(input.nickname),
      bank: optionalText(input.bank),
      brand: optionalText(input.brand),
    });
    return respondWithCard(c, locked.id);
  });
});

savedCardsRoute.delete('/:id', ownerOnly, validateBody(versionOnlySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as VersionOnlyInput;
  const locked = await lockCard(user.businessId, c.req.param('id'), input.updated_at, false);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  await setSavedCardDeleted(user.businessId, locked.id, user.userId, true);
  return c.json({ id: locked.id, deleted: true });
});

savedCardsRoute.post('/:id/restore', ownerOnly, validateBody(versionOnlySchema), async (c) => {
  const user = c.get('user');
  const input = c.get('validatedBody') as VersionOnlyInput;
  const locked = await lockCard(user.businessId, c.req.param('id'), input.updated_at, true);
  if (!locked.ok) {
    return fail(c, locked.failure);
  }
  return withNameCheck(c, async () => {
    await setSavedCardDeleted(user.businessId, locked.id, user.userId, false);
    return respondWithCard(c, locked.id);
  });
});
