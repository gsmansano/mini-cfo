"use client";

import { useEffect, useState } from 'react';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { useFeeChanges } from '@/hooks/useCardFees';
import { describeFeeChange } from '@/lib/cardFees';
import { describeError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';

export function FeeHistory({ version }: { version: number }) {
  const [collapsed, setCollapsed] = useState(true);
  const changes = useFeeChanges(!collapsed);
  const { refetch } = changes;

  useEffect(() => {
    if (version > 0) refetch();
  }, [version, refetch]);
  const rows = (changes.data ?? []).flatMap((change) => {
    const text = describeFeeChange(change);
    return text ? [{ ...change, text }] : [];
  });

  return (
    <Card title="Histórico das taxas" isCollapsible isCollapsed={collapsed} onToggleCollapse={() => setCollapsed((value) => !value)}>
      <p className={TOKENS.settings.hint}>Toda mudança de modo ou de taxa fica guardada aqui, com quem mudou e quando.</p>
      {changes.error ? (
        <p role="alert" className={TOKENS.settings.error}>
          {describeError(changes.error)}
        </p>
      ) : !changes.data ? (
        <p className={TOKENS.settings.empty}>Carregando...</p>
      ) : rows.length === 0 ? (
        <p className={TOKENS.settings.empty}>Nenhuma mudança ainda.</p>
      ) : (
        <ul className={TOKENS.settings.history}>
          {rows.map((row) => (
            <li key={row.id} className={TOKENS.settings.historyRow}>
              <span className={TOKENS.settings.historyWhen}>{formatDateTime(row.changed_at)}</span>
              <span className={TOKENS.settings.historyText}>{row.text}</span>
              {row.changed_by_name && <span className={TOKENS.settings.historyWhen}>{row.changed_by_name}</span>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
