"use client";

import { Button } from '@/design-system/Button';
import { TOKENS } from '@/design-system/tokens';
import { AMOUNT_VARIES_HINT } from '@/lib/schedule';

interface AmountVariesToggleProps {
  value: boolean;
  showHint?: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}

export function AmountVariesToggle({ value, showHint = true, disabled, onChange }: AmountVariesToggleProps) {
  const option = (varies: boolean, label: string) => (
    <Button
      type="button"
      size="sm"
      variant={value === varies ? 'primary' : 'outline'}
      aria-pressed={value === varies}
      onClick={() => onChange(varies)}
      disabled={disabled}
    >
      {label}
    </Button>
  );

  return (
    <div role="group" aria-label="Valor" className={TOKENS.schedule.lines}>
      <div className={TOKENS.schedule.kinds}>
        {option(false, 'Valor sempre igual')}
        {option(true, 'Valor muda a cada vez')}
      </div>
      {value && showHint && <p className={TOKENS.schedule.hint}>{AMOUNT_VARIES_HINT}</p>}
    </div>
  );
}
