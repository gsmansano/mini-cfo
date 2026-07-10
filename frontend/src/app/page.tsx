"use client";

import { useState } from 'react';
import { Card } from '@/design-system/Card';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';

export default function Dashboard() {
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({
    caixa: false,
    media: false,
    contas: false,
    runway: false,
  });

  const toggleCollapse = (cardKey: string) => {
    setCollapsedCards((prev) => ({
      ...prev,
      [cardKey]: !prev[cardKey],
    }));
  };

  const mockTransactions = [
    { id: '1', date: '2026-07-09', desc: 'Consulta Veterinária Checkup', amount: 150.00, type: 'inflow' },
    { id: '2', date: '2026-07-08', desc: 'Compra de Medicamento Lote A', amount: 450.00, type: 'outflow' },
    { id: '3', date: '2026-07-07', desc: 'Vacina V10 Clínico', amount: 120.00, type: 'inflow' },
    { id: '4', date: '2026-07-05', desc: 'Aluguel Comercial Junho', amount: 3000.00, type: 'outflow' },
  ];

  return (
    <div className={TOKENS.spacing.gapLarge}>
      <header className={`flex justify-between items-center border-b ${TOKENS.colors.borderMuted} pb-6`}>
        <div>
          <h1 className={`${TOKENS.typography.title} ${TOKENS.colors.text}`}>Visão Geral</h1>
          <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted} mt-1`}>Status operacional da empresa em tempo real</p>
        </div>
        <div className={`flex items-center space-x-2 ${TOKENS.colors.interactiveBg} rounded-lg p-1 text-xs font-medium ${TOKENS.colors.textMuted}`}>
          <span className={`px-3 py-1 ${TOKENS.colors.surface} rounded-md shadow-sm ${TOKENS.colors.text}`}>Modo Demonstrativo</span>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <Card
          title="Caixa Disponível"
          isCollapsible
          isCollapsed={collapsedCards.caixa}
          onToggleCollapse={() => toggleCollapse('caixa')}
        >
          <span className={`text-2xl font-bold tracking-tight ${TOKENS.colors.text}`}>R$ 45.230,00</span>
        </Card>

        <Card
          title="Média Produtiva"
          isCollapsible
          isCollapsed={collapsedCards.media}
          onToggleCollapse={() => toggleCollapse('media')}
        >
          <span className={`text-2xl font-bold tracking-tight ${TOKENS.colors.text}`}>R$ 2.450,00</span>
        </Card>

        <Card
          title="Contas da Semana"
          isCollapsible
          isCollapsed={collapsedCards.contas}
          onToggleCollapse={() => toggleCollapse('contas')}
        >
          <span className={`text-2xl font-bold tracking-tight ${TOKENS.colors.text}`}>R$ 8.900,00</span>
        </Card>

        <Card
          title="Runway"
          isCollapsible
          isCollapsed={collapsedCards.runway}
          onToggleCollapse={() => toggleCollapse('runway')}
        >
          <span className={`text-2xl font-bold tracking-tight ${TOKENS.colors.text}`}>45 dias</span>
        </Card>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
          <h2 className={`${TOKENS.typography.subtitle} ${TOKENS.colors.text} mb-6`}>Atividades Recentes</h2>
          <div className="space-y-4">
            {mockTransactions.map((tx) => (
              <div key={tx.id} className={`flex justify-between items-center py-3 border-b ${TOKENS.colors.borderMuted} last:border-0`}>
                <div>
                  <h4 className={`${TOKENS.typography.body} ${TOKENS.colors.text}`}>{tx.desc}</h4>
                  <span className={`${TOKENS.typography.caption} ${TOKENS.colors.textLight}`}>{tx.date}</span>
                </div>
                <span className={`${TOKENS.typography.body} px-3 py-1 rounded-lg ${tx.type === 'inflow' ? TOKENS.colors.inflow : TOKENS.colors.outflow}`}>
                  {tx.type === 'inflow' ? '+' : '-'} R$ {tx.amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className={`${TOKENS.typography.subtitle} ${TOKENS.colors.text} mb-6`}>Simular Lançamento</h2>
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div className="flex flex-col space-y-1">
              <label className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>Descrição</label>
              <input 
                type="text" 
                defaultValue="Consulta Diagnóstico" 
                className={`border ${TOKENS.colors.border} rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-primary-light dark:focus:border-brand-primary-dark ${TOKENS.colors.text} bg-transparent`}
              />
            </div>
            <div className="flex flex-col space-y-1">
              <label className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>Valor (R$)</label>
              <input 
                type="number" 
                defaultValue="250.00" 
                className={`border ${TOKENS.colors.border} rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-primary-light dark:focus:border-brand-primary-dark ${TOKENS.colors.text} bg-transparent`}
              />
            </div>
            <div className="flex flex-col space-y-1">
              <label className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>Data de Competência</label>
              <input 
                type="date" 
                defaultValue="2026-07-09" 
                className={`border ${TOKENS.colors.border} rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-primary-light dark:focus:border-brand-primary-dark ${TOKENS.colors.text} bg-transparent`}
              />
            </div>
            <div className="flex flex-col space-y-1">
              <label className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>Tipo</label>
              <select className={`border ${TOKENS.colors.border} rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-primary-light dark:focus:border-brand-primary-dark ${TOKENS.colors.text} bg-transparent`}>
                <option value="inflow">Entrada</option>
                <option value="outflow">Saída</option>
              </select>
            </div>
            <Button type="button" className="w-full mt-2">
              Simular Entrada
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
