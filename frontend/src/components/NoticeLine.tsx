import { TOKENS } from '@/design-system/tokens';
import type { Notice } from '@/hooks/useLedgerActions';

export function NoticeLine({ notice }: { notice: Notice | null }) {
  return (
    <div aria-live="polite">
      {notice && (
        <p
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`${TOKENS.feedback.base} ${notice.kind === 'success' ? TOKENS.feedback.success : TOKENS.feedback.error}`}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
