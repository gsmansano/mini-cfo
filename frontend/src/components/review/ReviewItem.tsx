"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { AlertIcon } from '@/design-system/AlertIcon';
import { TOKENS } from '@/design-system/tokens';
import { QuickEntryForm } from '@/components/entry/QuickEntryForm';
import type { EntryCategory } from '@/lib/entryForm';
import { itemsLabel, paymentsLabel, type EntryGroupView, type EntryPayload, type PendingEntryGroupView } from '@/lib/entries';
import { duplicateFlag } from '@/lib/entryForm';
import { formatDate, formatSignedMoney } from '@/lib/format';
import { PaymentTag } from '@/components/entry/PaymentTag';
import { SeriesTag } from '@/components/entry/SeriesTag';
import type { ReviewDecision } from '@/state/pending';

interface ReviewItemProps {
  entry: PendingEntryGroupView;
  categories: EntryCategory[];
  categoriesLoading: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onUpdate: (entry: EntryGroupView, payload: EntryPayload) => Promise<void>;
  onReview: (entry: EntryGroupView, decision: ReviewDecision) => Promise<void>;
}

export function ReviewItem({
  entry,
  categories,
  categoriesLoading,
  isEditing,
  onEdit,
  onCancelEdit,
  onUpdate,
  onReview,
}: ReviewItemProps) {
  const [busy, setBusy] = useState<ReviewDecision | null>(null);
  const [confirmingReject, setConfirmingReject] = useState(false);
  const flag = duplicateFlag(entry.possible_duplicates);
  const items = itemsLabel(entry);

  const decide = async (decision: ReviewDecision) => {
    if (decision === 'rejected' && !confirmingReject) {
      setConfirmingReject(true);
      return;
    }
    setBusy(decision);
    try {
      await onReview(entry, decision);
    } finally {
      setBusy(null);
      setConfirmingReject(false);
    }
  };

  return (
    <li className={TOKENS.entry.row}>
      <div className={TOKENS.entry.rowTop}>
        <div className={TOKENS.entry.rowText}>
          <p className={TOKENS.typography.body}>{entry.description}</p>
          <div className={TOKENS.entry.rowMeta}>
            <span>{formatDate(entry.competence_date)}</span>
            {items && <span>· {items}</span>}
            <span>· {paymentsLabel(entry)}</span>
            <SeriesTag entry={entry} />
            <PaymentTag entry={entry} />
          </div>
          {flag && (
            <p className={TOKENS.review.duplicate}>
              <AlertIcon />
              {flag}
            </p>
          )}
        </div>
        <span className={entry.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow}>
          {formatSignedMoney(entry.total, entry.entry_type)}
        </span>
      </div>

      {isEditing ? (
        <QuickEntryForm
          categories={categories}
          categoriesLoading={categoriesLoading}
          editing={entry}
          onCreate={async () => undefined}
          onUpdate={onUpdate}
          onCancelEdit={onCancelEdit}
        />
      ) : (
        <div className={TOKENS.review.actions}>
          <Button type="button" variant="softSuccess" size="compact" className={TOKENS.review.action} onClick={() => decide('approved')} disabled={busy !== null}>
            {busy === 'approved' ? 'Aprovando...' : 'Aprovar'}
          </Button>
          <Button type="button" variant="softNeutral" size="compact" className={TOKENS.review.action} onClick={onEdit} disabled={busy !== null}>
            Editar
          </Button>
          <Button
            type="button"
            variant={confirmingReject ? 'dangerSolid' : 'danger'}
            size="compact"
            className={TOKENS.review.action}
            onClick={() => decide('rejected')}
            disabled={busy !== null}
          >
            {busy === 'rejected' ? 'Recusando...' : confirmingReject ? 'Recusar mesmo?' : 'Recusar'}
          </Button>
        </div>
      )}
    </li>
  );
}
