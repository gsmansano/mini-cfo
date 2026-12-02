"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertIcon } from '@/design-system/AlertIcon';
import { TOKENS } from '@/design-system/tokens';
import { RoleSwitcher } from '@/components/RoleSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { isActive, navItemsFor, REVIEW_PATH } from '@/lib/navigation';
import { usePendingQueue } from '@/state/pending';
import { useRole } from '@/state/role';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { role, isReady } = useRole();
  const { count } = usePendingQueue();
  const items = isReady ? navItemsFor(role) : [];

  return (
    <aside
      id="app-sidebar"
      aria-label="Navegação principal"
      className={`${TOKENS.layout.sidebar} ${isOpen ? TOKENS.layout.sidebarOpen : TOKENS.layout.sidebarClosed} ${TOKENS.colors.border} ${TOKENS.colors.bg} ${TOKENS.colors.text}`}
    >
      <div className="mb-10 flex items-center justify-between">
        <h2 className={`${TOKENS.typography.label} ${TOKENS.colors.textLight}`}>Personal CFO</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar menu"
          className={`md:hidden ${TOKENS.layout.iconButton} ${TOKENS.colors.interactiveHover}`}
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
              className={`${TOKENS.layout.navItem} ${TOKENS.typography.body} ${TOKENS.colors.text} ${TOKENS.colors.interactiveHover} ${active ? TOKENS.layout.navItemActive : ''}`}
            >
              {item.label}
              {item.href === REVIEW_PATH && count > 0 && (
                <span className={TOKENS.layout.navAlert}>
                  <AlertIcon />
                  <span className="sr-only">{`${count} pendente${count === 1 ? '' : 's'}`}</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className={`pt-4 border-t ${TOKENS.colors.borderMuted} space-y-4`}>
        <RoleSwitcher />
        <ThemeToggle />
        <div className={`${TOKENS.typography.caption} ${TOKENS.colors.textLight}`}>Versão 1.1.0</div>
      </div>
    </aside>
  );
}
