"use client";

import { useState } from 'react';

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
    <div className="space-y-12">
      <header className="flex justify-between items-center border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Analítico</h1>
          <p className="text-slate-500 text-sm mt-1">Detalhamento e relatórios do desempenho financeiro</p>
        </div>
        <div className="flex space-x-1 bg-slate-100 p-1 rounded-lg">
          <button 
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${filterType === 'all' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Todos
          </button>
          <button 
            onClick={() => setFilterType('inflow')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${filterType === 'inflow' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Entradas
          </button>
          <button 
            onClick={() => setFilterType('outflow')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${filterType === 'outflow' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
          >
            Saídas
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="border border-slate-200 bg-white rounded-xl p-6">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Total de Entradas</span>
          <div className="mt-2">
            <span className="text-2xl font-bold tracking-tight text-emerald-600">R$ {totalInflow.toFixed(2)}</span>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-6">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Total de Saídas</span>
          <div className="mt-2">
            <span className="text-2xl font-bold tracking-tight text-rose-600">R$ {totalOutflow.toFixed(2)}</span>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-6">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Resultado Líquido</span>
          <div className="mt-2">
            <span className={`text-2xl font-bold tracking-tight ${netBalance >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
              R$ {netBalance.toFixed(2)}
            </span>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 border border-slate-200 bg-white rounded-xl p-8 space-y-6">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Distribuição por Categoria</h2>
          <div className="space-y-6">
            {filteredCategories.map((cat, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between items-center text-sm font-medium">
                  <span className="text-slate-900">{cat.name} <span className="text-xs text-slate-400">({cat.macroGroup})</span></span>
                  <span className="text-slate-900">R$ {cat.total.toFixed(2)}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full ${cat.type === 'inflow' ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-8 space-y-6">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Resumo por Macro-grupo</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center py-2 border-b border-slate-100">
              <span className="text-sm text-slate-500">Faturamento</span>
              <span className="text-sm font-semibold text-emerald-600">R$ {totalInflow.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-slate-100">
              <span className="text-sm text-slate-500">Despesas Fixas</span>
              <span className="text-sm font-semibold text-rose-600">R$ 24.000,00</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-sm text-slate-500">Custos Variáveis</span>
              <span className="text-sm font-semibold text-rose-600">R$ 3.200,00</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
