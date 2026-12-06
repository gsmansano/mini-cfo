"use client";

import { useCallback, useEffect, useState } from 'react';

export function useOpenSections(storageKey: string) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(saved)) setOpen(new Set(saved.filter((item): item is string => typeof item === 'string')));
    } catch {
      setOpen(new Set());
    }
  }, [storageKey]);

  const toggle = useCallback(
    (key: string) =>
      setOpen((current) => {
        const next = new Set(current);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
        return next;
      }),
    [storageKey],
  );

  return { isOpen: (key: string) => open.has(key), toggle };
}
