import { NavIcon } from '@/design-system/NavIcon';
import { TOKENS } from '@/design-system/tokens';
import { MONTH_NAMES, monthOf, monthParts, stepMonth, yearOptions } from '@/lib/calendar';

interface MonthPickerProps {
  month: string;
  today: string;
  onMonthChange: (month: string) => void;
}

export function MonthPicker({ month, today, onMonthChange }: MonthPickerProps) {
  const { year, monthIndex } = monthParts(month);

  return (
    <div className={TOKENS.calendar.monthPicker}>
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
        className={TOKENS.calendar.yearSelect}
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
  );
}
