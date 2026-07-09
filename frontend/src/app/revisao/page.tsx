"use client";

import { useState } from 'react';

type PendingEntry = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'inflow' | 'outflow';
  user: string;
};

const initialPending: PendingEntry[] = [
  { id: '101', date: '2026-07-09', description: 'Compra de Material de Limpeza', amount: 85.00, type: 'outflow', user: 'Staff Member' },
  { id: '102', date: '2026-07-08', description: 'Serviço Banho & Tosa (Pacote VIP)', amount: 350.00, type: 'inflow', user: 'Staff Member' },
  { id: '103', date: '2026-07-08', description: 'Conserto de Ar Condicionado', amount: 600.00, type: 'outflow', user: 'Staff Member' },
  { id: '104', date: '2026-07-07', description: 'Venda de Ração Premium 15kg', amount: 189.90, type: 'inflow', user: 'Staff Member' },
];

export default function RevisaoPage() {
  const [pending, setPending] = useState<PendingEntry[]>(initialPending);

  const handleAction = (id: string) => {
    setPending((prev) => prev.filter((item) => item.id !== id));
  };

  const handleReset = () => {
    setPending(initialPending);
  };

  return (
    <div className="space-y-12">
      <header className="flex justify-between items-center border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Fila de Revisão</h1>
          <p className="text-slate-500 text-sm mt-1">Aprovação de lançamentos financeiros submetidos pela equipe</p>
        </div>
        {pending.length < initialPending.length && (
          <button 
            onClick={handleReset}
            className="text-xs font-medium px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-900 transition-colors"
          >
            Resetar Fila
          </button>
        )}
      </header>

      <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        {pending.length === 0 ? (
          <div className="p-16 text-center text-slate-400">
            <p className="text-sm font-medium">Nenhum lançamento pendente de revisão.</p>
            <p className="text-xs mt-1">Bom trabalho! Todo o fluxo de caixa está atualizado.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pending.map((item) => (
              <div key={item.id} className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50 transition-colors gap-4">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <h4 className="text-sm font-semibold text-slate-900">{item.description}</h4>
                    <span className="text-xs px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-600 rounded">
                      ID: {item.id}
                    </span>
                  </div>
                  <div className="flex items-center space-x-4 text-xs text-slate-400">
                    <span>Data: {item.date}</span>
                    <span>•</span>
                    <span>Criado por: {item.user}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6">
                  <span className={`text-base font-bold ${item.type === 'inflow' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {item.type === 'inflow' ? '+' : '-'} R$ {item.amount.toFixed(2)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleAction(item.id)}
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-lg transition-colors"
                    >
                      Aprovar
                    </button>
                    <button 
                      onClick={() => handleAction(item.id)}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg transition-colors"
                    >
                      Rejeitar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
