import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { LEDGER_PAGE_SIZE } from '@/lib/ledger';

interface LedgerPagerProps {
  offset: number;
  shown: number;
  total: number;
  isLoading: boolean;
  onGoTo: (offset: number) => void;
}

export function LedgerPager({ offset, shown, total, isLoading, onGoTo }: LedgerPagerProps) {
  const hasPrevious = offset > 0;
  const hasNext = offset + shown < total;
  if (!hasPrevious && !hasNext) return null;
  return (
    <div className={TOKENS.ledger.pager}>
      <span className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>
        Página {Math.floor(offset / LEDGER_PAGE_SIZE) + 1} de {Math.max(1, Math.ceil(total / LEDGER_PAGE_SIZE))}
      </span>
      <div className={TOKENS.ledger.pagerButtons}>
        <Button type="button" variant="outline" size="md" disabled={!hasPrevious || isLoading} onClick={() => onGoTo(offset - LEDGER_PAGE_SIZE)}>
          Anterior
        </Button>
        <Button type="button" variant="outline" size="md" disabled={!hasNext || isLoading} onClick={() => onGoTo(offset + LEDGER_PAGE_SIZE)}>
          Próxima
        </Button>
      </div>
    </div>
  );
}
