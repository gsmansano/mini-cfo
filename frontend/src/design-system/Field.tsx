"use client";

import React, { createContext, useContext, useId } from 'react';
import { TOKENS } from './tokens';

type FieldContextValue = {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

export function useFieldControl() {
  return useContext(FieldContext);
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({ label, hint, error, required = false, id, className = '', children }) => {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <FieldContext.Provider value={{ id: controlId, describedBy, invalid: Boolean(error), required }}>
      <div className={`${TOKENS.forms.field} ${className}`}>
        <label htmlFor={controlId} className={TOKENS.forms.label}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </label>
        {children}
        {error ? (
          <p id={errorId} role="alert" className={TOKENS.forms.error}>
            {error}
          </p>
        ) : null}
        {hint ? (
          <p id={hintId} className={TOKENS.forms.hint}>
            {hint}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
};
