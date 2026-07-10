"use client";

import { useState } from 'react';
import { Card } from '@/design-system/Card';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';

type AnalyticsCategory = {
  name: string;
  macroGroup: string;
  total: number;
  type: 'inflow' | 'outflow';
  percentage: number;
};

const mockCategoriesData: AnalyticsCategory[] = [
  { name: 'Consultas', macroGroup: 'Faturamento', total: 24500.00, type: 'inflow', percentage: 65 },
  { name: 'Vacinas', macroGroup: 'Faturamento', total: 13200.00, type: 'inflow', percentage: 35 },
  { name: 'Salários', macroGroup: 'Despesas Fixas', total: 15000.00, type: 'outflow', percentage: 55 },
  { name: 'Aluguel', macroGroup: 'Despesas Fixas', total: 9000.00, type: 'outflow', percentage: 33 },
  { name: 'Medicamentos', macroGroup: 'Custos Variáveis', total: 3200.00, type: 'outflow', percentage: 12 },
];

export default function AnaliticoPage() {
  const [filterType, setFilterType] = useState<'all' | 'inflow' | 'outflow'>('all');

  const filteredCategories = mockCategoriesData.filter(cat => {
    if (filterType === 'all') return true;
    return cat.type === filterType;
  });

  const totalInflow = mockCategoriesData
    .filter(cat => cat.type === 'inflow')
    .reduce((acc, cat) => acc + cat.total, 0);

  const totalOutflow = mockCategoriesData
    .filter(cat => cat.type === 'outflow')
    .reduce((acc, cat) => acc + cat.total, 0);

  const netBalance = totalInflow - totalOutflow;

  return (
    <div className={TOKENS.spacing.gapLarge}>
      <header className="flex justify-between items-center border-b border-slate-200 pb-6">
        <div>
          <h1 className={`${TOKENS.typography.title} ${TOKENS.colors.text}`}>Analítico</h1>
          <p className={`${TOKENS.colors.textMuted} ${TOKENS.typography.caption} mt-1`}>Detalhamento e relatórios do desempenho financeiro</p>
        </div>
        <div className="flex space-x-2">
          <Button 
            onClick={() => setFilterType('all')}
            variant={filterType === 'all' ? 'primary' : 'outline'}
            size="sm"
          >
            Todos
          </Button>
          <Button 
            onClick={() => setFilterType('inflow')}
            variant={filterType === 'inflow' ? 'primary' : 'outline'}
            size="sm"
          >
            Entradas
          </Button>
          <Button 
            onClick={() => setFilterType('outflow')}
            variant={filterType === 'outflow' ? 'primary' : 'outline'}
            size="sm"
          >
            Saídas
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card title="Total de Entradas">
          <div className="mt-2">
            <span className={`text-2xl font-bold tracking-tight ${TOKENS.colors.emerald}`}>R$ {totalInflow.toFixed(2)}</span>
          </div>
        </Card>

        <Card title="Total de Saídas">
          <div className="mt-2">
            <span className={`text-2xl font-bold tracking-tight ${TOKENS.colors.rose}`}>R$ {totalOutflow.toFixed(2)}</span>
          </div>
        </Card>

        <Card title="Resultado Líquido">
          <div className="mt-2">
            <span className={`text-2xl font-bold tracking-tight ${netBalance >= 0 ? TOKENS.colors.text : TOKENS.colors.rose}`}>
              R$ {netBalance.toFixed(2)}
            </span>
          </div>
        </Card>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
          <h2 className={`${TOKENS.typography.subtitle} ${TOKENS.colors.text} mb-6`}>Distribuição por Categoria</h2>
          <div className="space-y-6">
            {filteredCategories.map((cat, i) => (
              <div key={i} className="space-y-2">
                <div className={`flex justify-between items-center ${TOKENS.typography.body}`}>
                  <span className={TOKENS.colors.text}>{cat.name} <span className={`${TOKENS.colors.textLight} ${TOKENS.typography.caption}`}>({cat.macroGroup})</span></span>
                  <span className={TOKENS.colors.text}>R$ {cat.total.toFixed(2)}</span>
                </div>
                <div className={`h-2 ${TOKENS.colors.borderMuted} ${TOKENS.borders.roundedSm} bg-slate-100 overflow-hidden`}>
                  <div 
                    className={`h-full ${TOKENS.borders.roundedSm} ${cat.type === 'inflow' ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className={`${TOKENS.typography.subtitle} ${TOKENS.colors.text} mb-6`}>Resumo por Macro-grupo</h2>
          <div className="space-y-4">
            <div className={`flex justify-between items-center py-2 border-b ${TOKENS.colors.borderMuted}`}>
              <span className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Faturamento</span>
              <span className={`text-sm font-semibold ${TOKENS.colors.emerald}`}>R$ {totalInflow.toFixed(2)}</span>
            </div>
            <div className={`flex justify-between items-center py-2 border-b ${TOKENS.colors.borderMuted}`}>
              <span className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Despesas Fixas</span>
              <span className={`text-sm font-semibold ${TOKENS.colors.rose}`}>R$ 24.000,00</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Custos Variáveis</span>
              <span className={`text-sm font-semibold ${TOKENS.colors.rose}`}>R$ 3.200,00</span>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
