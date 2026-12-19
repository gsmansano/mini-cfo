"use client";

import { useState } from 'react';
import { ActionMenu } from '@/design-system/ActionMenu';
import { TOKENS } from '@/design-system/tokens';
import { QuickEntryForm } from '@/components/entry/QuickEntryForm';
import { isPersonalEntry, type EntryCategory } from '@/lib/entryForm';
import { PaymentTag } from '@/components/entry/PaymentTag';
import { SeriesTag } from '@/components/entry/SeriesTag';
import { EntryIcons } from '@/components/entry/EntryIcons';
import { itemsLabel, markPaidLabel, paymentsLabel, STATUS_LABELS, type EntryGroupView, type EntryPayload } from '@/lib/entries';
import { formatDate, formatSignedMoney } from '@/lib/format';
import type { FeeChange } from '@/lib/entryErrors';
import type { PayPlan } from '@/lib/paySheet';
import { PaySheet } from '@/components/ledger/PaySheet';
import { isEstimate, withEstimate } from '@/lib/schedule';
import { auditTrail, type AuditedEntryView } from '@/lib/ledger';

interface LedgerItemProps {
  entry: AuditedEntryView;
  showDetails: boolean;
  showDate?: boolean;
  categories: EntryCategory[];
  categoriesLoading: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onUpdate: (entry: EntryGroupView, payload: EntryPayload) => Promise<void>;
  onDelete: (entry: AuditedEntryView) => Promise<void>;
  onMarkPaid: (entry: AuditedEntryView, plan: PayPlan) => Promise<FeeChange | null>;
}

export function LedgerItem({
  entry,
  showDetails,
  showDate = true,
  categories,
  categoriesLoading,
  isEditing,
  onEdit,
  onCancelEdit,
  onUpdate,
  onDelete,
  onMarkPaid,
}: LedgerItemProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [paying, setPaying] = useState(false);
  const isOpen = entry.payment_date === null && entry.approval_status !== 'rejected';
  const isDeleted = entry.deleted_at !== null;
  const struck = isDeleted ? TOKENS.ledger.textDeleted : '';
  const indent = showDate ? TOKENS.ledger.detailsIndent : '';
  const meta = [itemsLabel(entry), paymentsLabel(entry)].filter(Boolean).join(' · ');

  const remove = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await onDelete(entry);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <li className={`${TOKENS.ledger.row} ${isDeleted ? TOKENS.ledger.rowDeleted : ''}`}>
      <div className={TOKENS.ledger.line}>
        {showDate && <span className={TOKENS.ledger.date}>{formatDate(entry.competence_date)}</span>}
        <div className={TOKENS.ledger.main}>
          <span className={`${TOKENS.typography.body} ${TOKENS.ledger.description} ${struck}`} title={entry.description}>
            {entry.description}
          </span>
          <span className={TOKENS.ledger.narrowLine}>
            {showDate && <span>{formatDate(entry.competence_date).slice(0, 5)}</span>}
            {isDeleted ? <span className={TOKENS.ledger.deletedTag}>Excluído</span> : <EntryIcons entry={entry} />}
          </span>
        </div>
        <span className={TOKENS.ledger.meta} title={meta}>
          {meta}
        </span>
        <span className={TOKENS.ledger.tagsWide}>
          {isDeleted ? (
            <span className={TOKENS.ledger.deletedTag}>Excluído</span>
          ) : (
            <>
              {isPersonalEntry(entry, categories) && (
                <span className={`${TOKENS.status.base} ${TOKENS.status.series}`}>Pessoal</span>
              )}
              <SeriesTag entry={entry} />
              <PaymentTag entry={entry} />
              <span className={`${TOKENS.status.base} ${TOKENS.status[entry.approval_status]}`}>
                {STATUS_LABELS[entry.approval_status]}
              </span>
            </>
          )}
        </span>
        <span className={`${entry.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow} ${struck}`}>
          {withEstimate(formatSignedMoney(entry.total, entry.entry_type), isEstimate(entry))}
        </span>
        {isDeleted ? (
          <span aria-hidden="true" className={TOKENS.menu.placeholder} />
        ) : (
          <ActionMenu
            label={`Ações para ${entry.description}`}
            disabled={deleting || isEditing || paying}
            onClose={() => setConfirmingDelete(false)}
            items={[
              ...(isOpen ? [{ label: markPaidLabel(entry.entry_type), onSelect: () => setPaying(true) }] : []),
              { label: 'Editar', onSelect: onEdit },
              {
                label: deleting ? 'Excluindo...' : confirmingDelete ? 'Clique de novo para excluir' : 'Excluir',
                onSelect: remove,
                danger: true,
                keepOpen: !confirmingDelete,
                disabled: deleting,
              },
            ]}
          />
        )}
      </div>

      {showDetails && (
        <ul className={`${TOKENS.ledger.audit} ${indent}`} aria-label="Histórico do lançamento">
          {auditTrail(entry).map((event) => (
            <li key={event.text}>{event.text}</li>
          ))}
        </ul>
      )}

      {paying && (
        <PaySheet entry={entry} className={indent} onPay={(plan) => onMarkPaid(entry, plan)} onClose={() => setPaying(false)} />
      )}

      {isEditing && (
        <QuickEntryForm
          categories={categories}
          categoriesLoading={categoriesLoading}
          editing={entry}
          onCreate={async () => undefined}
          onUpdate={onUpdate}
          onCancelEdit={onCancelEdit}
        />
      )}
    </li>
  );
}
