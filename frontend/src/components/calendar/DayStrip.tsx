"use client";

import { useEffect, useRef } from 'react';
import { NavIcon } from '@/design-system/NavIcon';
import { TOKENS } from '@/design-system/tokens';
import { monthDays, type TotalsCents } from '@/lib/calendar';
import { DayMarks } from '@/components/calendar/DayMarks';
import { dayLabel } from '@/components/calendar/dayLabel';

interface DayStripProps {
  month: string;
  selected: string;
  today: string;
  totals: Map<string, TotalsCents>;
  onSelect: (day: string) => void;
}

export function DayStrip({ month, selected, today, totals, onSelect }: DayStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const days = monthDays(month);
  const anchor = days.some((cell) => cell.date === selected) ? selected : days.some((cell) => cell.date === today) ? today : days[0].date;

  useEffect(() => {
    const strip = stripRef.current;
    const target = strip?.querySelector<HTMLElement>(`[data-date="${anchor}"]`);
    if (!strip || !target) return;
    strip.scrollTo({ left: target.offsetLeft - strip.clientWidth / 2 + target.clientWidth / 2, behavior: 'smooth' });
  }, [anchor, month]);

  const scrollBy = (direction: 1 | -1) => {
    const strip = stripRef.current;
    if (strip) strip.scrollBy({ left: direction * strip.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <div className={TOKENS.calendar.stripRow}>
      <button type="button" aria-label="Ver dias anteriores" title="Ver dias anteriores" className={`${TOKENS.calendar.miniArrow} ${TOKENS.calendar.stripArrow}`} onClick={() => scrollBy(-1)}>
        <NavIcon name="collapse" />
      </button>
      <div ref={stripRef} className={TOKENS.calendar.strip}>
        {days.map(({ date, day, weekday }) => {
          const label = dayLabel(date, totals.get(date));
          return (
            <button
              key={date}
              type="button"
              data-date={date}
              aria-pressed={date === selected}
              aria-label={label}
              title={label}
              onClick={() => onSelect(date)}
              className={[
                TOKENS.calendar.stripDay,
                date === selected ? TOKENS.calendar.miniDaySelected : TOKENS.calendar.miniDayIdle,
                date === today ? TOKENS.calendar.miniDayToday : '',
              ].join(' ')}
            >
              <span className={TOKENS.calendar.stripWeekday}>{weekday}</span>
              {day}
              <DayMarks marks={totals.get(date)} />
            </button>
          );
        })}
      </div>
      <button type="button" aria-label="Ver próximos dias" title="Ver próximos dias" className={`${TOKENS.calendar.miniArrow} ${TOKENS.calendar.stripArrow}`} onClick={() => scrollBy(1)}>
        <NavIcon name="expand" />
      </button>
    </div>
  );
}
