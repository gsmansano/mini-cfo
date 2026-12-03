import { TOKENS } from '@/design-system/tokens';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className={`${TOKENS.layout.pageHeader} ${TOKENS.colors.borderMuted}`}>
      <div className={TOKENS.layout.pageHeaderRow}>
        <div className={TOKENS.layout.pageHeaderText}>
          <h1 className={`sr-only md:not-sr-only ${TOKENS.typography.title}`}>{title}</h1>
          {description && <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted} md:mt-1`}>{description}</p>}
        </div>
        {actions && <div className={TOKENS.layout.pageHeaderActions}>{actions}</div>}
      </div>
    </header>
  );
}
