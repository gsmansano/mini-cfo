"use client";

import { useState } from 'react';
import { useFinancialMetrics } from '../hooks/useFinancialMetrics';
import { useStagingQueue } from '../hooks/useStagingQueue';
import { useCategories } from '../hooks/useCategories';

export default function Dashboard() {
  const [activeRole, setActiveRole] = useState<'owner' | 'staff' | 'admin'>('owner');
  
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [entryType, setEntryType] = useState<'inflow' | 'outflow'>('outflow');

  const { metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useFinancialMetrics(activeRole);
  const { pendingEntries, isLoading: queueLoading, submitEntry, reviewEntry } = useStagingQueue(activeRole);
  const { categories, isLoading: categoriesLoading } = useCategories(activeRole);

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    const success = await reviewEntry(id, status);
    if (success && status === 'approved') {
      refetchMetrics();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    console.log("Form submission triggered with inputs:", { desc, amount, date, categoryId, entryType });

    if (!desc || !amount || !date || !categoryId) {
      console.log("Validation failed: Required fields missing.");
      return;
    }
    
    const payload = {
      description: desc,
      amount: parseFloat(amount),
      competence_date: new Date(date).toISOString(),
      category_id: categoryId,
      entry_type: entryType,
      payment_method: 'Pix',
      source: 'manual'
    };

    console.log("Parsed payload for submission:", payload);

    const result = await submitEntry(payload);

    if (result) {
      if (activeRole === 'owner' || activeRole === 'admin') {
        refetchMetrics();
      }
      setDesc('');
      setAmount('');
      setDate('');
      setCategoryId('');
    }
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex justify-between items-center pb-6 border-b border-neutral-800">
          <h1 className="text-3xl font-bold text-white">Visão Geral</h1>
          <select 
            value={activeRole} 
            onChange={(e) => setActiveRole(e.target.value as any)}
            className="bg-neutral-800 border border-neutral-700 text-white rounded-md px-4 py-2 outline-none focus:border-blue-500 transition-colors"
          >
            <option value="owner">Owner</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
          </select>
        </header>

        <section>
          <h2 className="text-xl font-semibold mb-4 text-neutral-300">Métricas Financeiras</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <MetricCard title="Média Diária" value={metrics?.mediaDiaria} loading={metricsLoading} isCurrency />
            <MetricCard title="Burn Rate" value={metrics?.burnRate} loading={metricsLoading} isCurrency />
            <MetricCard title="Runway" value={metrics?.runway} loading={metricsLoading} suffix=" dias" />
            <MetricCard title="Média Produtiva" value={metrics?.mediaProdutiva} loading={metricsLoading} isCurrency />
          </div>
        </section>

        <section className="pt-6">
          <h2 className="text-xl font-semibold mb-4 text-neutral-300">Novo Lançamento</h2>
          <form onSubmit={handleSubmit} className="bg-neutral-800 border border-neutral-700 rounded-xl p-6 grid grid-cols-1 md:grid-cols-5 gap-4 items-end shadow-sm">
            <div className="flex flex-col gap-1">
              <label className="text-sm text-neutral-400">Descrição</label>
              <input type="text" value={desc} onChange={e => setDesc(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 outline-none focus:border-blue-500 text-white" placeholder="Ex: Conta de Luz" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-neutral-400">Valor (R$)</label>
              <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 outline-none focus:border-blue-500 text-white" placeholder="0.00" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-neutral-400">Data</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 outline-none focus:border-blue-500 text-white" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-neutral-400">Tipo & Categoria</label>
              <div className="flex gap-2">
                <select value={entryType} onChange={e => setEntryType(e.target.value as any)} className="bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 outline-none focus:border-blue-500 text-white flex-1">
                  <option value="outflow">Saída</option>
                  <option value="inflow">Entrada</option>
                </select>
                <select 
                  value={categoryId} 
                  onChange={e => setCategoryId(e.target.value)} 
                  className="bg-neutral-900 border border-neutral-700 rounded-md px-3 py-2 outline-none focus:border-blue-500 text-white flex-1"
                >
                  <option value="" disabled>{categoriesLoading ? "Carregando..." : "Selecione a categoria"}</option>
                  {categories.filter(c => c.direction === entryType).map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.macro_group})</option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-md transition-colors h-10">
              Registrar
            </button>
          </form>
        </section>

        {(activeRole === 'owner' || activeRole === 'admin') && (
          <section className="pt-6">
            <h2 className="text-xl font-semibold mb-4 text-neutral-300">Aprovações Pendentes</h2>
            <div className="bg-neutral-800 border border-neutral-700 rounded-xl overflow-hidden shadow-sm">
              {queueLoading ? (
                <div className="p-8 text-center text-neutral-400">Carregando fila...</div>
              ) : pendingEntries.length === 0 ? (
                <div className="p-8 text-center text-neutral-400">Nenhum lançamento pendente.</div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-700 bg-neutral-900/50">
                      <th className="p-4 font-medium text-neutral-400 text-sm">Data</th>
                      <th className="p-4 font-medium text-neutral-400 text-sm">Descrição</th>
                      <th className="p-4 font-medium text-neutral-400 text-sm">Valor</th>
                      <th className="p-4 font-medium text-neutral-400 text-sm text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-700">
                    {pendingEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-neutral-700/30 transition-colors">
                        <td className="p-4 text-sm">{entry.competence_date?.split('T')[0] || '-'}</td>
                        <td className="p-4 text-sm font-medium">{entry.description}</td>
                        <td className={`p-4 text-sm font-medium ${entry.entry_type === 'inflow' ? 'text-emerald-400' : 'text-red-400'}`}>
                          {entry.entry_type === 'inflow' ? '+' : '-'} R$ {Math.abs(Number(entry.amount)).toFixed(2)}
                        </td>
                        <td className="p-4 flex justify-end gap-2">
                          <button 
                            onClick={() => handleReview(entry.id, 'approved')}
                            className="bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 px-3 py-1.5 rounded-md text-sm font-medium transition-colors"
                          >
                            Aprovar
                          </button>
                          <button 
                            onClick={() => handleReview(entry.id, 'rejected')}
                            className="bg-red-500/10 text-red-400 hover:bg-red-500/20 px-3 py-1.5 rounded-md text-sm font-medium transition-colors"
                          >
                            Rejeitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function MetricCard({ title, value, loading, isCurrency = false, suffix = '' }: { title: string, value?: number, loading: boolean, isCurrency?: boolean, suffix?: string }) {
  const formattedValue = value !== undefined && value !== null
    ? isCurrency 
      ? `R$ ${value.toFixed(2)}` 
      : `${value.toFixed(0)}${suffix}`
    : '---';

  return (
    <div className="bg-neutral-800 border border-neutral-700 rounded-xl p-6 flex flex-col justify-between shadow-sm">
      <span className="text-neutral-400 text-sm font-medium mb-2">{title}</span>
      {loading ? (
        <div className="h-8 w-24 bg-neutral-700 animate-pulse rounded-md mt-1"></div>
      ) : (
        <span className="text-2xl font-bold text-white tracking-tight">{formattedValue}</span>
      )}
    </div>
  );
}
