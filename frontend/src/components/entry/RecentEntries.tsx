"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { canChangeEntry, itemsLabel, paymentsLabel, STATUS_LABELS, type EntryGroupView } from '@/lib/entries';
import { formatDate, formatSignedMoney } from '@/lib/format';
import { PaymentTag } from '@/components/entry/PaymentTag';
import { SeriesTag } from '@/components/entry/SeriesTag';
import type { Role } from '@/lib/identity';

interface RecentEntriesProps {
  role: Role;
  entries: EntryGroupView[];
  isLoading: boolean;
  hasError: boolean;
  editingId: string | null;
  onRetry: () => void;
  onEdit: (entry: EntryGroupView) => void;
  onDelete: (entry: EntryGroupView) => Promise<void>;
}

export function RecentEntries({ role, entries, isLoading, hasError, editingId, onRetry, onEdit, onDelete }: RecentEntriesProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const remove = async (entry: EntryGroupView) => {
    if (confirmingId !== entry.entry_group_id) {
      setConfirmingId(entry.entry_group_id);
      return;
    }
    setDeletingId(entry.entry_group_id);
    try {
      await onDelete(entry);
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  };

  if (hasError) {
    return (
      <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
        <p>Não foi possível carregar seus últimos lançamentos.</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-2">
          Tentar de novo
        </Button>
      </div>
    );
  }

  if (isLoading && entries.length === 0) {
    return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>;
  }

  if (entries.length === 0) {
    return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Você ainda não fez lançamentos.</p>;
  }

  return (
    <ul className={TOKENS.entry.list}>
      {entries.map((entry) => {
        const changeable = canChangeEntry(role, entry);
        const id = entry.entry_group_id;
        const isConfirming = confirmingId === id;
        const isDeleting = deletingId === id;
        const items = itemsLabel(entry);
        return (
          <li key={id} className={TOKENS.entry.row}>
            <div className={TOKENS.entry.rowTop}>
              <div className={TOKENS.entry.rowText}>
                <p className={TOKENS.typography.body}>{entry.description}</p>
                <div className={TOKENS.entry.rowMeta}>
                  <span>{formatDate(entry.competence_date)}</span>
                  {items && <span>· {items}</span>}
                  <span>· {paymentsLabel(entry)}</span>
                  <span className={`${TOKENS.status.base} ${TOKENS.status[entry.approval_status]}`}>
                    {STATUS_LABELS[entry.approval_status]}
                  </span>
                  <SeriesTag entry={entry} />
                  <PaymentTag entry={entry} />
                </div>
              </div>
              <span className={entry.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow}>
                {formatSignedMoney(entry.total, entry.entry_type)}
              </span>
            </div>
            {changeable && (
              <div className={TOKENS.entry.rowActions}>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => {
                    setConfirmingId(null);
                    onEdit(entry);
                  }}
                  disabled={editingId === id || isDeleting}
                >
                  {editingId === id ? 'Editando' : 'Editar'}
                </Button>
                <Button
                  type="button"
                  variant={isConfirming ? 'danger' : 'outline'}
                  size="md"
                  onClick={() => remove(entry)}
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Desfazendo...' : isConfirming ? 'Toque de novo para desfazer' : 'Desfazer'}
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
