"use client";

import { useState } from 'react';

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
    <div className="space-y-12">
      <header className="flex justify-between items-center border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Visão Geral</h1>
          <p className="text-slate-500 text-sm mt-1">Status operacional da empresa em tempo real</p>
        </div>
        <div className="flex items-center space-x-2 bg-slate-100 rounded-lg p-1 text-xs font-medium text-slate-600">
          <span className="px-3 py-1 bg-white rounded-md shadow-sm text-slate-900">Modo Demonstrativo</span>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="border border-slate-200 bg-white rounded-xl p-6 transition-all duration-200 hover:border-slate-300">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Caixa Disponível</span>
            <button 
              onClick={() => toggleCollapse('caixa')}
              className="text-xs font-mono px-2 py-1 bg-slate-50 text-slate-600 border border-slate-200 rounded hover:bg-slate-100 transition-colors"
            >
              {collapsedCards.caixa ? '[▼]' : '[▲]'}
            </button>
          </div>
          <div className={`overflow-hidden transition-all duration-200 ${collapsedCards.caixa ? 'h-0 opacity-0' : 'h-8 opacity-100'}`}>
            <span className="text-2xl font-bold tracking-tight text-slate-900">R$ 45.230,00</span>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-6 transition-all duration-200 hover:border-slate-300">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Média Produtiva</span>
            <button 
              onClick={() => toggleCollapse('media')}
              className="text-xs font-mono px-2 py-1 bg-slate-50 text-slate-600 border border-slate-200 rounded hover:bg-slate-100 transition-colors"
            >
              {collapsedCards.media ? '[▼]' : '[▲]'}
            </button>
          </div>
          <div className={`overflow-hidden transition-all duration-200 ${collapsedCards.media ? 'h-0 opacity-0' : 'h-8 opacity-100'}`}>
            <span className="text-2xl font-bold tracking-tight text-slate-900">R$ 2.450,00</span>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-6 transition-all duration-200 hover:border-slate-300">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Contas da Semana</span>
            <button 
              onClick={() => toggleCollapse('contas')}
              className="text-xs font-mono px-2 py-1 bg-slate-50 text-slate-600 border border-slate-200 rounded hover:bg-slate-100 transition-colors"
            >
              {collapsedCards.contas ? '[▼]' : '[▲]'}
            </button>
          </div>
          <div className={`overflow-hidden transition-all duration-200 ${collapsedCards.contas ? 'h-0 opacity-0' : 'h-8 opacity-100'}`}>
            <span className="text-2xl font-bold tracking-tight text-slate-900">R$ 8.900,00</span>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl p-6 transition-all duration-200 hover:border-slate-300">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Runway</span>
            <button 
              onClick={() => toggleCollapse('runway')}
              className="text-xs font-mono px-2 py-1 bg-slate-50 text-slate-600 border border-slate-200 rounded hover:bg-slate-100 transition-colors"
            >
              {collapsedCards.runway ? '[▼]' : '[▲]'}
            </button>
          </div>
          <div className={`overflow-hidden transition-all duration-200 ${collapsedCards.runway ? 'h-0 opacity-0' : 'h-8 opacity-100'}`}>
            <span className="text-2xl font-bold tracking-tight text-slate-900">45 dias</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="lg:col-span-2 border border-slate-200 bg-white rounded-xl p-8 space-y-6">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Atividades Recentes</h2>
          <div className="space-y-4">
            {mockTransactions.map((tx) => (
              <div key={tx.id} className="flex justify-between items-center py-3 border-b border-slate-100 last:border-0">
                <div>
                  <h4 className="text-sm font-medium text-slate-900">{tx.desc}</h4>
                  <span className="text-xs text-slate-400">{tx.date}</span>
                </div>
                <span className={`text-sm font-semibold ${tx.type === 'inflow' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {tx.type === 'inflow' ? '+' : '-'} R$ {tx.amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="border border-slate-200 bg-white rounded-xl p-8 space-y-6">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Simular Lançamento</h2>
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div className="flex flex-col space-y-1">
              <label className="text-xs font-medium text-slate-500">Descrição</label>
              <input 
                type="text" 
                defaultValue="Consulta Diagnóstico" 
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-400 text-slate-900"
              />
            </div>
            <div className="flex flex-col space-y-1">
              <label className="text-xs font-medium text-slate-500">Valor (R$)</label>
              <input 
                type="number" 
                defaultValue="250.00" 
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-400 text-slate-900"
              />
            </div>
            <div className="flex flex-col space-y-1">
              <label className="text-xs font-medium text-slate-500">Data de Competência</label>
              <input 
                type="date" 
                defaultValue="2026-07-09" 
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-400 text-slate-900"
              />
            </div>
            <div className="flex flex-col space-y-1">
              <label className="text-xs font-medium text-slate-500">Tipo</label>
              <select className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:border-slate-400 text-slate-900">
                <option value="inflow">Entrada</option>
                <option value="outflow">Saída</option>
              </select>
            </div>
            <button 
              type="button" 
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-sm transition-colors"
            >
              Simular Entrada
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
