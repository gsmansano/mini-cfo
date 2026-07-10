"use client";

import { useState } from 'react';
import { Card } from '@/design-system/Card';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';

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
    <div className={TOKENS.spacing.gapLarge}>
      <header className={`flex justify-between items-center border-b ${TOKENS.colors.borderMuted} pb-6`}>
        <div>
          <h1 className={`${TOKENS.typography.title} ${TOKENS.colors.text}`}>Fila de Revisão</h1>
          <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted} mt-1`}>Aprovação de lançamentos financeiros submetidos pela equipe</p>
        </div>
        {pending.length < initialPending.length && (
          <Button 
            onClick={handleReset}
            variant="outline"
            size="sm"
          >
            Resetar Fila
          </Button>
        )}
      </header>

      <Card noPadding className="overflow-hidden">
        {pending.length === 0 ? (
          <div className={`p-16 text-center ${TOKENS.colors.textMuted}`}>
            <p className={TOKENS.typography.body}>Nenhum lançamento pendente de revisão.</p>
            <p className={`${TOKENS.typography.caption} mt-1`}>Bom trabalho! Todo o fluxo de caixa está atualizado.</p>
          </div>
        ) : (
          <div className={`divide-y ${TOKENS.colors.borderMuted} border-transparent`}>
            {pending.map((item) => (
              <div key={item.id} className={`p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between ${TOKENS.colors.interactiveHover} gap-4`}>
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <h4 className={`${TOKENS.typography.body} ${TOKENS.colors.text}`}>{item.description}</h4>
                    <span className={`text-xs px-2 py-0.5 border ${TOKENS.colors.warning} rounded`}>
                      ID: {item.id}
                    </span>
                  </div>
                  <div className={`flex items-center space-x-4 ${TOKENS.typography.caption} ${TOKENS.colors.textLight}`}>
                    <span>Data: {item.date}</span>
                    <span>•</span>
                    <span>Criado por: {item.user}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6">
                  <span className={`text-base font-bold px-3 py-1 rounded-lg ${item.type === 'inflow' ? TOKENS.colors.inflow : TOKENS.colors.outflow}`}>
                    {item.type === 'inflow' ? '+' : '-'} R$ {item.amount.toFixed(2)}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button 
                      onClick={() => handleAction(item.id)}
                      variant="primary"
                      size="sm"
                    >
                      Aprovar
                    </Button>
                    <Button 
                      onClick={() => handleAction(item.id)}
                      variant="danger"
                      size="sm"
                    >
                      Rejeitar
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
