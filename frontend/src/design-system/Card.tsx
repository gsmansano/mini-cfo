import React from 'react';
import { TOKENS } from './tokens';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  isCollapsible?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Card: React.FC<CardProps> = ({
  children,
  title,
  isCollapsible = false,
  isCollapsed = false,
  onToggleCollapse,
  className = '',
  ...props
}) => {
  const cardClasses = `${TOKENS.borders.thin} ${TOKENS.colors.border} ${TOKENS.colors.surface} ${TOKENS.borders.rounded} ${TOKENS.spacing.paddingCard} transition-all duration-200 hover:border-slate-300 ${className}`;

  return (
    <div className={cardClasses} {...props}>
      {(title || isCollapsible) && (
        <div className="flex justify-between items-center mb-4">
          {title && (
            <span className={TOKENS.typography.label}>{title}</span>
          )}
          {isCollapsible && onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="text-xs font-mono px-2 py-1 bg-slate-50 text-slate-600 border border-slate-200 rounded hover:bg-slate-100 transition-colors"
            >
              {isCollapsed ? '[▼]' : '[▲]'}
            </button>
          )}
        </div>
      )}
      <div className={`overflow-hidden transition-all duration-200 ${isCollapsed ? 'h-0 opacity-0' : 'opacity-100'}`}>
        {children}
      </div>
    </div>
  );
};
