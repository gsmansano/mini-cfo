"use client";

import { useMemo, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { ReviewItem } from '@/components/review/ReviewItem';
import { ReviewPlanItem } from '@/components/review/ReviewPlanItem';
import { useCategories } from '@/hooks/useCategories';
import { ApiError } from '@/lib/api';
import type { EntryGroupView, EntryPayload } from '@/lib/entries';
import { describeError } from '@/lib/errors';
import { formatSignedMoney } from '@/lib/format';
import { groupInstallmentPlans } from '@/lib/schedule';
import { usePendingQueue, type ReviewDecision } from '@/state/pending';

type Notice = { kind: 'success' | 'error'; text: string };

const STALE_ENTRY = 'Este lançamento mudou ou já foi revisado. A fila foi atualizada.';

function isStale(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'CONFLICT' || error.code === 'NOT_FOUND');
}

export function ReviewScreen() {
  const { entries, isLoading, error, refetch, review, update } = usePendingQueue();
  const { categories, isLoading: categoriesLoading } = useCategories();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const rows = useMemo(() => groupInstallmentPlans(entries), [entries]);

  const handleReview = async (entry: EntryGroupView, decision: ReviewDecision) => {
    setNotice(null);
    try {
      await review(entry, decision);
      const amount = formatSignedMoney(entry.total, entry.entry_type);
      setNotice({
        kind: 'success',
        text: decision === 'approved' ? `Aprovado: ${amount} · ${entry.description}.` : `Recusado: ${amount} · ${entry.description}.`,
      });
    } catch (cause) {
      setNotice({ kind: 'error', text: isStale(cause) ? STALE_ENTRY : describeError(cause) });
    }
  };

  const handleUpdate = async (entry: EntryGroupView, payload: EntryPayload) => {
    setNotice(null);
    try {
      await update(entry, payload);
      setEditingId(null);
      setNotice({ kind: 'success', text: 'Alterações salvas. O lançamento continua aguardando sua decisão.' });
    } catch (cause) {
      if (!isStale(cause)) throw cause;
      setEditingId(null);
      setNotice({ kind: 'error', text: STALE_ENTRY });
    }
  };

  const body = () => {
    if (error) {
      return (
        <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          <p>{describeError(error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={refetch} className="mt-2">
            Tentar de novo
          </Button>
        </div>
      );
    }
    if (isLoading && entries.length === 0) {
      return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>;
    }
    if (entries.length === 0) {
      return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Nada para revisar. Tudo em dia.</p>;
    }
    return (
      <ul className={TOKENS.entry.list}>
        {rows.map(({ key, entries: [entry, ...rest] }) =>
          rest.length > 0 ? (
            <ReviewPlanItem key={key} entries={[entry, ...rest]} onReview={handleReview} />
          ) : (
            <ReviewItem
              key={entry.entry_group_id}
              entry={entry}
              categories={categories}
              categoriesLoading={categoriesLoading}
              isEditing={editingId === entry.entry_group_id}
              onEdit={() => {
                setNotice(null);
                setEditingId(entry.entry_group_id);
              }}
              onCancelEdit={() => setEditingId(null)}
              onUpdate={handleUpdate}
              onReview={handleReview}
            />
          ),
        )}
      </ul>
    );
  };

  return (
    <div className={TOKENS.entry.screen}>
      <div aria-live="polite">
        {notice && (
          <p
            role={notice.kind === 'error' ? 'alert' : 'status'}
            className={`${TOKENS.feedback.base} ${notice.kind === 'success' ? TOKENS.feedback.success : TOKENS.feedback.error}`}
          >
            {notice.text}
          </p>
        )}
      </div>
      <Card title={rows.length > 0 ? `Aguardando (${rows.length})` : 'Aguardando'}>{body()}</Card>
    </div>
  );
}
