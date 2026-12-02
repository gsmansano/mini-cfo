import { Card } from '@/design-system/Card';
import { TOKENS } from '@/design-system/tokens';

export function ComingSoon({ message }: { message: string }) {
  return (
    <Card>
      <p className={`${TOKENS.typography.body} ${TOKENS.colors.textMuted}`}>{message}</p>
    </Card>
  );
}
