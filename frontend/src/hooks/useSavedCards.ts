"use client";

import { useCallback } from 'react';
import type { CardKind, SavedCard, SavedCardList } from '@/lib/cardFees';
import { useApi } from '@/state/session';
import { useApiQuery } from './useApiQuery';

export interface SavedCardChange {
  nickname: string;
  bank: string | null;
  brand: string | null;
}

type Method = 'POST' | 'PATCH' | 'DELETE';

export function useSavedCards() {
  const request = useApi();
  const { data, error, refetch } = useApiQuery<SavedCardList>('/saved-cards');

  const send = useCallback(
    async (method: Method, path: string, body: unknown) => {
      try {
        await request<unknown>(path, { method, body });
      } finally {
        await refetch();
      }
    },
    [request, refetch],
  );

  const createCard = useCallback(
    (change: SavedCardChange & { kind: CardKind }) => send('POST', '/saved-cards', change),
    [send],
  );

  const updateCard = useCallback(
    (card: SavedCard, change: SavedCardChange) =>
      send('PATCH', `/saved-cards/${encodeURIComponent(card.id)}`, { ...change, updated_at: card.updated_at }),
    [send],
  );

  const deleteCard = useCallback(
    (card: SavedCard) => send('DELETE', `/saved-cards/${encodeURIComponent(card.id)}`, { updated_at: card.updated_at }),
    [send],
  );

  const restoreCard = useCallback(
    (card: SavedCard) => send('POST', `/saved-cards/${encodeURIComponent(card.id)}/restore`, { updated_at: card.updated_at }),
    [send],
  );

  return { list: data, error, refetch, createCard, updateCard, deleteCard, restoreCard };
}
