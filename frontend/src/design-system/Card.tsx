import React from 'react';
import { TOKENS } from './tokens';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  isCollapsible?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  noPadding?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  title,
  isCollapsible = false,
  isCollapsed = false,
  onToggleCollapse,
  noPadding = false,
  className = '',
  ...props
}) => {
  const paddingClass = noPadding ? '' : TOKENS.spacing.paddingCard;
  const cardClasses = `${TOKENS.borders.thin} ${TOKENS.colors.border} ${TOKENS.colors.surface} ${TOKENS.borders.rounded} ${paddingClass} transition-all duration-200 ${TOKENS.colors.cardHover} ${className}`;

  return (
    <div className={cardClasses} {...props}>
      {(title || isCollapsible) && (
        <div className={`flex justify-between items-center ${noPadding ? 'p-6 pb-4' : 'mb-4'}`}>
          {title && (
            <span className={TOKENS.typography.label}>{title}</span>
          )}
          {isCollapsible && onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className={`text-xs font-mono px-2 py-1 rounded transition-colors ${TOKENS.colors.cardToggle}`}
            >
              {isCollapsed ? '[▼]' : '[▲]'}
            </button>
          )}
        </div>
      )}
      <div className={`grid transition-all duration-200 ${isCollapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
        <div className="overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
};
