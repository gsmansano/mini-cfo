import { TOKENS } from '@/design-system/tokens';
import type { EntryGroupView } from '@/lib/entries';
import { seriesTagLabel } from '@/lib/schedule';

export function SeriesTag({ entry }: { entry: Pick<EntryGroupView, 'series' | 'entry_type'> }) {
  if (!entry.series) return null;
  return <span className={`${TOKENS.status.base} ${TOKENS.status.series}`}>{seriesTagLabel(entry.series, entry.entry_type)}</span>;
}
