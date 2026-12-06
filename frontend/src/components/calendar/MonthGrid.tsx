import { TOKENS } from '@/design-system/tokens';
import { monthGrid, openLabel, WEEKDAY_SHORT, type TotalsCents } from '@/lib/calendar';
import { formatCents } from '@/lib/format';
import { DayMarks } from '@/components/calendar/DayMarks';
import { dayLabel } from '@/components/calendar/dayLabel';

interface MonthGridProps {
  month: string;
  selected: string;
  today: string;
  totals: Map<string, TotalsCents>;
  onSelect: (day: string) => void;
}

export function MonthGrid({ month, selected, today, totals, onSelect }: MonthGridProps) {
  return (
    <div>
      <div className={TOKENS.calendar.bigWeekdays} aria-hidden="true">
        {WEEKDAY_SHORT.map((label) => (
          <span key={label} className={TOKENS.calendar.bigWeekday}>
            {label}
          </span>
        ))}
      </div>
      <div className={TOKENS.calendar.bigGrid}>
        {monthGrid(month).map(({ date, day, inMonth }) => {
          const marks = totals.get(date);
          const label = dayLabel(date, marks);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === selected}
              aria-label={label}
              title={label}
              onClick={() => onSelect(date)}
              className={[
                TOKENS.calendar.bigDay,
                date === selected ? TOKENS.calendar.bigDaySelected : '',
                inMonth ? '' : TOKENS.calendar.miniDayOutside,
              ].join(' ')}
            >
              <span className={TOKENS.calendar.bigDayTop}>
                <span className={date === today ? TOKENS.calendar.bigToday : ''}>{day}</span>
                <span className={TOKENS.calendar.bigMarksNarrow}>
                  <DayMarks marks={marks} />
                </span>
              </span>
              {marks && (
                <span className={TOKENS.calendar.bigInfo} aria-hidden="true">
                  {marks.inflow > 0 && <span className={TOKENS.calendar.inflow}>+{formatCents(marks.inflow)}</span>}
                  {marks.outflow > 0 && <span className={TOKENS.calendar.outflow}>-{formatCents(marks.outflow)}</span>}
                  {marks.openCount > 0 && <span className={TOKENS.calendar.bigOpen}>{openLabel(marks.openCount)}</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
