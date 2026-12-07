"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertIcon } from '@/design-system/AlertIcon';
import { EllieMark } from '@/design-system/EllieMark';
import { NavIcon } from '@/design-system/NavIcon';
import { TOKENS } from '@/design-system/tokens';
import { SessionPanel } from '@/components/SessionPanel';
import { ThemeToggle } from '@/components/ThemeToggle';
import { isActive, navItemsFor, REVIEW_PATH } from '@/lib/navigation';
import { usePendingQueue } from '@/state/pending';
import { useRole } from '@/state/session';

interface SidebarProps {
  isOpen: boolean;
  isCollapsed: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, isCollapsed, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { role, isReady } = useRole();
  const { count } = usePendingQueue();
  const items = isReady ? navItemsFor(role) : [];

  return (
    <aside
      id="app-sidebar"
      aria-label="Navegação principal"
      className={`${TOKENS.layout.sidebar} ${isOpen ? TOKENS.layout.sidebarOpen : TOKENS.layout.sidebarClosed} ${isCollapsed ? TOKENS.layout.sidebarCollapsed : ''} ${TOKENS.colors.sidebar}`}
    >
      <div className={`${TOKENS.layout.sidebarHeader} ${isCollapsed ? TOKENS.layout.sidebarHeaderCollapsed : ''}`}>
        <h2 className={TOKENS.layout.brand}>
          <EllieMark />
          <span className={`${TOKENS.typography.subtitle} ${isCollapsed ? TOKENS.layout.hiddenWhenCollapsed : ''}`}>Ellie</span>
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar menu"
          className={`md:hidden ${TOKENS.layout.iconButton} ${TOKENS.colors.sidebarHover}`}
        >
          ✕
        </button>
      </div>
      <nav className={TOKENS.layout.navList}>
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              aria-current={active ? 'page' : undefined}
              title={isCollapsed ? item.label : undefined}
              className={`${TOKENS.layout.navItem} ${isCollapsed ? TOKENS.layout.navItemCollapsed : ''} ${TOKENS.typography.body} ${TOKENS.colors.sidebarHover} ${active ? TOKENS.layout.navItemActive : ''}`}
            >
              <NavIcon name={item.icon} />
              <span className={isCollapsed ? TOKENS.layout.labelWhenCollapsed : ''}>{item.label}</span>
              {item.href === REVIEW_PATH && count > 0 && (
                <>
                  <span className={`${TOKENS.layout.navAlert} ${isCollapsed ? TOKENS.layout.hiddenWhenCollapsed : ''}`}>
                    <AlertIcon />
                    <span className="sr-only">{`${count} pendente${count === 1 ? '' : 's'}`}</span>
                  </span>
                  {isCollapsed && <span aria-hidden="true" className={TOKENS.layout.navDot} />}
                </>
              )}
            </Link>
          );
        })}
      </nav>
      <div className={`${TOKENS.layout.sidebarFooter} ${TOKENS.colors.sidebarDivider} ${isCollapsed ? TOKENS.layout.hiddenWhenCollapsed : ''}`}>
        <SessionPanel />
        <ThemeToggle />
        <div className={`${TOKENS.typography.caption} ${TOKENS.colors.sidebarMuted}`}>Versão 1.1.0</div>
      </div>
    </aside>
  );
}
