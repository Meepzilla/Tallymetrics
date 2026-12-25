import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import PrivacyPage from '@/app/(app)/privacy/page';
import RefundPage from '@/app/(app)/refund/page';
import TermsPage from '@/app/(app)/terms/page';

// The published Terms, refund policy and Privacy Notice: in effect, dated, and with no draft notes left in them.
describe.each([
  ['Terms', TermsPage, 'terms-of-service'],
  ['Refund policy', RefundPage, 'refund-policy'],
  ['Privacy Notice', PrivacyPage, 'privacy-policy'],
])('%s', (_name, Page, file) => {
  const html = renderToStaticMarkup(<Page />);
  const doc = fs.readFileSync(`docs/legal/${file}.md`, 'utf8');

  it('shows the date it took effect, the same as its document', () => {
    const date = /(?:Effective|In effect and last updated)\s+(\w+ \d+, \d{4})/;
    expect(html.match(date)?.[1]).toBeTruthy();
    expect(html.match(date)?.[1]).toBe(doc.match(date)?.[1]);
  });

  it('has no draft notes', () => {
    for (const text of [html, doc]) expect(text).not.toMatch(/\bdraft\b|not in effect|\[DECISION|Lawyer:/i);
  });

  it('names the same party as its document', () => {
    expect(html.includes('LLC')).toBe(false);
    if (file !== 'refund-policy') for (const text of [html, doc]) expect(text).toContain('Devin Lewis, doing business as Tallymetrics');
  });
});
