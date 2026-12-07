"use client";

import { totalsQuery, type CalendarRange, type CalendarTotalsResponse } from '@/lib/calendar';
import { useRole } from '@/state/session';
import { useApiQuery } from './useApiQuery';

export function useCalendarTotals(range: CalendarRange) {
  const { role } = useRole();
  return useApiQuery<CalendarTotalsResponse>(totalsQuery(range), { enabled: role === 'owner' });
}
