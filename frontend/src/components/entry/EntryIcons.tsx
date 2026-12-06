import { StatusIcon } from '@/design-system/StatusIcon';
import { TOKENS } from '@/design-system/tokens';
import { openState, STATUS_LABELS, type EntryGroupView } from '@/lib/entries';
import { todayISO } from '@/lib/format';
import { seriesTagLabel } from '@/lib/schedule';

interface EntryIconsProps {
  entry: Pick<EntryGroupView, 'payment_date' | 'approval_status' | 'entry_type' | 'competence_date' | 'series'>;
}

export function EntryIcons({ entry }: EntryIconsProps) {
  const open = openState(entry, todayISO());
  const series = entry.series;
  return (
    <span className={TOKENS.statusIcon.group}>
      {series?.kind === 'installments' && (
        <span title={seriesTagLabel(series, entry.entry_type)} className={TOKENS.statusIcon.installment}>
          {series.index + 1}/{series.count ?? '?'}
          <span className="sr-only"> {seriesTagLabel(series, entry.entry_type)}</span>
        </span>
      )}
      {series?.kind === 'recurring' && <StatusIcon name="recurring" label={seriesTagLabel(series, entry.entry_type)} />}
      {open && <StatusIcon name={open.overdue ? 'overdue' : 'open'} label={open.label} />}
      <StatusIcon name={entry.approval_status} label={STATUS_LABELS[entry.approval_status]} />
    </span>
  );
}
