"use client";

import { useId } from 'react';
import { TOKENS } from '@/design-system/tokens';

interface DashSectionProps {
  title: string;
  summary?: string;
  summaryTone?: 'muted' | 'alert';
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

export function DashSection({ title, summary, summaryTone = 'muted', open, onToggle, children }: DashSectionProps) {
  const contentId = useId();
  return (
    <section className={TOKENS.dashboard.sectionPanel}>
      <button type="button" aria-expanded={open} aria-controls={open ? contentId : undefined} onClick={onToggle} className={TOKENS.dashboard.sectionBar}>
        <span className={TOKENS.dashboard.sectionBarTitle}>{title}</span>
        {summary && (
          <span className={summaryTone === 'alert' ? TOKENS.dashboard.sectionAlert : TOKENS.dashboard.sectionSummary}>{summary}</span>
        )}
        <svg aria-hidden="true" viewBox="0 0 20 20" className={`${TOKENS.card.chevron} ${TOKENS.dashboard.sectionChevron} ${open ? 'rotate-180' : ''}`}>
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div id={contentId} className={TOKENS.dashboard.sectionBody}>
          {children}
        </div>
      )}
    </section>
  );
}
