import { calculateProductiveAverage, ProductiveTransaction } from './finance/productive_average';
import {
  calculateDailyAverage,
  calculateFixedBurnRate,
  calculateCashFlowRunway,
  DailyTotal,
  ExpenseEntry
} from './finance/metrics';

const mockDailyTotals: DailyTotal[] = [
  { date: '2026-06-01', netAmount: 1500 },
  { date: '2026-06-02', netAmount: 2000 },
  { date: '2026-06-03', netAmount: -500 },
  { date: '2026-06-04', netAmount: 3000 },
  { date: '2026-06-05', netAmount: 1000 },
];

const mockExpenses: ExpenseEntry[] = [
  { amount: 5000, isFixed: true },
  { amount: 200, isFixed: false },
  { amount: 1500, isFixed: true },
  { amount: 800, isFixed: true },
  { amount: 300, isFixed: false },
];

const currentLiquidity = 25000;

console.log('--- Core Math Engine Test Execution ---');

const dailyAvg3Days = calculateDailyAverage(mockDailyTotals, 3);
console.log(`Daily Average (3 Days Window): ${dailyAvg3Days.toFixed(2)}`);

const dailyAvg7Days = calculateDailyAverage(mockDailyTotals, 7);
console.log(`Daily Average (7 Days Window): ${dailyAvg7Days.toFixed(2)}`);

const fixedBurn = calculateFixedBurnRate(mockExpenses);
console.log(`Fixed Burn Rate: ${fixedBurn.toFixed(2)}`);

const dailyBurnRate = fixedBurn / 30;
const runwayDays = calculateCashFlowRunway(currentLiquidity, dailyBurnRate);
console.log(`Cash Flow Runway (Days): ${runwayDays.toFixed(2)}`);

const mockProductiveTransactions: ProductiveTransaction[] = [
  { date: '2026-06-01', revenue: 1500.50 },
  { date: '2026-06-02', revenue: 2000.00 },
  { date: '2026-06-03', revenue: 500.00 },
  { date: '2026-06-04', revenue: 3000.75 },
  { date: '2026-06-05', revenue: 1000.25 },
  { date: '2026-06-06', revenue: 1500.00 },
  { date: '2026-06-07', revenue: 800.00 },
];

const mockClosedDates: string[] = ['2026-06-03', '2026-06-10'];

const productiveAvg = calculateProductiveAverage(
  mockProductiveTransactions,
  '2026-06-01',
  '2026-06-07',
  mockClosedDates
);

console.log('--- Productive Average ---');
console.log(`Productive Daily Average: ${productiveAvg.toFixed(2)}`);
console.log('--- Tests Complete ---');
