"use client";

import { useState } from 'react';
import { TOKENS } from '@/design-system/tokens';
import { NoticeLine } from '@/components/NoticeLine';
import type { Notice } from '@/hooks/useLedgerActions';
import { FeeHistory } from './FeeHistory';
import { FeesPanel } from './FeesPanel';
import { SavedCardsPanel } from './SavedCardsPanel';

export function CardsSettings() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [feeVersion, setFeeVersion] = useState(0);
  const notify = (text: string) => setNotice({ kind: 'success', text });

  return (
    <div className={TOKENS.settings.screen}>
      <NoticeLine notice={notice} />
      <FeesPanel
        notify={(text) => {
          notify(text);
          setFeeVersion((value) => value + 1);
        }}
      />
      <SavedCardsPanel notify={notify} />
      <FeeHistory version={feeVersion} />
    </div>
  );
}
