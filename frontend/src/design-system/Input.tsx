"use client";

import React, { forwardRef } from 'react';
import { useFieldControl } from './Field';
import { TOKENS } from './tokens';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, className = '', id, required, ...props },
  ref,
) {
  const field = useFieldControl();
  const isInvalid = invalid ?? field?.invalid ?? false;
  const borderClass = isInvalid ? TOKENS.forms.controlInvalid : TOKENS.forms.controlBorder;

  return (
    <input
      ref={ref}
      id={id ?? field?.id}
      required={required ?? field?.required}
      aria-invalid={isInvalid || undefined}
      aria-describedby={props['aria-describedby'] ?? field?.describedBy}
      className={`${TOKENS.forms.control} ${borderClass} ${className}`}
      {...props}
    />
  );
});
