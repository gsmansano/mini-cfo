"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { foldTop, share, type BreakdownRow } from '@/lib/dashboard';
import { formatCents } from '@/lib/format';

interface BreakdownListProps {
  rows: BreakdownRow[];
  flow: 'inflow' | 'outflow';
  mode?: 'share' | 'relative';
  emptyText?: string;
}

export function BreakdownList({ rows, flow, mode = 'share', emptyText = 'Nada neste período.' }: BreakdownListProps) {
  const [showAll, setShowAll] = useState(false);
  const total = rows.reduce((sum, row) => sum + row.cents, 0);
  const max = rows.reduce((top, row) => Math.max(top, row.cents), 0);

  if (total === 0) {
    return <p className={TOKENS.dashboard.empty}>{emptyText}</p>;
  }

  const shown = mode === 'share' && !showAll ? foldTop(rows) : rows;
  const folded = shown.length < rows.length;
  const barClass = flow === 'inflow' ? TOKENS.dashboard.barInflow : TOKENS.dashboard.barOutflow;

  return (
    <div>
      <ul className={TOKENS.dashboard.list}>
        {shown.map((row) => {
          const width = mode === 'share' ? share(row.cents, total) : share(row.cents, max);
          return (
            <li key={row.key} className={TOKENS.dashboard.listRow}>
              <div className={TOKENS.dashboard.listTop}>
                <span className={TOKENS.dashboard.listLabel}>{row.label}</span>
                <span className={TOKENS.dashboard.listValue}>
                  {row.cents > 0 ? formatCents(row.cents) : '—'}
                  {mode === 'share' && <span className={TOKENS.dashboard.listShare}>{share(row.cents, total)}%</span>}
                </span>
              </div>
              <div className={TOKENS.dashboard.track} aria-hidden="true">
                <div className={barClass} style={{ width: `${width}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      {(folded || showAll) && (
        <Button type="button" variant="outline" size="sm" className={TOKENS.dashboard.moreButton} onClick={() => setShowAll((value) => !value)}>
          {showAll ? 'Ver menos' : `Ver todas (${rows.length})`}
        </Button>
      )}
    </div>
  );
}
