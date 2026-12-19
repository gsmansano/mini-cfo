"use client";

import { useCallback, useEffect, useState } from 'react';

export function useStoredFlag(storageKey: string) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setOn(localStorage.getItem(storageKey) === 'on');
    } catch {
      setOn(false);
    }
    setReady(true);
  }, [storageKey]);

  const toggle = useCallback(
    () =>
      setOn((current) => {
        const next = !current;
        try {
          localStorage.setItem(storageKey, next ? 'on' : 'off');
        } catch {}
        return next;
      }),
    [storageKey],
  );

  return { on, ready, toggle };
}
