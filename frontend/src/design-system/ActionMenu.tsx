"use client";

import React, { useEffect, useId, useRef, useState } from 'react';
import { TOKENS } from './tokens';

export type ActionMenuItem = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  keepOpen?: boolean;
  disabled?: boolean;
};

interface ActionMenuProps {
  label: string;
  items: ActionMenuItem[];
  disabled?: boolean;
  onClose?: () => void;
}

export const ActionMenu: React.FC<ActionMenuProps> = ({ label, items, disabled = false, onClose }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = (focusButton: boolean) => {
    setOpen(false);
    onCloseRef.current?.();
    if (focusButton) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        onCloseRef.current?.();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        onCloseRef.current?.();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    rootRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={TOKENS.menu.root}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : setOpen(true))}
        className={TOKENS.menu.trigger}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className={TOKENS.icons.dots}>
          <circle cx="10" cy="4" r="1.75" fill="currentColor" />
          <circle cx="10" cy="10" r="1.75" fill="currentColor" />
          <circle cx="10" cy="16" r="1.75" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div id={menuId} role="menu" aria-label={label} className={TOKENS.menu.list}>
          {items.map((item, index) => (
            <button
              key={index}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                item.onSelect();
                if (!item.keepOpen) close(true);
              }}
              className={`${TOKENS.menu.item} ${item.danger ? TOKENS.menu.itemDanger : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
