import React from 'react';
import { TOKENS } from './tokens';

export type StatusIconName = 'approved' | 'pending' | 'rejected' | 'recurring' | 'open' | 'overdue';

const SHAPES: Record<StatusIconName, React.ReactNode> = {
  approved: <path d="M5 12l5 5L20 7" />,
  pending: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  rejected: <path d="M6 6l12 12M18 6L6 18" />,
  recurring: <path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4" />,
  open: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <circle cx="12" cy="16" r="0.5" />
    </>
  ),
  overdue: (
    <>
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v4M12 17.5v.5" />
    </>
  ),
};

interface StatusIconProps {
  name: StatusIconName;
  label: string;
}

export const StatusIcon: React.FC<StatusIconProps> = ({ name, label }) => (
  <span title={label} className={`${TOKENS.statusIcon.base} ${TOKENS.statusIcon[name]}`}>
    <svg aria-hidden="true" viewBox="0 0 24 24" className={TOKENS.icons.small} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {SHAPES[name]}
    </svg>
    <span className="sr-only">{label}</span>
  </span>
);
