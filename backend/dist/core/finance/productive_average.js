export function calculateProductiveAverage(transactions, startDate, endDate, closedDates) {
    const start = new Date(`${startDate}T00:00:00Z`);
    const end = new Date(`${endDate}T00:00:00Z`);
    const closedSet = new Set(closedDates);
    const revenueMap = new Map();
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
