import React from 'react';
import { TOKENS } from './tokens';

interface AlertIconProps {
  className?: string;
}

export const AlertIcon: React.FC<AlertIconProps> = ({ className = '' }) => (
  <svg aria-hidden="true" viewBox="0 0 20 20" className={`${TOKENS.icons.alert} ${className}`}>
    <circle cx="10" cy="10" r="9" fill="currentColor" />
    <path d="M10 5.5v5.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="10" cy="14.25" r="1.25" fill="white" />
  </svg>
);
