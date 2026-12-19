"use client";

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { PageHeader } from '@/components/PageHeader';
import { BreakdownList } from '@/components/dashboard/BreakdownList';
import { FlowChart } from '@/components/dashboard/FlowChart';
import { MonthExtremes } from '@/components/dashboard/MonthExtremes';
import { PeriodPicker } from '@/components/dashboard/PeriodPicker';
import { StatCard } from '@/components/dashboard/StatCard';
import { DashSection } from '@/components/dashboard/DashSection';
import { useOpenSections } from '@/hooks/useOpenSections';
import { useStoredFlag } from '@/hooks/useStoredFlag';
import { useFinancialMetrics } from '@/hooks/useFinancialMetrics';
import { cardLabel } from '@/lib/cardFees';
import { useSavedCards } from '@/hooks/useSavedCards';
import {
  cardFeeLines,
  chartBuckets,
  chartGranularity,
  countLabel,
  expenseTypeLabel,
  hasEntries,
  initialSelection,
  paymentMethodLabel,
  periodCaption,
  personalNote,
  toMetricsPeriod,
  toRows,
  weekdayRows,
  type FinancialMetrics,
  type OpenTotal,
  type PeriodChoice,
} from '@/lib/dashboard';
import { describeError } from '@/lib/errors';
import { formatMoney, todayISO, toCents } from '@/lib/format';

const LEDGER_OPEN_PATH = '/ledger?view=open';
const SECTIONS_KEY = 'dashboard-sections';
const HIDE_PERSONAL_KEY = 'dashboard-hide-personal';

function openHint(open: OpenTotal): string {
  return countLabel(open.count);
}

function overdueSummary(open: FinancialMetrics['open']): string | undefined {
  const count = open.overdue.to_receive.count + open.overdue.to_pay.count;
  if (count === 0) return undefined;
  return count === 1 ? '1 vencido' : `${count} vencidos`;
}

