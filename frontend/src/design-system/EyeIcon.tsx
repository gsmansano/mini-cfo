import React from 'react';
import { TOKENS } from './tokens';

interface EyeIconProps {
  className?: string;
}

export const EyeIcon: React.FC<EyeIconProps> = ({ className = '' }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={`${TOKENS.icons.eye} ${className}`}>
    <path
      d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
  </svg>
);
