"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { TOKENS } from '@/design-system/tokens';
import { categoryErrorMessage, MAX_NAME_LENGTH, validateName } from '@/lib/categories';

interface NameFormProps {
  label: string;
  initial?: string;
  submitLabel: string;
  hint?: string;
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}

export function NameForm({ label, initial = '', submitLabel, hint, onSave, onCancel }: NameFormProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const invalid = validateName(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(name.trim());
    } catch (cause) {
      setError(categoryErrorMessage(cause, 'group'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className={TOKENS.settings.form}>
      <Field label={label} error={error} hint={hint} required>
        <Input
          type="text"
          autoFocus
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={saving}
        />
      </Field>
      <div className={TOKENS.settings.actions}>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Salvando...' : submitLabel}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
