import { Hono } from 'hono';
import { fetchLedgerEntries, fetchCalendarExceptions } from '../db/client';
import { calculateDailyAverage, calculateFixedBurnRate, calculateCashFlowRunway } from '../core/finance/metrics';
import { calculateProductiveAverage } from '../core/finance/productive_average';
import { canReadReports } from '../core/finance/permissions';
import { createError } from '../utils/errors';

export const metricsRoute = new Hono();

metricsRoute.get('/', async (c) => {
  const user = c.get('user');
  if (!canReadReports(user.role)) {
    return c.json(createError('FORBIDDEN', 'Only the owner can do this'), 403);
  }
  const query = c.req.query();
  const now = new Date();
  
  const defaultStartDate = new Date(now.getUTCFullYear(), 0, 1).toISOString().split('T')[0];
  const defaultEndDate = now.toISOString().split('T')[0];
  
  const startDate = query.startDate || defaultStartDate;
  const endDate = query.endDate || defaultEndDate;

  const [ledgerEntries, calendarExceptions] = await Promise.all([
    fetchLedgerEntries(user.businessId, startDate, endDate),
    fetchCalendarExceptions(user.businessId, startDate, endDate)
  ]);

  const closedDates = calendarExceptions.map(e => {
    const d = new Date(e.context_date);
    return d.toISOString().split('T')[0];
  });

  const productiveTransactions = ledgerEntries
    .filter(e => e.entry_type === 'inflow')
    .map(e => {
      const d = new Date(e.competence_date);
      return {
        date: d.toISOString().split('T')[0],
        revenue: Number(e.amount)
      };
    });

  const mediaProdutiva = calculateProductiveAverage(
    productiveTransactions,
    startDate,
    endDate,
    closedDates
  );

  const dailyTotalsMap = new Map<string, number>();
  
  ledgerEntries.forEach(e => {
    const dateObj = e.payment_date ? new Date(e.payment_date) : new Date(e.competence_date);
    const dateStr = dateObj.toISOString().split('T')[0];
    const amount = Number(e.amount) * (e.entry_type === 'inflow' ? 1 : -1);
    
    dailyTotalsMap.set(dateStr, (dailyTotalsMap.get(dateStr) || 0) + amount);
  });

  const dailyTotals = Array.from(dailyTotalsMap.entries())
    .map(([date, netAmount]) => ({ date, netAmount }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${endDate}T00:00:00Z`).getTime();
  const daysWindow = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);

  const mediaDiaria = calculateDailyAverage(dailyTotals, daysWindow);

  const expenseEntries = ledgerEntries
    .filter(e => e.entry_type === 'outflow')
    .map(e => ({
      amount: Number(e.amount),
      isFixed: true
    }));

  const burnRate = calculateFixedBurnRate(expenseEntries);
  const dailyNetBurn = burnRate / daysWindow;

  let availableLiquidity = 0;
  ledgerEntries.forEach(e => {
    const amount = Number(e.amount);
    if (e.entry_type === 'inflow') {
      availableLiquidity += amount;
    } else {
      availableLiquidity -= amount;
    }
  });

  const runway = calculateCashFlowRunway(availableLiquidity, dailyNetBurn);

  return c.json({
    mediaDiaria,
    burnRate,
    runway,
    mediaProdutiva
  });
});
