import React, { useId } from 'react';
import { TOKENS } from './tokens';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  isCollapsible?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  noPadding?: boolean;
  centeredTitle?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  title,
  isCollapsible = false,
  isCollapsed = false,
  onToggleCollapse,
  noPadding = false,
  centeredTitle = false,
  className = '',
  ...props
}) => {
  const contentId = useId();
  const paddingClass = noPadding ? '' : centeredTitle ? TOKENS.card.slim : TOKENS.spacing.paddingCard;
  const cardClasses = `${TOKENS.borders.thin} ${TOKENS.colors.border} ${TOKENS.colors.surface} ${TOKENS.borders.rounded} ${paddingClass} transition-all duration-200 ${TOKENS.colors.cardHover} ${className}`;
  const collapsible = isCollapsible && Boolean(onToggleCollapse);
  const showContent = !collapsible || !isCollapsed;
  const headerSpacing = noPadding ? 'p-6 pb-4' : showContent ? 'mb-4' : '';

  return (
    <div className={cardClasses} {...props}>
      {collapsible ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-controls={showContent ? contentId : undefined}
          className={`${TOKENS.card.toggle} ${centeredTitle ? TOKENS.card.toggleCentered : TOKENS.card.toggleSpread} ${headerSpacing}`}
        >
          <span className={centeredTitle ? TOKENS.card.titleLarge : TOKENS.typography.label}>{title}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className={`${TOKENS.card.chevron} ${isCollapsed ? '' : 'rotate-180'}`}
          >
            <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        title && (
          <div className={`flex justify-between items-center ${headerSpacing}`}>
            <span className={TOKENS.typography.label}>{title}</span>
          </div>
        )
      )}
      {showContent && (
        <div id={contentId} className={centeredTitle ? TOKENS.card.slimBody : ''}>
          {children}
        </div>
      )}
    </div>
  );
};
