import React from 'react';
import { TOKENS } from './tokens';

export const EllieMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg aria-hidden="true" viewBox="4 3.5 24 24" className={`${TOKENS.icons.brand} ${className}`}>
    <g transform="translate(-1.2 0.6)">
      <ellipse cx="20.6" cy="13.6" rx="7.2" ry="8.4" fill="currentColor" opacity="0.55" />
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M6 12.5a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0Z M9.9 10.6a1.15 1.15 0 1 0 2.3 0a1.15 1.15 0 1 0 -2.3 0Z"
      />
      <path
        d="M8.3 14.6C5.9 19 6.1 24.6 10 25.7C12 26.2 13.2 24.5 11.6 23.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </g>
  </svg>
);
