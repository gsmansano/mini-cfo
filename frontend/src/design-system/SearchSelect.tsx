"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useFieldControl } from './Field';
import { TOKENS } from './tokens';
import { filterGroups, type SearchGroup } from '@/lib/search';

interface SearchSelectProps {
  value: string;
  groups: SearchGroup[];
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
  'aria-label'?: string;
}

export function SearchSelect({
  value,
  groups,
  placeholder = '',
  emptyText = 'Nada encontrado.',
  disabled,
  invalid,
  onChange,
  ...rest
}: SearchSelectProps) {
  const field = useFieldControl();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const isInvalid = invalid ?? field?.invalid ?? false;

  const selectedLabel = useMemo(() => {
    for (const group of groups) {
      const found = group.options.find((option) => option.value === value);
      if (found) return found.label;
    }
    return '';
  }, [groups, value]);

  const filtered = useMemo(() => filterGroups(groups, query), [groups, query]);
  const flat = useMemo(() => filtered.flatMap((group) => group.options), [filtered]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    if (disabled || open) return;
    setQuery('');
    setActive(Math.max(0, groups.flatMap((group) => group.options).findIndex((option) => option.value === value)));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const choose = (next: string) => {
    onChange(next);
    close();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return openList();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (flat.length === 0 ? 0 : (current + step + flat.length) % flat.length));
    } else if (event.key === 'Enter') {
      if (!open) return;
      event.preventDefault();
      if (flat[active]) choose(flat[active].value);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };

  let index = -1;

  return (
    <div className={TOKENS.forms.searchWrap}>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        autoComplete="off"
        id={field?.id}
        required={field?.required}
        aria-label={rest['aria-label']}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && flat[active] ? `${listId}-${active}` : undefined}
        aria-invalid={isInvalid || undefined}
        aria-describedby={field?.describedBy}
        className={`${TOKENS.forms.control} ${TOKENS.forms.select} ${isInvalid ? TOKENS.forms.controlInvalid : TOKENS.forms.controlBorder}`}
        placeholder={open ? selectedLabel || 'Digite para buscar' : placeholder}
        value={open ? query : selectedLabel}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          if (!open) setOpen(true);
        }}
        onFocus={openList}
        onClick={openList}
        onBlur={close}
        onKeyDown={onKeyDown}
        disabled={disabled}
      />
      <span aria-hidden="true" className={TOKENS.forms.selectChevron}>
        ▼
      </span>
      {open && (
        <ul ref={listRef} id={listId} role="listbox" className={TOKENS.forms.searchList}>
          {flat.length === 0 && <li className={TOKENS.forms.searchEmpty}>{emptyText}</li>}
          {filtered.map((group) => (
            <li key={group.label} role="presentation">
              <p aria-hidden="true" className={TOKENS.forms.searchGroup}>
                {group.label}
              </p>
              <ul role="group" aria-label={group.label}>
                {group.options.map((option) => {
                  index += 1;
                  const position = index;
                  const isActive = position === active;
                  return (
                    <li
                      key={option.value}
                      id={`${listId}-${position}`}
                      role="option"
                      aria-selected={option.value === value}
                      data-active={isActive}
                      className={`${TOKENS.forms.searchOption} ${isActive ? TOKENS.forms.searchOptionActive : ''} ${option.value === value ? TOKENS.forms.searchOptionSelected : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActive(position)}
                      onClick={() => choose(option.value)}
                    >
                      {option.label}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
