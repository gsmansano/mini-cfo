"use client";

import { useCallback, useState } from 'react';
import { ApiError } from '@/lib/api';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { describeError } from '@/lib/errors';
import { formatDate, formatSignedMoney } from '@/lib/format';
import type { AuditedEntryView } from '@/lib/ledger';

export type Notice = { kind: 'success' | 'error'; text: string };

type LedgerMutations = {
  updateEntry: (entry: EntryGroupView, payload: EntryPayload) => Promise<unknown>;
  deleteEntry: (entry: EntryGroupView) => Promise<unknown>;
  markPaid: (entry: EntryGroupView, paymentDate: string) => Promise<unknown>;
};

const STALE_ENTRY = 'Este lançamento mudou enquanto você olhava. A lista foi atualizada.';

function isStale(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'CONFLICT' || error.code === 'NOT_FOUND');
}

export function useLedgerActions({ updateEntry, deleteEntry, markPaid }: LedgerMutations, onChanged?: () => Promise<void>) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const afterChange = useCallback(async () => {
    if (onChanged) await onChanged();
  }, [onChanged]);

  const handleUpdate = useCallback(
    async (entry: EntryGroupView, payload: EntryPayload) => {
      setNotice(null);
      try {
        await updateEntry(entry, payload);
        setEditingId(null);
        setNotice({ kind: 'success', text: 'Alterações salvas.' });
      } catch (cause) {
        if (!isStale(cause)) throw cause;
        setEditingId(null);
        setNotice({ kind: 'error', text: STALE_ENTRY });
      } finally {
        await afterChange();
      }
    },
    [updateEntry, afterChange],
  );

  const handleDelete = useCallback(
    async (entry: AuditedEntryView) => {
      setNotice(null);
      try {
        await deleteEntry(entry);
        setNotice({ kind: 'success', text: `Excluído: ${formatSignedMoney(entry.total, entry.entry_type)} · ${entry.description}.` });
      } catch (cause) {
        setNotice({ kind: 'error', text: isStale(cause) ? STALE_ENTRY : describeError(cause) });
      } finally {
        await afterChange();
      }
    },
    [deleteEntry, afterChange],
  );

  const handleMarkPaid = useCallback(
    async (entry: AuditedEntryView, paymentDate: string) => {
      setNotice(null);
      try {
        await markPaid(entry, paymentDate);
        const verb = entry.entry_type === 'inflow' ? 'Recebido' : 'Pago';
        setNotice({ kind: 'success', text: `${verb} em ${formatDate(paymentDate)}: ${formatSignedMoney(entry.total, entry.entry_type)} · ${entry.description}.` });
      } catch (cause) {
        setNotice({ kind: 'error', text: isStale(cause) ? STALE_ENTRY : describeError(cause) });
      } finally {
        await afterChange();
      }
    },
    [markPaid, afterChange],
  );

  return { notice, setNotice, editingId, setEditingId, handleUpdate, handleDelete, handleMarkPaid };
}
