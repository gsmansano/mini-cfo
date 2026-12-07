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
import { BusinessSettings } from './business/BusinessSettings';
import { CardsSettings } from './cards/CardsSettings';
import { CategorySection } from './CategorySection';
import { DeletedCategories } from './DeletedCategories';
import type { OpenForm } from './openForm';

type Tab = 'categories' | 'cards' | 'business';

const TABS: { id: Tab; label: string; description: string }[] = [
  { id: 'categories', label: 'Categorias', description: 'Categorias e grupos usados ao lançar.' },
  { id: 'cards', label: 'Cartões', description: 'Taxas da maquininha nas vendas e os cartões da empresa.' },
  { id: 'business', label: 'Empresa', description: 'Os dados da empresa e quem usa o app.' },
];

export function SettingsScreen() {
  const [tab, setTab] = useState<Tab>('categories');
  const current = TABS.find((item) => item.id === tab) ?? TABS[0];

  return (
    <div className={TOKENS.settings.screen}>
      <PageHeader title="Configurações" description={current.description} />
      <div role="tablist" aria-label="Seções das configurações" className={TOKENS.settings.tabs}>
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`${TOKENS.ledger.toggle} ${tab === item.id ? TOKENS.ledger.toggleOn : TOKENS.ledger.toggleOff}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'categories' && <CategoriesSettings />}
      {tab === 'cards' && <CardsSettings />}
      {tab === 'business' && <BusinessSettings />}
    </div>
  );
}

function CategoriesSettings() {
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
      {manage.error ? (
        <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
          <p>{describeError(manage.error)}</p>
          <Button type="button" variant="outline" size="sm" onClick={manage.refetch} className={TOKENS.feedback.retry}>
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
