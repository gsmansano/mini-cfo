"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { categoryErrorMessage, type Subject } from '@/lib/categories';

interface ConfirmBoxProps {
  text: string;
  confirmLabel: string;
  subject?: Subject;
  describe?: (error: unknown) => string;
  busyLabel?: string;
  variant?: 'danger' | 'primary';
  children?: React.ReactNode;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

export function ConfirmBox({
  text,
  confirmLabel,
  subject = 'category',
  describe,
  busyLabel = 'Excluindo...',
  variant = 'danger',
  children,
  onConfirm,
  onCancel,
}: ConfirmBoxProps) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setError(null);
    setBusy(true);
    try {
      await onConfirm();
    } catch (cause) {
      setError(describe ? describe(cause) : categoryErrorMessage(cause, subject));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={TOKENS.settings.form}>
      <p className={TOKENS.typography.body}>{text}</p>
      {children}
      {error && (
        <p role="alert" className={TOKENS.settings.error}>
          {error}
        </p>
      )}
      <div className={TOKENS.settings.actions}>
        <Button type="button" variant={variant} size="sm" onClick={confirm} disabled={busy}>
          {busy ? busyLabel : confirmLabel}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={busy}>
          {error ? 'Fechar' : 'Cancelar'}
        </Button>
      </div>
    </div>
  );
}
