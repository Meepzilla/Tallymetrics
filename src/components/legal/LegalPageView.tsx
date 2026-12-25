'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import TopEdgeBar from '@/components/layout/TopEdgeBar';
import { APP_NAME } from '@/lib/appConstants';
import PrivacyContent from './PrivacyContent';
import RefundContent from './RefundContent';
import TermsContent from './TermsContent';

// The Terms, refund policy and Privacy Notice on their own, without the app around them. PasscodeGate shows them this
// way before the first passcode choice, so they can be read before agreeing to them. Nothing here loads student data or
// starts the free trial.

const LEGAL_PAGES = {
  '/terms': TermsContent,
  '/refund': RefundContent,
  '/privacy': PrivacyContent,
} as const;

export type LegalPath = keyof typeof LEGAL_PAGES;

/** The legal page an address is for (with or without the ending slash), or null. */
export function legalPathOf(pathname: string | null): LegalPath | null {
  const path = pathname?.replace(/\/+$/, '') ?? '';
  return Object.prototype.hasOwnProperty.call(LEGAL_PAGES, path) ? path as LegalPath : null;
}

/** `returnTo` is the address the reader came from in the app; null when this page was opened directly. */
export default function LegalPageView({ path, returnTo }: { path: LegalPath; returnTo: string | null }) {
  const Content = LEGAL_PAGES[path];
  const scrollRef = useRef<HTMLElement>(null);

  // A new page starts at its top, with the keyboard and screen reader there too. The browser title is the route's own.
  useEffect(() => {
    scrollRef.current?.scrollTo?.(0, 0);
    scrollRef.current?.focus();
  }, [path]);

  const back = (
    <Link href={returnTo ?? '/'} className="text-sm underline hover:text-primary">
      {returnTo ? 'Back' : `Open ${APP_NAME}`}
    </Link>
  );
  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <TopEdgeBar />
      <main ref={scrollRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto p-4 focus:outline-none sm:p-6">
        <div className="mx-auto mb-4 max-w-3xl">{back}</div>
        <Content />
        <div className="mx-auto mt-6 max-w-3xl">{back}</div>
      </main>
    </div>
  );
}
