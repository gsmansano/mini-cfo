import { NavIcon } from '@/design-system/NavIcon';
import { TOKENS } from '@/design-system/tokens';
import {
  dayTitle,
  MONTH_NAMES,
  monthGrid,
  monthOf,
  monthParts,
  openLabel,
  stepMonth,
  WEEKDAY_INITIALS,
  yearOptions,
  type TotalsCents,
} from '@/lib/calendar';

interface MiniMonthProps {
  month: string;
  selected: string;
  today: string;
  totals: Map<string, TotalsCents>;
  onMonthChange: (month: string) => void;
  onSelect: (day: string) => void;
}

export function MiniMonth({ month, selected, today, totals, onMonthChange, onSelect }: MiniMonthProps) {
  const { year, monthIndex } = monthParts(month);

  return (
    <div>
      <div className={TOKENS.calendar.miniHeader}>
        <button type="button" aria-label="Mês anterior" title="Mês anterior" className={TOKENS.calendar.miniArrow} onClick={() => onMonthChange(stepMonth(month, -1))}>
          <NavIcon name="collapse" />
        </button>
        <select
          aria-label="Mês"
          value={monthIndex}
          onChange={(event) => onMonthChange(monthOf(year, Number(event.target.value)))}
          className={TOKENS.calendar.miniSelect}
        >
          {MONTH_NAMES.map((name, index) => (
            <option key={name} value={index}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Ano"
          value={year}
          onChange={(event) => onMonthChange(monthOf(Number(event.target.value), monthIndex))}
          className={TOKENS.calendar.miniSelect}
        >
          {yearOptions(today, year).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <button type="button" aria-label="Próximo mês" title="Próximo mês" className={TOKENS.calendar.miniArrow} onClick={() => onMonthChange(stepMonth(month, 1))}>
          <NavIcon name="expand" />
        </button>
      </div>

      <div className={TOKENS.calendar.miniWeekdays} aria-hidden="true">
        {WEEKDAY_INITIALS.map((label, index) => (
          <span key={index} className={TOKENS.calendar.miniWeekday}>
            {label}
          </span>
        ))}
      </div>
      <div className={TOKENS.calendar.miniGrid}>
        {monthGrid(month).map(({ date, day, inMonth }) => {
          const marks = totals.get(date);
          const isSelected = date === selected;
          const label = [
            dayTitle(date),
            marks?.entryCount ? `${marks.entryCount} ${marks.entryCount === 1 ? 'lançamento' : 'lançamentos'}` : '',
            marks?.openCount ? openLabel(marks.openCount) : '',
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <button
              key={date}
              type="button"
              aria-pressed={isSelected}
              aria-label={label}
              title={label}
              onClick={() => onSelect(date)}
              className={[
                TOKENS.calendar.miniDay,
                isSelected ? TOKENS.calendar.miniDaySelected : TOKENS.calendar.miniDayIdle,
                date === today ? TOKENS.calendar.miniDayToday : '',
                inMonth ? '' : TOKENS.calendar.miniDayOutside,
              ].join(' ')}
            >
              {day}
              <span className={TOKENS.calendar.miniMarks} aria-hidden="true">
                {marks && marks.entryCount > 0 && <span className={TOKENS.calendar.markEntries} />}
                {marks && marks.openCount > 0 && <span className={TOKENS.calendar.markOpen} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className={TOKENS.calendar.legend}>
        <span className={TOKENS.calendar.legendItem}>
          <span className={TOKENS.calendar.markEntries} aria-hidden="true" />
          Com lançamentos
        </span>
        <span className={TOKENS.calendar.legendItem}>
          <span className={TOKENS.calendar.markOpen} aria-hidden="true" />
          Em aberto
        </span>
      </div>
    </div>
  );
}
