"use client";

import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { NavIcon } from '@/design-system/NavIcon';
import { TOKENS } from '@/design-system/tokens';
import { QuickEntryForm } from '@/components/entry/QuickEntryForm';
import type { EntryCategory } from '@/lib/entryForm';
import { NoticeLine } from '@/components/NoticeLine';
import { LedgerItems } from '@/components/ledger/LedgerItems';
import { LedgerPager } from '@/components/ledger/LedgerPager';
import { useCalendarTotals } from '@/hooks/useCalendarTotals';
import { useLedger } from '@/hooks/useLedger';
import { useLedgerActions } from '@/hooks/useLedgerActions';
import { useNewEntry } from '@/hooks/useNewEntry';
import { addDays, dayTitle, EMPTY_TOTALS, openLabel, totalsByPeriod } from '@/lib/calendar';
import type { EntryPayload } from '@/lib/entries';
import { payloadTotalCents } from '@/lib/entryForm';
import { savedVerb } from '@/lib/schedule';
import { describeError } from '@/lib/errors';
import { centsToAmount, formatCents, formatSignedMoney } from '@/lib/format';
import { EMPTY_FILTERS } from '@/lib/ledger';

interface DayPageProps {
  day: string;
  categories: EntryCategory[];
  categoriesLoading: boolean;
  onDayChange: (day: string) => void;
  onChanged: () => Promise<void>;
}

export function DayPage({ day, categories, categoriesLoading, onDayChange, onChanged }: DayPageProps) {
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const { page, error, isLoading, refetch, updateEntry, deleteEntry, markPaid } = useLedger(
    { ...EMPTY_FILTERS, from: day, to: day },
    offset,
    false,
    false,
  );
  const { data: dayTotals, refetch: refetchTotals } = useCalendarTotals({ from: day, to: day, by: 'day' });
  const totals = useMemo(() => totalsByPeriod(dayTotals?.totals).get(day) ?? EMPTY_TOTALS, [dayTotals, day]);
  const refreshTotals = useCallback(async () => {
    await Promise.all([refetchTotals(), onChanged()]);
  }, [refetchTotals, onChanged]);
  const { notice, setNotice, editingId, setEditingId, handleUpdate, handleDelete, handleMarkPaid } = useLedgerActions(
    { updateEntry, deleteEntry, markPaid },
    refreshTotals,
  );
  const { findDuplicates, createEntry } = useNewEntry();
  const items = page?.items ?? [];
  const hasPending = items.some((entry) => entry.approval_status === 'pending');

  const handleCreate = async (payload: EntryPayload) => {
    setNotice(null);
    try {
      const created = await createEntry(payload);
      setNotice({ kind: 'success', text: `${savedVerb(payload.schedule)}: ${formatSignedMoney(centsToAmount(payloadTotalCents(payload)), created.entry_type)} · ${created.description}.` });
    } finally {
      await Promise.all([refetch(), refreshTotals()]);
    }
  };

  const goTo = (nextOffset: number) => {
    setEditingId(null);
    setOffset(Math.max(0, nextOffset));
  };

  const lines = () => {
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
    if (isLoading && !page) {
      return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>;
    }
    if (items.length === 0) {
      return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Nada lançado neste dia.</p>;
    }
    return (
      <>
        <LedgerItems
          items={items}
          showDetails={false}
          showDate={false}
          categories={categories}
          categoriesLoading={categoriesLoading}
          editingId={editingId}
          onEdit={(entry) => {
            setNotice(null);
            setEditingId(entry.entry_group_id);
          }}
          onCancelEdit={() => setEditingId(null)}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onMarkPaid={handleMarkPaid}
        />
        <LedgerPager offset={offset} shown={items.length} total={page?.total ?? 0} isLoading={isLoading} onGoTo={goTo} />
      </>
    );
  };

  return (
    <div className={TOKENS.calendar.page}>
      <NoticeLine notice={notice} />
      <Card>
        <div className={TOKENS.calendar.dayHeader}>
          <h2 className={TOKENS.calendar.dayTitle}>{dayTitle(day)}</h2>
          <div className={TOKENS.calendar.dayNav}>
            <Button type="button" variant="outline" aria-label="Dia anterior" title="Dia anterior" className={TOKENS.calendar.arrow} onClick={() => onDayChange(addDays(day, -1))}>
              <NavIcon name="collapse" />
            </Button>
            <Button type="button" variant="outline" aria-label="Próximo dia" title="Próximo dia" className={TOKENS.calendar.arrow} onClick={() => onDayChange(addDays(day, 1))}>
              <NavIcon name="expand" />
            </Button>
          </div>
        </div>

        {lines()}

        <div className={TOKENS.calendar.foot}>
          {hasPending && <span className={TOKENS.calendar.footLabel}>O que espera aprovação não entra nos totais.</span>}
          {totals.openCount > 0 && <span className={`${TOKENS.status.base} ${TOKENS.status.open}`}>{openLabel(totals.openCount)}</span>}
          <span>
            <span className={TOKENS.calendar.footLabel}>Entradas </span>
            <span className={TOKENS.calendar.inflow}>+{formatCents(totals.inflow)}</span>
          </span>
          <span>
            <span className={TOKENS.calendar.footLabel}>Saídas </span>
            <span className={TOKENS.calendar.outflow}>-{formatCents(totals.outflow)}</span>
          </span>
        </div>

        <div className={TOKENS.calendar.addLine}>
          {adding ? (
            <>
              <div className={TOKENS.calendar.addHeader}>
                <Button type="button" variant="outline" size="compact" onClick={() => setAdding(false)}>
                  Fechar
                </Button>
              </div>
              <QuickEntryForm
                categories={categories}
                categoriesLoading={categoriesLoading}
                editing={null}
                day={day}
                title="Novo lançamento neste dia"
                onCreate={handleCreate}
                onFindDuplicates={findDuplicates}
                onUpdate={async () => undefined}
                onCancelEdit={() => undefined}
              />
            </>
          ) : (
            <button type="button" className={TOKENS.schedule.closed} aria-expanded={false} onClick={() => setAdding(true)}>
              <span>Novo lançamento neste dia</span>
              <span aria-hidden="true" className={TOKENS.schedule.closedSign}>
                +
              </span>
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}
