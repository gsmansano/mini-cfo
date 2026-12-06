import React from 'react';
import { TOKENS } from './tokens';

export type NavIconName = 'entry' | 'review' | 'calendar' | 'ledger' | 'dashboard' | 'settings' | 'collapse' | 'expand';

const PATHS: Record<NavIconName, string> = {
  entry: 'M12 5v14M5 12h14',
  review: 'M4 12l5 5L20 6',
  calendar: 'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4',
  ledger: 'M5 4h11l3 3v13H5zM8 10h8M8 14h8M8 18h5',
  dashboard: 'M5 20V11M12 20V4M19 20v-6',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  collapse: 'M15 6l-6 6 6 6',
  expand: 'M9 6l6 6-6 6',
};

interface NavIconProps {
  name: NavIconName;
  className?: string;
}

export const NavIcon: React.FC<NavIconProps> = ({ name, className = '' }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={`${TOKENS.icons.nav} ${className}`}>
    <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
