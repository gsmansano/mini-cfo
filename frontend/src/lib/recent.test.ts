import { describe, expect, it } from 'vitest';
import type { EntryGroupView, EntrySeriesTag } from './entries';
import { groupRecentEntries, seriesRowLabel, seriesRowTotalCents } from './recent';

function entry(id: string, total: string, series: EntrySeriesTag | null = null): EntryGroupView {
  return {
    entry_group_id: id,
    business_id: 'b',
    description: id,
    entry_type: 'outflow',
    competence_date: '2026-12-06',
    payment_date: null,
    approval_status: 'pending',
    total,
    items: [],
    payments: [],
    series,
    created_by_user_id: 'u',
    created_at: '2026-12-06T10:00:00Z',
    updated_at: '2026-12-06T10:00:00Z',
  };
}

const plan = (index: number): EntrySeriesTag => ({ id: 'plan', kind: 'installments', index, count: 3 });

describe('groupRecentEntries', () => {
  it('joins the installments of one plan into one row, in installment order', () => {
    const rows = groupRecentEntries([entry('c', '10.00', plan(2)), entry('a', '10.00', plan(0)), entry('x', '5.00'), entry('b', '10.01', plan(1))], 5);
    expect(rows.map((row) => row.kind)).toEqual(['series', 'single']);
    const first = rows[0];
    if (first.kind !== 'series') throw new Error('expected a series row');
    expect(first.entries.map((item) => item.entry_group_id)).toEqual(['a', 'b', 'c']);
    expect(seriesRowTotalCents(first)).toBe(3001);
    expect(seriesRowLabel(first)).toBe('Parcelado em 3x');
  });

  it('caps the rows but still gathers later members of a shown plan', () => {
    const rows = groupRecentEntries([entry('a', '1.00', plan(0)), entry('x', '1.00'), entry('y', '1.00'), entry('b', '1.00', plan(1))], 2);
    expect(rows).toHaveLength(2);
    expect(rows[0].kind === 'series' && rows[0].entries).toHaveLength(2);
  });

  it('shows a lone member of a series as a single row', () => {
    expect(groupRecentEntries([entry('a', '1.00', plan(0))], 5)[0].kind).toBe('single');
  });

  it('gives no plan total when some installments are missing', () => {
    const [row] = groupRecentEntries([entry('a', '1.00', plan(0)), entry('b', '1.00', plan(1))], 5);
    if (row.kind !== 'series') throw new Error('expected a series row');
    expect(seriesRowTotalCents(row)).toBeNull();
  });
});
