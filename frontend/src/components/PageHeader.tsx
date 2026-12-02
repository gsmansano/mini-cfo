import { TOKENS } from '@/design-system/tokens';

interface PageHeaderProps {
  title: string;
  description?: string;
}

export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className={`${TOKENS.layout.pageHeader} ${TOKENS.colors.borderMuted}`}>
      <h1 className={`sr-only md:not-sr-only ${TOKENS.typography.title}`}>{title}</h1>
      {description && <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted} md:mt-1`}>{description}</p>}
    </header>
  );
}
