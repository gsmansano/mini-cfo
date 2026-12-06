"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import type { EntryCategory } from '@/components/entry/QuickEntryForm';
import { NoticeLine } from '@/components/NoticeLine';
import { SeriesItem } from '@/components/ledger/SeriesItem';
import type { Notice } from '@/hooks/useLedgerActions';
import { useSeries } from '@/hooks/useSeries';
import { ApiError } from '@/lib/api';
import { feeChangeOf } from '@/lib/entryErrors';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';

const STALE = 'Isto mudou desde que a lista abriu. A lista foi atualizada.';

function failure(cause: unknown): Notice {
  const stale = cause instanceof ApiError && (cause.code === 'CONFLICT' || cause.code === 'NOT_FOUND');
  return { kind: 'error', text: stale ? STALE : describeError(cause) };
}

export function SeriesPanel({ categories, onChanged }: { categories: EntryCategory[]; onChanged: () => void }) {
  const { series, error, isLoading, refetch, updateSeries, endSeries } = useSeries(true);
  const [notice, setNotice] = useState<Notice | null>(null);

  if (error) {
    return (
      <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
        <p>{describeError(error)}</p>
        <Button type="button" variant="outline" size="sm" onClick={refetch} className={TOKENS.feedback.retry}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (isLoading && series.length === 0) {
    return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>;
  }
  if (series.length === 0) {
    return (
      <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>
        Nada que se repete ou em várias datas ainda. Use &quot;Repete ou é pago em várias datas?&quot; ao lançar.
      </p>
    );
  }

  return (
    <div className={TOKENS.schedule.lines}>
      <NoticeLine notice={notice} />
      <ul className={TOKENS.ledger.list}>
        {series.map((item) => (
          <SeriesItem
            key={item.id}
            series={item}
            categories={categories}
            onUpdate={async (target, change) => {
              setNotice(null);
              try {
                await updateSeries(target, change);
                onChanged();
                setNotice({ kind: 'success', text: `Alterado: ${change.description}. As próximas vezes em aberto foram atualizadas.` });
              } catch (cause) {
                if (!feeChangeOf(cause)) setNotice(failure(cause));
                throw cause;
              }
            }}
            onEnd={async (target, endDate) => {
              setNotice(null);
              try {
                await endSeries(target, endDate);
                onChanged();
                setNotice({ kind: 'success', text: `Encerrado depois de ${formatDate(endDate)}: ${target.description}.` });
              } catch (cause) {
                setNotice(failure(cause));
                throw cause;
              }
            }}
          />
        ))}
      </ul>
    </div>
  );
}
