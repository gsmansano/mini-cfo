"use client";

import { useState } from 'react';
import { Button } from '@/design-system/Button';
import { Field } from '@/design-system/Field';
import { Input } from '@/design-system/Input';
import { Select } from '@/design-system/Select';
import { TOKENS } from '@/design-system/tokens';
import type { SavedCardChange } from '@/hooks/useSavedCards';
import { cardErrorMessage, isNameTaken, type CardKind, type SavedCard } from '@/lib/cardFees';

const MAX_LENGTH = 40;

const KIND_OPTIONS = [
  { value: 'credit', label: 'Crédito' },
  { value: 'debit', label: 'Débito' },
];

interface SavedCardFormProps {
  card?: SavedCard;
  onSave: (change: SavedCardChange & { kind: CardKind }) => Promise<void>;
  onCancel: () => void;
}

const optional = (value: string) => (value.trim() ? value.trim() : null);

export function SavedCardForm({ card, onSave, onCancel }: SavedCardFormProps) {
  const [nickname, setNickname] = useState(card?.nickname ?? '');
  const [bank, setBank] = useState(card?.bank ?? '');
  const [brand, setBrand] = useState(card?.brand ?? '');
  const [kind, setKind] = useState<CardKind>(card?.kind ?? 'credit');
  const [errors, setErrors] = useState<{ nickname?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!nickname.trim()) {
      setErrors({ nickname: 'Informe um apelido.' });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await onSave({ nickname: nickname.trim(), bank: optional(bank), brand: optional(brand), kind });
    } catch (cause) {
      const message = cardErrorMessage(cause, 'card');
      setErrors(isNameTaken(cause) ? { nickname: message } : { form: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className={TOKENS.settings.form}>
      <div className={TOKENS.settings.fields}>
        <Field label="Apelido" error={errors.nickname} hint="Ex.: Nubank da clínica" required>
          <Input
            type="text"
            autoFocus
            maxLength={MAX_LENGTH}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            disabled={saving}
          />
        </Field>
        <Field label="Banco">
          <Input type="text" maxLength={MAX_LENGTH} value={bank} onChange={(event) => setBank(event.target.value)} disabled={saving} />
        </Field>
        <Field label="Bandeira" hint="Ex.: Visa, Master, Elo">
          <Input type="text" maxLength={MAX_LENGTH} value={brand} onChange={(event) => setBrand(event.target.value)} disabled={saving} />
        </Field>
        {!card && (
          <Field label="Tipo" required>
            <Select value={kind} options={KIND_OPTIONS} onChange={(event) => setKind(event.target.value as CardKind)} disabled={saving} />
          </Field>
        )}
      </div>
      <p className={TOKENS.settings.hint}>Não guarde o número do cartão. Só um apelido para reconhecer na hora de lançar.</p>
      {errors.form && (
        <p role="alert" className={TOKENS.settings.error}>
          {errors.form}
        </p>
      )}
      <div className={TOKENS.settings.actions}>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Salvando...' : card ? 'Salvar' : 'Adicionar cartão'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
