export type ProductiveTransaction = {
  date: string;
  revenue: number;
};

export function calculateProductiveAverage(
  transactions: ProductiveTransaction[],
  startDate: string,
  endDate: string,
  closedDates: string[]
): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  
  const closedSet = new Set(closedDates);
  const revenueMap = new Map<string, number>();
  
  for (const t of transactions) {
    const currentCents = revenueMap.get(t.date) || 0;
    revenueMap.set(t.date, currentCents + Math.round(t.revenue * 100));
  }
  
  let activeDaysCount = 0;
  let validRevenueCents = 0;
  
  const current = new Date(start.getTime());
  
  while (current.getTime() <= end.getTime()) {
    const dateStr = current.toISOString().split('T')[0];
    const isSunday = current.getUTCDay() === 0;
    
    if (!isSunday && !closedSet.has(dateStr)) {
      activeDaysCount++;
      validRevenueCents += revenueMap.get(dateStr) || 0;
    }
    
    current.setUTCDate(current.getUTCDate() + 1);
  }
  
  if (activeDaysCount === 0) {
    return 0;
  }
  
  return (validRevenueCents / activeDaysCount) / 100;
}
