import type { Role } from './identity';

export type NavIconKey = 'entry' | 'review' | 'calendar' | 'ledger' | 'dashboard' | 'settings';

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconKey;
  roles: readonly Role[];
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/entry', label: 'Lançar', icon: 'entry', roles: ['owner', 'staff'] },
  { href: '/review', label: 'Revisão', icon: 'review', roles: ['owner'] },
  { href: '/calendar', label: 'Calendário', icon: 'calendar', roles: ['owner'] },
  { href: '/ledger', label: 'Livro-caixa', icon: 'ledger', roles: ['owner'] },
  { href: '/dashboard', label: 'Painel', icon: 'dashboard', roles: ['owner'] },
  { href: '/settings', label: 'Configurações', icon: 'settings', roles: ['owner'] },
];

export const HOME_PATH = '/entry';
export const REVIEW_PATH = '/review';

function matches(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => matches(pathname, item.href));
}

export function canAccess(role: Role, pathname: string): boolean {
  const item = findNavItem(pathname);
  if (!item) return pathname === '/' ? true : role === 'owner';
  return item.roles.includes(role);
}

export function isActive(pathname: string, href: string): boolean {
  return matches(pathname, href);
}
