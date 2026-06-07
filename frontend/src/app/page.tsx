"use client";

import { useState } from 'react';
import { useFinancialMetrics } from '../hooks/useFinancialMetrics';
import { useStagingQueue } from '../hooks/useStagingQueue';

export default function Dashboard() {
  const [role, setRole] = useState<'owner' | 'staff' | 'admin'>('owner');
  
  const { metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useFinancialMetrics(role);
  const { pendingEntries, isLoading: queueLoading, reviewEntry } = useStagingQueue(role);

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    const success = await reviewEntry(id, status);
    if (success && status === 'approved') {
      refetchMetrics();
    }
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex justify-between items-center pb-6 border-b border-neutral-800">
          <h1 className="text-3xl font-bold text-white">Visão Geral</h1>
          <select 
            value={role} 
            onChange={(e) => setRole(e.target.value as any)}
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

        {(role === 'owner' || role === 'admin') && (
          <section className="pt-6">
            <h2 className="text-xl font-semibold mb-4 text-neutral-300">Aprovações Pendentes</h2>
            <div className="bg-neutral-800 border border-neutral-700 rounded-xl overflow-hidden">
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
                          {entry.entry_type === 'inflow' ? '+' : '-'} R$ {Math.abs(entry.amount).toFixed(2)}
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
