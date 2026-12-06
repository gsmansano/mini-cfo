"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { NoticeLine } from '@/components/NoticeLine';
import { PageHeader } from '@/components/PageHeader';
import { useCategoryManagement } from '@/hooks/useCategoryManagement';
import type { Notice } from '@/hooks/useLedgerActions';
import { describeError } from '@/lib/errors';
import { CategorySection } from './CategorySection';
import { DeletedCategories } from './DeletedCategories';
import type { OpenForm } from './openForm';

export function SettingsScreen() {
  const manage = useCategoryManagement();
  const [open, setOpenState] = useState<OpenForm | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const setOpen = (next: OpenForm | null) => {
    if (next) setNotice(null);
    setOpenState(next);
  };
  const notify = (text: string) => setNotice({ kind: 'success', text });
  const panel = { manage, open, setOpen, notify };

  return (
    <div className={TOKENS.settings.screen}>
      <PageHeader title="Configurações" description="Categorias e grupos usados ao lançar." />
      {manage.error ? (
        <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          <p>{describeError(manage.error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={manage.refetch} className="mt-2">
            Tentar de novo
          </Button>
        </div>
      ) : !manage.tree ? (
        <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>
      ) : (
        <>
          <Card title="Categorias">
            <div className={TOKENS.settings.screen}>
              <NoticeLine notice={notice} />
              <div className={TOKENS.settings.sections}>
                <CategorySection direction="inflow" {...panel} />
                <CategorySection direction="outflow" {...panel} />
              </div>
            </div>
          </Card>
          <DeletedCategories {...panel} />
        </>
      )}
    </div>
  );
}
