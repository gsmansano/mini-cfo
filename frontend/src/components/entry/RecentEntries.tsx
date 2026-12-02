"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { canChangeEntry, STATUS_LABELS, type LedgerEntryView } from '@/lib/entries';
import { formatDate, formatSignedMoney } from '@/lib/format';
import type { Role } from '@/lib/identity';

interface RecentEntriesProps {
  role: Role;
  entries: LedgerEntryView[];
  isLoading: boolean;
  hasError: boolean;
  editingId: string | null;
  onRetry: () => void;
  onEdit: (entry: LedgerEntryView) => void;
  onDelete: (entry: LedgerEntryView) => Promise<void>;
}

export function RecentEntries({ role, entries, isLoading, hasError, editingId, onRetry, onEdit, onDelete }: RecentEntriesProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const remove = async (entry: LedgerEntryView) => {
    if (confirmingId !== entry.id) {
      setConfirmingId(entry.id);
      return;
    }
    setDeletingId(entry.id);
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
        const isConfirming = confirmingId === entry.id;
        const isDeleting = deletingId === entry.id;
        return (
          <li key={entry.id} className={TOKENS.entry.row}>
            <div className={TOKENS.entry.rowTop}>
              <div className={TOKENS.entry.rowText}>
                <p className={TOKENS.typography.body}>{entry.description}</p>
                <div className={TOKENS.entry.rowMeta}>
                  <span>{formatDate(entry.competence_date)}</span>
                  {entry.category_name && <span>· {entry.category_name}</span>}
                  <span>· {entry.payment_method}</span>
                  <span className={`${TOKENS.status.base} ${TOKENS.status[entry.approval_status]}`}>
                    {STATUS_LABELS[entry.approval_status]}
                  </span>
                </div>
              </div>
              <span className={entry.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow}>
                {formatSignedMoney(entry.amount, entry.entry_type)}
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
                  disabled={editingId === entry.id || isDeleting}
                >
                  {editingId === entry.id ? 'Editando' : 'Editar'}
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
