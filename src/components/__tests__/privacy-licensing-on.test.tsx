import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The Privacy Notice once licensing is switched on (mocked here only; the shipped switch stays off): it says what the
// license server receives and keeps, and still that student data is never sent.
vi.mock('@/lib/licensing/config', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/config')>()),
  licensingEnabled: () => true,
}));

import PrivacyPage from '@/app/(app)/privacy/page';

describe('Privacy Notice with licensing on', () => {
  const html = renderToStaticMarkup(<PrivacyPage />);

  it('no longer says nothing is sent to a server', () => {
    expect(html).not.toContain('Nothing is sent to a server');
    expect(html).toContain('Student data is never sent to a server');
  });

  it('lists exactly what the license server receives and that it never receives student data', () => {
    expect(html).toContain('Licenses and payments');
    expect(html).toContain('It never receives student data.');
    expect(html).toContain('the license key you entered');
    expect(html).toContain('a random ID the app made for this device');
    expect(html).toContain('version number');
  });

  it('names Stripe as the payment processor', () => {
    expect(html).toContain('https://stripe.com/privacy');
  });
});
