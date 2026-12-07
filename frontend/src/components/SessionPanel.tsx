"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import { ROLES, ROLE_LABELS, isRole } from '@/lib/identity';
import { useSession } from '@/state/session';

const VIEW_OPTIONS = ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }));

export function SessionPanel() {
  const { session, view, setView, logout } = useSession();
  const [isLeaving, setIsLeaving] = useState(false);

  if (!session) return null;

  const leave = async () => {
    setIsLeaving(true);
    try {
      await logout();
    } catch {
      setIsLeaving(false);
    }
  };

  return (
    <div className={TOKENS.session.panel}>
      <div>
        <p className={`${TOKENS.typography.body} ${TOKENS.session.name}`}>{session.user.full_name}</p>
        <p className={`${TOKENS.typography.caption} ${TOKENS.colors.sidebarMuted} ${TOKENS.session.name}`}>{session.business.name}</p>
      </div>
      {session.can_act_as_staff && (
        <Field label="Ver como" hint="Só na empresa de demonstração.">
          <Select
            value={view}
            options={VIEW_OPTIONS}
            onChange={(event) => {
              if (isRole(event.target.value)) setView(event.target.value);
            }}
          />
        </Field>
      )}
      <Button type="button" variant="outline" size="sm" onClick={leave} disabled={isLeaving}>
        {isLeaving ? 'Saindo...' : 'Sair'}
      </Button>
    </div>
  );
}
