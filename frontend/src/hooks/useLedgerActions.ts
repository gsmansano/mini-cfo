"use client";

import { useCallback, useState } from 'react';
import { entryFormErrorOf, feeChangeOf, isStaleEntry, type FeeChange } from '@/lib/entryErrors';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { describeError } from '@/lib/errors';
import { formatDate, formatSignedMoney } from '@/lib/format';
import type { AuditedEntryView } from '@/lib/ledger';
import { paidAmountOf, paidDateOf, type PayPlan } from '@/lib/paySheet';

export type Notice = { kind: 'success' | 'error'; text: string };

type LedgerMutations = {
  updateEntry: (entry: EntryGroupView, payload: EntryPayload) => Promise<unknown>;
  deleteEntry: (entry: EntryGroupView) => Promise<unknown>;
  markPaid: (entry: EntryGroupView, paymentDate: string) => Promise<unknown>;
};

const STALE_ENTRY = 'Este lançamento mudou enquanto você olhava. A lista foi atualizada.';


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
        if (!isStaleEntry(cause)) throw cause;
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
        setNotice({ kind: 'error', text: isStaleEntry(cause) ? STALE_ENTRY : describeError(cause) });
      } finally {
        await afterChange();
      }
    },
    [deleteEntry, afterChange],
  );

  const handleMarkPaid = useCallback(
    async (entry: AuditedEntryView, plan: PayPlan): Promise<FeeChange | null> => {
      setNotice(null);
      try {
        if (plan.kind === 'date') await markPaid(entry, plan.paymentDate);
        else await updateEntry(entry, plan.payload);
        const verb = entry.entry_type === 'inflow' ? 'Recebido' : 'Pago';
        const amount = formatSignedMoney(paidAmountOf(entry, plan), entry.entry_type);
        setNotice({ kind: 'success', text: `${verb} em ${formatDate(paidDateOf(plan))}: ${amount} · ${entry.description}.` });
        return null;
      } catch (cause) {
        const change = feeChangeOf(cause);
        if (change) return change;
        const failure = entryFormErrorOf(cause);
        const text = failure.kind === 'fee_change' ? describeError(cause) : failure.message;
        setNotice({ kind: 'error', text: isStaleEntry(cause) ? STALE_ENTRY : text });
        return null;
      } finally {
        await afterChange();
      }
    },
    [markPaid, updateEntry, afterChange],
  );

  return { notice, setNotice, editingId, setEditingId, handleUpdate, handleDelete, handleMarkPaid };
}
