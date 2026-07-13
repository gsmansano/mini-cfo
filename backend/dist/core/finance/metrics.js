export function calculateDailyAverage(dailyTotals, daysWindow) {
    if (daysWindow <= 0 || dailyTotals.length === 0) {
        return 0;
    }
    const relevantTotals = dailyTotals.slice(-daysWindow);
    const totalSum = relevantTotals.reduce((sum, day) => sum + day.netAmount, 0);
    return totalSum / daysWindow;
}
export function calculateFixedBurnRate(expenses) {
    return expenses
        .filter((expense) => expense.isFixed)
        .reduce((total, expense) => total + Math.abs(expense.amount), 0);
}
export function calculateCashFlowRunway(availableLiquidity, dailyNetBurn) {
    if (dailyNetBurn <= 0) {
        return Infinity;
    }
    return availableLiquidity / dailyNetBurn;
}
