import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { monthTitle, type MonthExtremes as Extremes } from '@/lib/dashboard';
import { formatMoney } from '@/lib/format';

function Pair({ title, extremes, highLabel, lowLabel }: { title: string; extremes: Extremes; highLabel: string; lowLabel: string }) {
  if (!extremes) return null;
  return (
    <div>
      <p className={TOKENS.dashboard.subTitle}>{title}</p>
      <div className={TOKENS.dashboard.statLines}>
        <p className={TOKENS.dashboard.statLine}>
          <span>
            {highLabel}: {monthTitle(extremes.highest.key)}
          </span>
          <span>{formatMoney(extremes.highest.value)}</span>
        </p>
        <p className={TOKENS.dashboard.statLine}>
          <span>
            {lowLabel}: {monthTitle(extremes.lowest.key)}
          </span>
          <span>{formatMoney(extremes.lowest.value)}</span>
        </p>
      </div>
    </div>
  );
}

export function MonthExtremes({ inflow, outflow }: { inflow: Extremes; outflow: Extremes }) {
  if (!inflow && !outflow) return null;
  return (
    <Card title="Melhor e pior mês">
      <div className={TOKENS.dashboard.extremes}>
        <Pair title="Entradas" extremes={inflow} highLabel="Melhor" lowLabel="Pior" />
        <Pair title="Saídas" extremes={outflow} highLabel="Maior" lowLabel="Menor" />
      </div>
    </Card>
  );
}
