import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { LEDGER_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/lib/ledger';

interface LedgerPagerProps {
  offset: number;
  shown: number;
  total: number;
  isLoading: boolean;
  pageSize?: number;
  onGoTo: (offset: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export function LedgerPager({ offset, shown, total, isLoading, pageSize = LEDGER_PAGE_SIZE, onGoTo, onPageSizeChange }: LedgerPagerProps) {
  const hasPrevious = offset > 0;
  const hasNext = offset + shown < total;
  const canResize = Boolean(onPageSizeChange) && total > PAGE_SIZE_OPTIONS[0];
  if (!hasPrevious && !hasNext && !canResize) return null;
  return (
    <div className={TOKENS.ledger.pager}>
      <div className={TOKENS.ledger.pagerInfo}>
        <span className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>
          Página {Math.floor(offset / pageSize) + 1} de {Math.max(1, Math.ceil(total / pageSize))}
        </span>
        {canResize && onPageSizeChange && (
          <label className={TOKENS.ledger.pageSize}>
            <span>Mostrar</span>
            <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} className={TOKENS.ledger.pageSizeSelect}>
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
            <span>por página</span>
          </label>
        )}
      </div>
      {(hasPrevious || hasNext) && (
        <div className={TOKENS.ledger.pagerButtons}>
          <Button type="button" variant="outline" size="compact" disabled={!hasPrevious || isLoading} onClick={() => onGoTo(offset - pageSize)}>
            Anterior
          </Button>
          <Button type="button" variant="outline" size="compact" disabled={!hasNext || isLoading} onClick={() => onGoTo(offset + pageSize)}>
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}
