"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TOKENS } from '@/design-system/tokens';
import { RoleSwitcher } from '@/components/RoleSwitcher';

export function Sidebar() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const isDarkTheme = document.documentElement.classList.contains('dark');
    setIsDark(isDarkTheme);
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    if (root.classList.contains('dark')) {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDark(false);
    } else {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setIsDark(true);
    }
  };

  return (
    <aside className={`w-64 border-r ${TOKENS.colors.border} ${TOKENS.colors.surface} flex flex-col fixed h-screen top-0 left-0 p-8 ${TOKENS.colors.text} transition-colors duration-200`}>
      <div className="mb-12">
        <h2 className={`${TOKENS.typography.label} ${TOKENS.colors.textLight}`}>Personal CFO</h2>
      </div>
      <nav className="flex-1 space-y-2">
        <Link 
          href="/mockpages/dashboard" 
          className={`flex items-center px-4 py-2.5 ${TOKENS.typography.body} rounded-md ${TOKENS.colors.text} ${TOKENS.colors.interactiveHover}`}
        >
          Dashboard
        </Link>
        <Link 
          href="/mockpages/revisao" 
          className={`flex items-center px-4 py-2.5 ${TOKENS.typography.body} rounded-md ${TOKENS.colors.text} ${TOKENS.colors.interactiveHover}`}
        >
          Fila de Revisão
        </Link>
        <Link 
          href="/mockpages/analitico" 
          className={`flex items-center px-4 py-2.5 ${TOKENS.typography.body} rounded-md ${TOKENS.colors.text} ${TOKENS.colors.interactiveHover}`}
        >
          Analítico
        </Link>
      </nav>
      <div className={`pt-4 border-t ${TOKENS.colors.borderMuted} space-y-4`}>
        <RoleSwitcher />
        <div className="flex items-center justify-between">
          <span className={`${TOKENS.typography.caption} ${TOKENS.colors.textMuted}`}>Modo Escuro</span>
          <label className="relative inline-flex items-center cursor-pointer">
            <input 
              type="checkbox" 
              checked={isDark} 
              onChange={toggleTheme} 
              className="sr-only peer" 
            />
            <div className={`w-9 h-5 ${TOKENS.colors.switchBgOff} peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] ${TOKENS.colors.switchHandle} after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${TOKENS.colors.switchBgOn}`}></div>
          </label>
        </div>
        <div className={`${TOKENS.typography.caption} ${TOKENS.colors.textLight}`}>
          Versão 1.1.0
        </div>
      </div>
    </aside>
  );
}
