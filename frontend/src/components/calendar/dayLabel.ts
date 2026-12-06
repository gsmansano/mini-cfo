import { dayTitle, openLabel, type TotalsCents } from '@/lib/calendar';

export function dayLabel(date: string, marks: TotalsCents | undefined): string {
  return [
    dayTitle(date),
    marks?.entryCount ? `${marks.entryCount} ${marks.entryCount === 1 ? 'lançamento' : 'lançamentos'}` : '',
    marks?.openCount ? openLabel(marks.openCount) : '',
  ]
    .filter(Boolean)
    .join(', ');
}
