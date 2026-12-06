import { db } from './client';
import type { CardKind } from '../core/finance/card_fees';

export type SavedCardView = {
  id: string;
  nickname: string;
  bank: string | null;
  brand: string | null;
  kind: CardKind;
  updated_at: Date;
  deleted_at: Date | null;
};

const CARD_COLUMNS = `id, nickname, bank, brand, kind, updated_at, deleted_at`;

export async function fetchSavedCards(businessId: string): Promise<SavedCardView[]> {
  const result = await db().query<SavedCardView>(
    `SELECT ${CARD_COLUMNS} FROM saved_cards
     WHERE business_id = $1
     ORDER BY (deleted_at IS NOT NULL), lower(nickname), id`,
    [businessId]
  );
  return result.rows;
}

export async function fetchSavedCard(businessId: string, id: string): Promise<SavedCardView | null> {
  const result = await db().query<SavedCardView>(
    `SELECT ${CARD_COLUMNS} FROM saved_cards WHERE business_id = $1 AND id = $2`,
    [businessId, id]
  );
  return result.rows[0] ?? null;
}

export async function fetchUsableCardKinds(
  businessId: string,
  ids: string[],
  keptIds: string[] = []
): Promise<Map<string, CardKind>> {
  if (ids.length === 0) return new Map();
  const result = await db().query<{ id: string; kind: CardKind }>(
    `SELECT id, kind FROM saved_cards
     WHERE business_id = $1 AND id = ANY($2::uuid[])
       AND (deleted_at IS NULL OR id = ANY($3::uuid[]))`,
    [businessId, ids, keptIds]
  );
  return new Map(result.rows.map((row) => [row.id.toLowerCase(), row.kind]));
}

export type SavedCardInput = { nickname: string; bank: string | null; brand: string | null };

export async function insertSavedCard(
  businessId: string,
  userId: string,
  input: SavedCardInput & { kind: CardKind }
): Promise<string> {
  const result = await db().query<{ id: string }>(
    `INSERT INTO saved_cards (business_id, nickname, bank, brand, kind, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [businessId, input.nickname, input.bank, input.brand, input.kind, userId]
  );
  return result.rows[0].id;
}

export type LockedSavedCard = { row: SavedCardView; versionMatches: boolean };

export async function lockSavedCard(businessId: string, id: string, version: string): Promise<LockedSavedCard | null> {
  const result = await db().query<SavedCardView & { version_matches: boolean }>(
    `SELECT ${CARD_COLUMNS}, date_trunc('milliseconds', updated_at) = $3::timestamptz AS version_matches
     FROM saved_cards
     WHERE business_id = $1 AND id = $2
     FOR UPDATE`,
    [businessId, id, version]
  );
  const row = result.rows[0];
  if (!row) return null;
  const { version_matches, ...card } = row;
  return { row: card, versionMatches: version_matches };
}

export async function updateSavedCard(businessId: string, id: string, userId: string, input: SavedCardInput): Promise<void> {
  await db().query(
    `UPDATE saved_cards
     SET nickname = $3, bank = $4, brand = $5, updated_by_user_id = $6, updated_at = NOW()
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, input.nickname, input.bank, input.brand, userId]
  );
}

export async function setSavedCardDeleted(businessId: string, id: string, userId: string, deleted: boolean): Promise<void> {
  await db().query(
    `UPDATE saved_cards
     SET deleted_at = CASE WHEN $4 THEN NOW() END,
         deleted_by_user_id = CASE WHEN $4 THEN $3::uuid END,
         updated_by_user_id = $3, updated_at = NOW()
     WHERE business_id = $1 AND id = $2`,
    [businessId, id, userId, deleted]
  );
}
