"use client";

import { useMemo, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { PageHeader } from '@/components/PageHeader';
import { DayPage } from '@/components/calendar/DayPage';
import { DayStrip } from '@/components/calendar/DayStrip';
import { MarksLegend } from '@/components/calendar/DayMarks';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { MonthPicker } from '@/components/calendar/MonthPicker';
import { useCalendarTotals } from '@/hooks/useCalendarTotals';
import { useCategories } from '@/hooks/useCategories';
import { gridRange, monthKey, totalsByPeriod } from '@/lib/calendar';
import { describeError } from '@/lib/errors';
import { todayISO } from '@/lib/format';

export function CalendarScreen() {
  const today = todayISO();
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(monthKey(today));
  const [monthOpen, setMonthOpen] = useState(false);
  const { categories, isLoading: categoriesLoading } = useCategories();
  const { data, error, refetch } = useCalendarTotals(gridRange(month));
  const totals = useMemo(() => totalsByPeriod(data?.totals), [data]);

  const selectDay = (next: string) => {
    setDay(next);
    setMonth(monthKey(next));
    setMonthOpen(false);
  };

  return (
    <>
      <PageHeader title="Calendário" description="Abra um dia para ver o que aconteceu nele e lançar o que faltou." />
      <div className={TOKENS.calendar.layout}>
        <Card noPadding className={TOKENS.calendar.barCard}>
          <div className={TOKENS.calendar.bar}>
            <MonthPicker month={month} today={today} onMonthChange={setMonth} />
            <MarksLegend />
            <span className={TOKENS.calendar.barSpacer} />
            <div className={TOKENS.calendar.barActions}>
              <Button type="button" variant="outline" size="compact" onClick={() => selectDay(today)} disabled={day === today && !monthOpen}>
                Hoje
              </Button>
              <Button type="button" variant={monthOpen ? 'softNeutral' : 'outline'} size="compact" aria-pressed={monthOpen} onClick={() => setMonthOpen((open) => !open)}>
                {monthOpen ? 'Voltar para o dia' : 'Abrir calendário'}
              </Button>
            </div>
          </div>
          {!monthOpen && <DayStrip month={month} selected={day} today={today} totals={totals} onSelect={selectDay} />}
          {error && (
            <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error} ${TOKENS.calendar.sideError}`}>
              <p>{describeError(error)}</p>
              <Button type="button" variant="outline" size="sm" onClick={refetch} className={TOKENS.feedback.retry}>
                Tentar de novo
              </Button>
            </div>
          )}
        </Card>
        {monthOpen && (
          <Card noPadding className={TOKENS.calendar.bigCard}>
            <MonthGrid month={month} selected={day} today={today} totals={totals} onSelect={selectDay} />
          </Card>
        )}
        {!monthOpen && (
          <DayPage
            key={day}
            day={day}
            categories={categories}
            categoriesLoading={categoriesLoading}
            onDayChange={selectDay}
            onChanged={refetch}
          />
        )}
      </div>
    </>
  );
}
