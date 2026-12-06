import { TOKENS } from '@/design-system/tokens';
import { formatRate, type FeeTableView } from '@/lib/cardFees';

export function RatesSummary({ table }: { table: FeeTableView }) {
  return (
    <p className={TOKENS.settings.rateList}>
      <span>{`Débito ${formatRate(table.debit_rate)}`}</span>
      {table.credit_rates.map((rate) => (
        <span key={rate.installments}>{`${rate.installments}x ${rate.is_estimate ? '≈ ' : ''}${formatRate(rate.rate)}`}</span>
      ))}
    </p>
  );
}
