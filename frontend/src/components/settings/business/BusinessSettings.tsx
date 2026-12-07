"use client";

import { Button } from '@/design-system/Button';
import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';
import { useBusiness } from '@/hooks/useBusiness';
import { memberName, roleLabel } from '@/lib/business';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';

export function BusinessSettings() {
  const { data, error, refetch } = useBusiness();

  if (error) {
    return (
      <div className={`${TOKENS.feedback.base} ${TOKENS.feedback.error}`}>
        <p>{describeError(error)}</p>
        <Button type="button" variant="outline" size="sm" onClick={refetch} className={TOKENS.feedback.retry}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (!data) return <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>Carregando...</p>;

  return (
    <div className={TOKENS.settings.screen}>
      <p className={TOKENS.settings.hint}>
        Estes dados são definidos por quem configurou o app. Para mudar algo ou criar um novo acesso, fale com essa pessoa.
      </p>
      <div className={TOKENS.settings.sections}>
        <Card title="Empresa">
          <dl className={TOKENS.settings.list}>
            <div className={TOKENS.settings.rowLine}>
              <dt className={TOKENS.settings.rowMeta}>Nome</dt>
              <dd className={TOKENS.settings.rowName}>{data.name}</dd>
            </div>
            {data.created_on && (
              <div className={TOKENS.settings.rowLine}>
                <dt className={TOKENS.settings.rowMeta}>Usa o app desde</dt>
                <dd className={TOKENS.settings.rowName}>{formatDate(data.created_on)}</dd>
              </div>
            )}
            {data.is_demo && (
              <div className={TOKENS.settings.rowLine}>
                <dt className={TOKENS.settings.rowMeta}>Tipo</dt>
                <dd className={TOKENS.settings.rowName}>
                  <span className={`${TOKENS.status.base} ${TOKENS.status.series}`}>Demonstração, com dados de exemplo</span>
                </dd>
              </div>
            )}
          </dl>
        </Card>
        <Card title="Equipe">
          {data.members.length === 0 ? (
            <p className={TOKENS.settings.empty}>Ninguém cadastrado.</p>
          ) : (
            <ul className={TOKENS.settings.list}>
              {data.members.map((member, index) => (
                <li key={member.username ?? index} className={TOKENS.settings.row}>
                  <div className={TOKENS.settings.rowLine}>
                    <span className={TOKENS.settings.rowName}>{memberName(member)}</span>
                    <span className={`${TOKENS.status.base} ${TOKENS.status.paid}`}>{roleLabel(member.role)}</span>
                  </div>
                  <span className={TOKENS.settings.rowMeta}>
                    {member.username ? `Usuário: ${member.username}` : 'Sem acesso ao app'}
                    {member.member_since ? ` · desde ${formatDate(member.member_since)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
