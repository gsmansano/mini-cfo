import { TOKENS } from '@/design-system/tokens';
import type { TotalsCents } from '@/lib/calendar';

export function DayMarks({ marks }: { marks: TotalsCents | undefined }) {
  return (
    <span className={TOKENS.calendar.miniMarks} aria-hidden="true">
      {marks && marks.entryCount > 0 && <span className={TOKENS.calendar.markEntries} />}
      {marks && marks.openCount > 0 && <span className={TOKENS.calendar.markOpen} />}
    </span>
  );
}

export function MarksLegend() {
  return (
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
  );
}
