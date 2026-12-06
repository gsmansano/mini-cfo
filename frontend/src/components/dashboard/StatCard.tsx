import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';

export type StatTone = 'inflow' | 'outflow' | 'neutral';

const TONE_CLASS: Record<StatTone, string> = {
  inflow: TOKENS.colors.emerald,
  outflow: TOKENS.colors.rose,
  neutral: TOKENS.dashboard.statNeutral,
};

interface StatCardProps {
  label: string;
  value?: string;
  tone?: StatTone;
  hint?: string;
  children?: React.ReactNode;
}

export function StatCard({ label, value, tone = 'neutral', hint, children }: StatCardProps) {
  return (
    <Card noPadding className={TOKENS.dashboard.statCard}>
      <div className={TOKENS.dashboard.statHead}>
        <p className={TOKENS.typography.label}>{label}</p>
        {value !== undefined && <p className={`${TOKENS.dashboard.statValue} ${TONE_CLASS[tone]}`}>{value}</p>}
      </div>
      {hint && <p className={TOKENS.dashboard.statHint}>{hint}</p>}
      {children}
    </Card>
  );
}
