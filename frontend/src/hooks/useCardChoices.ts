import { useMemo } from 'react';
import type { SelectGroup, SelectOption } from '@/design-system/Select';
import type { CardChoices } from '@/components/entry/PaymentLines';
import { useCardFeeOptions } from '@/hooks/useCardFees';
import { useSavedCards } from '@/hooks/useSavedCards';
import { cardLabel } from '@/lib/cardFees';
import { cardKindOf, type EntryGroupView } from '@/lib/entries';
import { cardFieldsFor, SAVED_CARD_PREFIX, type SavedCardOption } from '@/lib/entryForm';
import type { EntryType } from '@/lib/format';

export function useCardChoices(editing: EntryGroupView | null, entryType: EntryType) {
  const fees = useCardFeeOptions();
  const saved = useSavedCards().list;

  return useMemo(() => {
    const kept = editing?.payments ?? [];
    const live = (saved?.cards ?? []).map((card) => ({ id: card.id, nickname: card.nickname, kind: card.kind }));
    const liveIds = new Set(live.map((card) => card.id));
    const keptCards: SavedCardOption[] = [];
    for (const payment of kept) {
      if (!payment.saved_card_id || liveIds.has(payment.saved_card_id) || keptCards.some((card) => card.id === payment.saved_card_id)) continue;
      keptCards.push({
        id: payment.saved_card_id,
        nickname: `${payment.saved_card_nickname ?? 'Cartão'} (excluído)`,
        kind: cardKindOf(payment.payment_method) === 'debit' ? 'debit' : 'credit',
      });
    }
    const cardOptions = [...live, ...keptCards];
    const groups: SelectGroup[] =
      entryType === 'outflow' && cardOptions.length > 0
        ? [{ label: 'Meus cartões', options: cardOptions.map((card) => ({ value: `${SAVED_CARD_PREFIX}${card.id}`, label: cardLabel(card) })) }]
        : [];
    const tableOptions: SelectOption[] = (fees?.tables ?? []).map((table) => ({ value: table.id, label: table.name }));
    for (const payment of kept) {
      const id = payment.card_fee_table_id;
      if (!id || tableOptions.some((option) => option.value === id)) continue;
      tableOptions.push({ value: id, label: `${payment.card_fee_table_name ?? 'Tabela'} (excluída)` });
    }
    const mode = fees?.mode ?? null;
    const choices: CardChoices = {
      groups,
      fieldsFor: (line) => cardFieldsFor(line, entryType, mode),
      tableOptions,
      defaultTableId: fees?.default_fee_table_id ?? null,
    };
    return { choices, cardOptions };
  }, [editing, entryType, fees, saved]);
}
