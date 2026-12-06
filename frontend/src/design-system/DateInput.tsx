"use client";

import React, { useEffect, useRef, useState } from 'react';
import { MAX_DATE, MIN_DATE } from '@/lib/format';
import { useFieldControl } from './Field';
import { TOKENS } from './tokens';
import { displayToISO, isoToDisplay, maskDateInput } from '@/lib/dateInput';

interface DateInputProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  className?: string;
  'aria-label'?: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function DateInput({
  value,
  onChange,
  min = MIN_DATE,
  max = MAX_DATE,
  disabled,
  invalid,
  autoFocus,
  className = '',
  ...rest
}: DateInputProps) {
  const field = useFieldControl();
  const pickerRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => isoToDisplay(value));
  const isInvalid = invalid ?? field?.invalid ?? false;

  useEffect(() => {
    if (ISO_DATE.test(value)) {
      setText((current) => (displayToISO(current) === value ? current : isoToDisplay(value)));
    } else if (value === '') {
      setText('');
    }
  }, [value]);

  const type = (raw: string) => {
    const masked = maskDateInput(raw);
    setText(masked);
    onChange(masked === '' ? '' : displayToISO(masked) ?? masked);
  };

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    try {
      picker.showPicker();
    } catch {
      picker.focus();
    }
  };

  return (
    <div className={`${TOKENS.forms.dateWrap} ${className}`}>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        id={field?.id}
        required={field?.required}
        aria-invalid={isInvalid || undefined}
        aria-describedby={field?.describedBy}
        aria-label={rest['aria-label']}
        className={`${TOKENS.forms.control} ${isInvalid ? TOKENS.forms.controlInvalid : TOKENS.forms.controlBorder} ${TOKENS.forms.dateControl}`}
        value={text}
        onChange={(event) => type(event.target.value)}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      <button type="button" className={TOKENS.forms.dateButton} onClick={openPicker} disabled={disabled} aria-label="Abrir calendário">
        <svg aria-hidden="true" viewBox="0 0 24 24" className={TOKENS.forms.dateIcon} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className={TOKENS.forms.dateNative}
        value={ISO_DATE.test(value) ? value : ''}
        min={min}
        max={max}
        onChange={(event) => {
          if (event.target.value) onChange(event.target.value);
        }}
        disabled={disabled}
      />
    </div>
  );
}
