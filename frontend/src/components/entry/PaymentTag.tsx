import { TOKENS } from '@/design-system/tokens';
import { openState, paidOnLabel, type EntryGroupView } from '@/lib/entries';
import { todayISO } from '@/lib/format';

interface PaymentTagProps {
  entry: Pick<EntryGroupView, 'payment_date' | 'approval_status' | 'entry_type' | 'competence_date'>;
}

export function PaymentTag({ entry }: PaymentTagProps) {
  const open = openState(entry, todayISO());
  if (open) {
    return <span className={`${TOKENS.status.base} ${open.overdue ? TOKENS.status.overdue : TOKENS.status.open}`}>{open.label}</span>;
  }
  const paidOn = paidOnLabel(entry);
  return paidOn ? <span className={`${TOKENS.status.base} ${TOKENS.status.paid}`}>{paidOn}</span> : null;
}
