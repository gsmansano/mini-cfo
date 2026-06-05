export type DailyTotal = {
  date: string;
  netAmount: number;
};

export function calculateDailyAverage(dailyTotals: DailyTotal[], daysWindow: number): number {
  if (daysWindow <= 0 || dailyTotals.length === 0) {
    return 0;
  }
  
  const relevantTotals = dailyTotals.slice(-daysWindow);
  const totalSum = relevantTotals.reduce((sum, day) => sum + day.netAmount, 0);
  
  return totalSum / daysWindow;
}

export type ExpenseEntry = {
  amount: number;
  isFixed: boolean;
};

export function calculateFixedBurnRate(expenses: ExpenseEntry[]): number {
  return expenses
    .filter((expense) => expense.isFixed)
    .reduce((total, expense) => total + Math.abs(expense.amount), 0);
}

export function calculateCashFlowRunway(availableLiquidity: number, dailyNetBurn: number): number {
  if (dailyNetBurn <= 0) {
    return Infinity;
  }
  
  return availableLiquidity / dailyNetBurn;
}
