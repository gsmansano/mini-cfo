"use client";

import { useMemo, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { PageHeader } from '@/components/PageHeader';
import { DayPage } from '@/components/calendar/DayPage';
import { MiniMonth } from '@/components/calendar/MiniMonth';
import { useCalendarTotals } from '@/hooks/useCalendarTotals';
import { useCategories } from '@/hooks/useCategories';
import { gridRange, monthKey, totalsByPeriod } from '@/lib/calendar';
import { describeError } from '@/lib/errors';
import { todayISO } from '@/lib/format';

export function CalendarScreen() {
  const today = todayISO();
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(monthKey(today));
  const { categories, isLoading: categoriesLoading } = useCategories();
  const { data, error, refetch } = useCalendarTotals(gridRange(month));
  const totals = useMemo(() => totalsByPeriod(data?.totals), [data]);

  const selectDay = (next: string) => {
    setDay(next);
    setMonth(monthKey(next));
  };

  return (
    <>
      <PageHeader title="Calendário" description="Abra um dia para ver o que aconteceu nele e lançar o que faltou." />
      <div className={TOKENS.calendar.layout}>
        <aside className={TOKENS.calendar.side} aria-label="Escolher o dia">
          <Card>
            <MiniMonth month={month} selected={day} today={today} totals={totals} onMonthChange={setMonth} onSelect={selectDay} />
            {error && (
              <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error} ${TOKENS.calendar.sideError}`}>
                <p>{describeError(error)}</p>
                <Button type="button" variant="outline" size="sm" onClick={refetch} className="mt-2">
                  Tentar de novo
                </Button>
              </div>
            )}
          </Card>
        </aside>
        <DayPage
          key={day}
          day={day}
          today={today}
          categories={categories}
          categoriesLoading={categoriesLoading}
          onDayChange={selectDay}
          onChanged={refetch}
        />
      </div>
    </>
  );
}
