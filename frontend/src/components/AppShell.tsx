"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { NavIcon } from '@/design-system/NavIcon';
import { TOKENS } from '@/design-system/tokens';
import { LoginScreen } from '@/components/LoginScreen';
import { RoleGuard } from '@/components/RoleGuard';
import { Sidebar } from '@/components/Sidebar';
import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';
import { findNavItem } from '@/lib/navigation';
import { usePendingQueue } from '@/state/pending';
import { useSession } from '@/state/session';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { isCollapsed, toggle: toggleCollapsed } = useSidebarCollapsed();
  const { count: pendingCount } = usePendingQueue();
  const { status } = useSession();
  const title = findNavItem(pathname)?.label ?? 'Ellie';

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

  if (status === 'loading') return <div aria-busy="true" className={TOKENS.login.screen} />;
  if (status === 'signed_out') return <LoginScreen />;

  return (
    <div className={TOKENS.layout.shell}>
      {isMenuOpen && <div aria-hidden="true" className={TOKENS.layout.overlay} onClick={() => setIsMenuOpen(false)} />}
      <Sidebar
        isOpen={isMenuOpen}
        isCollapsed={isCollapsed}
        onClose={() => setIsMenuOpen(false)}
      />
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
        title={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
        aria-controls="app-sidebar"
        aria-expanded={!isCollapsed}
        className={`${TOKENS.layout.collapseButton} ${isCollapsed ? TOKENS.layout.collapseButtonCollapsed : TOKENS.layout.collapseButtonExpanded} ${TOKENS.colors.raised}`}
      >
        <NavIcon name={isCollapsed ? 'expand' : 'collapse'} className={TOKENS.icons.small} />
      </button>
      <div className={isCollapsed ? TOKENS.layout.mainCollapsed : TOKENS.layout.main}>
        <header className={`${TOKENS.layout.topbar} ${TOKENS.colors.sidebar}`}>
          <span className={TOKENS.typography.subtitle}>{title}</span>
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label={pendingCount > 0 ? `Abrir menu (${pendingCount} pendente${pendingCount === 1 ? '' : 's'})` : 'Abrir menu'}
            aria-expanded={isMenuOpen}
            aria-controls="app-sidebar"
            className={`${TOKENS.layout.iconButton} ${TOKENS.colors.sidebarHover}`}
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
