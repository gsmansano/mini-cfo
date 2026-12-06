"use client";

import { useState } from 'react';
import { ActionMenu } from '@/design-system/ActionMenu';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { DateInput } from '@/design-system/DateInput';
import { TOKENS } from '@/design-system/tokens';
import { QuickEntryForm, type EntryCategory } from '@/components/entry/QuickEntryForm';
import { PaymentTag } from '@/components/entry/PaymentTag';
import { SeriesTag } from '@/components/entry/SeriesTag';
import { EntryIcons } from '@/components/entry/EntryIcons';
import { itemsLabel, markPaidLabel, paymentsLabel, STATUS_LABELS, type EntryGroupView, type EntryPayload } from '@/lib/entries';
import { paymentDateLabel } from '@/lib/entryForm';
import { formatDate, formatSignedMoney, isValidISODate, todayISO } from '@/lib/format';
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
  onMarkPaid: (entry: AuditedEntryView, paymentDate: string) => Promise<void>;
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
  const [marking, setMarking] = useState(false);
  const [payDate, setPayDate] = useState<string | null>(null);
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

  const markPaid = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!payDate || !isValidISODate(payDate)) return;
    setMarking(true);
    try {
      await onMarkPaid(entry, payDate);
      setPayDate(null);
    } finally {
      setMarking(false);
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
              <SeriesTag entry={entry} />
              <PaymentTag entry={entry} />
              <span className={`${TOKENS.status.base} ${TOKENS.status[entry.approval_status]}`}>
                {STATUS_LABELS[entry.approval_status]}
              </span>
            </>
          )}
        </span>
        <span className={`${entry.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow} ${struck}`}>
          {formatSignedMoney(entry.total, entry.entry_type)}
        </span>
        {isDeleted ? (
          <span aria-hidden="true" className={TOKENS.menu.placeholder} />
        ) : (
          <ActionMenu
            label={`Ações para ${entry.description}`}
            disabled={deleting || marking || isEditing || payDate !== null}
            onClose={() => setConfirmingDelete(false)}
            items={[
              ...(isOpen ? [{ label: markPaidLabel(entry.entry_type), onSelect: () => setPayDate(todayISO()) }] : []),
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

      {payDate !== null && (
        <form onSubmit={markPaid} className={`${TOKENS.ledger.payRow} ${indent}`} noValidate>
          <Field label={paymentDateLabel(entry.entry_type)} required>
            <DateInput
              value={payDate}
              min="2000-01-01"
              max="2099-12-31"
              onChange={(value) => setPayDate(value)}
              disabled={marking}
              autoFocus
            />
          </Field>
          <Button type="submit" size="md" disabled={marking || !isValidISODate(payDate)}>
            {marking ? 'Salvando...' : 'Confirmar'}
          </Button>
          <Button type="button" variant="outline" size="md" onClick={() => setPayDate(null)} disabled={marking}>
            Cancelar
          </Button>
        </form>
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
