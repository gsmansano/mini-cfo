import type { EntryGroupView, SeriesKind } from './entries';
import { toCents } from './format';

export type RecentRow =
  | { kind: 'single'; entry: EntryGroupView }
  | { kind: 'series'; seriesId: string; seriesKind: SeriesKind; count: number | null; entries: EntryGroupView[] };

export function groupRecentEntries(entries: EntryGroupView[], maxRows: number): RecentRow[] {
  const rows: RecentRow[] = [];
  const bySeries = new Map<string, EntryGroupView[]>();
  for (const entry of entries) {
    const series = entry.series;
    const grouped = series ? bySeries.get(series.id) : undefined;
    if (grouped) {
      grouped.push(entry);
      continue;
    }
    if (rows.length >= maxRows) continue;
    if (!series) {
      rows.push({ kind: 'single', entry });
      continue;
    }
    const members = [entry];
    bySeries.set(series.id, members);
    rows.push({ kind: 'series', seriesId: series.id, seriesKind: series.kind, count: series.count, entries: members });
  }
  return rows.map((row) => {
    if (row.kind === 'single') return row;
    if (row.entries.length === 1) return { kind: 'single', entry: row.entries[0] };
    const sorted = [...row.entries].sort((a, b) => (a.series?.index ?? 0) - (b.series?.index ?? 0));
    return { ...row, entries: sorted };
  });
}

export function seriesRowTotalCents(row: Extract<RecentRow, { kind: 'series' }>): number | null {
  if (row.seriesKind !== 'installments' || row.count !== row.entries.length) return null;
  let total = 0;
  for (const entry of row.entries) {
    const cents = toCents(entry.total);
    if (cents === null) return null;
    total += cents;
  }
  return total;
}

export function seriesRowLabel(row: Extract<RecentRow, { kind: 'series' }>): string {
  if (row.seriesKind === 'installments') return `Parcelado em ${row.count ?? row.entries.length}x`;
  return 'Recorrente';
}

export function seriesRowToggle(row: Extract<RecentRow, { kind: 'series' }>, open: boolean): string {
  if (open) return 'Esconder';
  return row.seriesKind === 'installments' ? `Ver as ${row.entries.length} parcelas` : `Ver as ${row.entries.length} datas`;
}
