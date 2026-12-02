"use client";

import React, { forwardRef } from 'react';
import { useFieldControl } from './Field';
import { TOKENS } from './tokens';

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type SelectGroup = {
  label: string;
  options: SelectOption[];
};

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  options?: SelectOption[];
  groups?: SelectGroup[];
  placeholder?: string;
  invalid?: boolean;
}

const renderOption = (option: SelectOption) => (
  <option key={option.value} value={option.value} disabled={option.disabled}>
    {option.label}
  </option>
);

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { options = [], groups = [], placeholder, invalid, className = '', id, required, ...props },
  ref,
) {
  const field = useFieldControl();
  const isInvalid = invalid ?? field?.invalid ?? false;
  const borderClass = isInvalid ? TOKENS.forms.controlInvalid : TOKENS.forms.controlBorder;

  return (
    <div className="relative">
      <select
        ref={ref}
        id={id ?? field?.id}
        required={required ?? field?.required}
        aria-invalid={isInvalid || undefined}
        aria-describedby={props['aria-describedby'] ?? field?.describedBy}
        className={`${TOKENS.forms.control} ${TOKENS.forms.select} ${borderClass} ${className}`}
        {...props}
      >
        {placeholder !== undefined && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map(renderOption)}
        {groups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.options.map(renderOption)}
          </optgroup>
        ))}
      </select>
      <span aria-hidden="true" className={TOKENS.forms.selectChevron}>
        ▼
      </span>
    </div>
  );
});
