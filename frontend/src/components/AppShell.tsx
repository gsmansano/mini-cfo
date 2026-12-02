"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { TOKENS } from '@/design-system/tokens';
import { RoleGuard } from '@/components/RoleGuard';
import { Sidebar } from '@/components/Sidebar';
import { findNavItem } from '@/lib/navigation';
import { usePendingQueue } from '@/state/pending';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { count: pendingCount } = usePendingQueue();
  const title = findNavItem(pathname)?.label ?? 'Personal CFO';

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  return (
    <div className={TOKENS.layout.shell}>
      {isMenuOpen && <div aria-hidden="true" className={TOKENS.layout.overlay} onClick={() => setIsMenuOpen(false)} />}
      <Sidebar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
      <div className={TOKENS.layout.main}>
        <header className={`${TOKENS.layout.topbar} ${TOKENS.colors.border} ${TOKENS.colors.bg}`}>
          <span className={TOKENS.typography.subtitle}>{title}</span>
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label={pendingCount > 0 ? `Abrir menu (${pendingCount} pendente${pendingCount === 1 ? '' : 's'})` : 'Abrir menu'}
            aria-expanded={isMenuOpen}
            aria-controls="app-sidebar"
            className={`${TOKENS.layout.iconButton} ${TOKENS.colors.interactiveHover}`}
          >
            ☰
            {pendingCount > 0 && <span aria-hidden="true" className={TOKENS.layout.menuAlert} />}
          </button>
        </header>
        <main className={TOKENS.layout.content}>
          <RoleGuard>{children}</RoleGuard>
        </main>
      </div>
    </div>
  );
}