function Overview({ metrics, choice }: { metrics: FinancialMetrics; choice: PeriodChoice }) {
  const { period, totals, averages, open, fixed_costs: fixed } = metrics;
  const net = toCents(totals.net) ?? 0;
  const sections = useOpenSections(SECTIONS_KEY);
  const buckets = useMemo(() => {
    const granularity = chartGranularity(choice, period.from, period.to);
    return chartBuckets(metrics.series[granularity], granularity, period.from, period.to);
  }, [metrics, choice, period.from, period.to]);
  const empty = !hasEntries(metrics);
  const fees = cardFeeLines(metrics.card_fees);
  const personal = personalNote(metrics.personal);
  const savedCards = useSavedCards().list;
  const methodLabel = useMemo(() => {
    const cards = [...(savedCards?.cards ?? []), ...(savedCards?.deleted ?? [])];
    return paymentMethodLabel(new Map(cards.map((card) => [card.id, cardLabel(card)])));
  }, [savedCards]);
  const section = (key: string) => ({ open: sections.isOpen(key), onToggle: () => sections.toggle(key) });

  return (
    <>
      <div className={TOKENS.dashboard.statGrid}>
        <StatCard label="Entradas" value={formatMoney(totals.inflow)} tone="inflow" hint="Dinheiro que entrou" />
        <StatCard label="Saídas" value={formatMoney(totals.outflow)} tone="outflow" hint="Dinheiro que saiu" />
        <StatCard label="Saldo" value={formatMoney(totals.net)} tone={net < 0 ? 'outflow' : 'inflow'} hint="Entradas menos saídas" />
      </div>

      {(fees.total || fees.turnedOn || personal) && (
        <div className={TOKENS.dashboard.feeNotes}>
          {personal && <p>{personal}</p>}
          {fees.total && <p>{fees.total}</p>}
          {fees.turnedOn && <p>{fees.turnedOn}</p>}
        </div>
      )}

      {empty && (
        <Card>
          <p className={TOKENS.dashboard.empty}>Nada lançado neste período.</p>
        </Card>
      )}

      <div className={TOKENS.dashboard.sections}>
        <DashSection title="Em aberto" summary={overdueSummary(open)} summaryTone="alert" {...section('open')}>
          <div className={TOKENS.dashboard.statGrid}>
            <StatCard label="A receber no período" value={formatMoney(open.to_receive.total)} hint={openHint(open.to_receive)} />
            <StatCard label="A pagar no período" value={formatMoney(open.to_pay.total)} hint={openHint(open.to_pay)} />
            <StatCard label="Vencidos">
              <div className={TOKENS.dashboard.statLines}>
                <p className={TOKENS.dashboard.statLine}>
                  <span>A receber ({open.overdue.to_receive.count})</span>
                  <span className={TOKENS.colors.emerald}>{formatMoney(open.overdue.to_receive.total)}</span>
                </p>
                <p className={TOKENS.dashboard.statLine}>
                  <span>A pagar ({open.overdue.to_pay.count})</span>
                  <span className={TOKENS.colors.rose}>{formatMoney(open.overdue.to_pay.total)}</span>
                </p>
              </div>
              <Link href={LEDGER_OPEN_PATH} className={TOKENS.dashboard.link}>
                Ver no histórico
              </Link>
            </StatCard>
          </div>
        </DashSection>

        {!empty && (
          <>
            <DashSection title="Médias e custos fixos" {...section('averages')}>
              <div className={TOKENS.dashboard.statGrid}>
                <StatCard label="Média por dia" value={formatMoney(averages.inflow_per_day)} hint="Entradas divididas pelos dias do período até hoje" />
                <StatCard label="Média por dia com venda" value={formatMoney(averages.inflow_per_active_day)} hint="Só os dias em que entrou dinheiro" />
                <StatCard label="Custos fixos" value={formatMoney(fixed.total)} hint={`Média de ${formatMoney(fixed.average_per_month)} por mês`} />
              </div>
            </DashSection>

            <DashSection title="Gráfico de entradas e saídas" {...section('chart')}>
              <FlowChart buckets={buckets} />
            </DashSection>

            <DashSection title="Melhor e pior mês" {...section('extremes')}>
              <MonthExtremes inflow={metrics.extremes.inflow} outflow={metrics.extremes.outflow} />
            </DashSection>

            <DashSection title="Por categoria, grupo e forma de pagamento" {...section('breakdowns')}>
              <div className={TOKENS.dashboard.breakdownGrid}>
                <Card title="Entradas por categoria">
                  <BreakdownList rows={toRows(metrics.by_category.inflow)} flow="inflow" />
                </Card>
                <Card title="Saídas por categoria">
                  <BreakdownList rows={toRows(metrics.by_category.outflow)} flow="outflow" />
                </Card>
                <Card title="Saídas por grupo">
                  <BreakdownList rows={toRows(metrics.by_group)} flow="outflow" />
                </Card>
                <Card title="Saídas por tipo">
                  <BreakdownList rows={toRows(metrics.by_expense_type, expenseTypeLabel)} flow="outflow" />
                </Card>
                <Card title="Formas de pagamento">
                  <div className={TOKENS.dashboard.splitLists}>
                    <div>
                      <p className={TOKENS.dashboard.subTitle}>Entradas</p>
                      <BreakdownList rows={toRows(metrics.by_payment_method.inflow, methodLabel)} flow="inflow" />
                    </div>
                    <div>
                      <p className={TOKENS.dashboard.subTitle}>Saídas</p>
                      <BreakdownList rows={toRows(metrics.by_payment_method.outflow, methodLabel)} flow="outflow" />
                    </div>
                  </div>
                </Card>
                <Card title="Média de entradas por dia da semana">
                  <BreakdownList rows={weekdayRows(metrics.by_weekday)} flow="inflow" mode="relative" />
                </Card>
              </div>
            </DashSection>
          </>
        )}
      </div>
    </>
  );
}

export function DashboardScreen() {
  const today = todayISO();
  const [selection, setSelection] = useState(() => initialSelection(today));
  const hidePersonal = useStoredFlag(HIDE_PERSONAL_KEY);
  const period = useMemo(() => (hidePersonal.ready ? toMetricsPeriod(selection) : null), [selection, hidePersonal.ready]);
  const { metrics, error, isLoading, refetch } = useFinancialMetrics(period, today, hidePersonal.on);

  return (
    <>
      <PageHeader
        title="Painel"
        description="Como o dinheiro do negócio se comportou no período."
        actions={
          <button
            type="button"
            aria-pressed={hidePersonal.on}
            onClick={hidePersonal.toggle}
            className={`${TOKENS.ledger.toggle} ${hidePersonal.on ? TOKENS.ledger.toggleOn : TOKENS.ledger.toggleOff}`}
          >
            Esconder gastos pessoais
          </button>
        }
      />
      <div className={TOKENS.dashboard.screen}>
        <Card noPadding className={TOKENS.dashboard.periodCard}>
          <PeriodPicker
            selection={selection}
            today={today}
            onChange={setSelection}
            caption={metrics ? periodCaption(metrics.period) : undefined}
          />
        </Card>

        {error && (
          <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
            <p>{describeError(error)}</p>
            <Button type="button" variant="outline" size="sm" onClick={refetch} className={TOKENS.feedback.retry}>
              Tentar de novo
            </Button>
          </div>
        )}

        {!metrics && isLoading && <p className={TOKENS.dashboard.empty}>Carregando os números…</p>}

        {metrics && <Overview metrics={metrics} choice={selection.choice} />}
      </div>
    </>
  );
}
