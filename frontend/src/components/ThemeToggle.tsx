"use client";

import { useEffect, useState } from 'react';
import { TOKENS } from '@/design-system/tokens';

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    const next = !root.classList.contains('dark');
    root.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {}
    setIsDark(next);
  };

  return (
    <div className="flex items-center justify-between">
      <span className={`${TOKENS.typography.caption} ${TOKENS.colors.sidebarMuted}`}>Modo Escuro</span>
      <label className="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" checked={isDark} onChange={toggleTheme} className="sr-only peer" aria-label="Modo Escuro" />
        <div className={`w-9 h-5 ${TOKENS.colors.switchBgOff} peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] ${TOKENS.colors.switchHandle} after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${TOKENS.colors.switchBgOn}`}></div>
      </label>
    </div>
  );
}
