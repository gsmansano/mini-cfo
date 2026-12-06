"use client";

import { useState } from 'react';
import { AlertIcon } from '@/design-system/AlertIcon';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { PaymentTag } from '@/components/entry/PaymentTag';
import { itemsLabel, paymentsLabel, type EntryGroupView, type PendingEntryGroupView } from '@/lib/entries';
import { duplicateFlag } from '@/lib/entryForm';
import { centsToAmount, formatDate, formatSignedMoney } from '@/lib/format';
import { planTotalCents, planVersion } from '@/lib/schedule';
import type { ReviewDecision } from '@/state/pending';

interface ReviewPlanItemProps {
  entries: PendingEntryGroupView[];
  onReview: (entry: EntryGroupView, decision: ReviewDecision) => Promise<void>;
}

export function ReviewPlanItem({ entries, onReview }: ReviewPlanItemProps) {
  const [busy, setBusy] = useState<ReviewDecision | null>(null);
  const [confirmingReject, setConfirmingReject] = useState(false);
  const [first] = entries;
  const total = centsToAmount(planTotalCents(entries));
  const duplicates = Math.max(...entries.map((entry) => entry.possible_duplicates));
  const flag = duplicateFlag(duplicates);
  const items = itemsLabel(first);

  const decide = async (decision: ReviewDecision) => {
    if (decision === 'rejected' && !confirmingReject) {
      setConfirmingReject(true);
      return;
    }
    setBusy(decision);
    try {
      await onReview({ ...first, total: String(total), updated_at: planVersion(entries) }, decision);
    } finally {
      setBusy(null);
      setConfirmingReject(false);
    }
  };

  return (
    <li className={TOKENS.entry.row}>
      <div className={TOKENS.entry.rowTop}>
        <div className={TOKENS.entry.rowText}>
          <p className={TOKENS.typography.body}>{first.description}</p>
          <div className={TOKENS.entry.rowMeta}>
            <span>{`Em ${first.series?.count ?? entries.length} datas`}</span>
            {items && <span>· {items}</span>}
            <span>· {paymentsLabel(first)}</span>
          </div>
          <ul className={TOKENS.schedule.planList}>
            {entries.map((entry) => (
              <li key={entry.entry_group_id} className={TOKENS.schedule.planLine}>
                <span>{`${(entry.series?.index ?? 0) + 1}ª`}</span>
                <span>{formatDate(entry.competence_date)}</span>
                <PaymentTag entry={entry} />
                <span className={TOKENS.schedule.planAmount}>{formatSignedMoney(entry.total, entry.entry_type)}</span>
              </li>
            ))}
          </ul>
          {flag && (
            <p className={TOKENS.review.duplicate}>
              <AlertIcon />
              {flag}
            </p>
          )}
        </div>
        <span className={first.entry_type === 'inflow' ? TOKENS.entry.amountInflow : TOKENS.entry.amountOutflow}>
          {formatSignedMoney(total, first.entry_type)}
        </span>
      </div>
      <div className={TOKENS.review.actions}>
        <Button type="button" variant="softSuccess" size="compact" className={TOKENS.review.action} onClick={() => decide('approved')} disabled={busy !== null}>
          {busy === 'approved' ? 'Aprovando...' : 'Aprovar todas as datas'}
        </Button>
        <Button
          type="button"
          variant={confirmingReject ? 'dangerSolid' : 'danger'}
          size="compact"
          className={TOKENS.review.action}
          onClick={() => decide('rejected')}
          disabled={busy !== null}
        >
          {busy === 'rejected' ? 'Recusando...' : confirmingReject ? 'Recusar mesmo?' : 'Recusar todas as datas'}
        </Button>
      </div>
    </li>
  );
}
