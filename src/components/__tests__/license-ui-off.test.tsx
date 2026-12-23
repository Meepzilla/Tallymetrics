import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// Licensing is on in the shipped app; these tests exercise the off state by mocking the switch off, the mirror of
// privacy-licensing-on.test.tsx mocking it on.
vi.mock('@/lib/licensing/config', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/config')>()),
  licensingEnabled: () => false,
}));

import LicenseCard from '@/components/settings/LicenseCard';
import LicensePurchasedPage from '@/app/(app)/license-purchased/page';
import PrivacyPage from '@/app/(app)/privacy/page';
import LicenseBanner, { LicenseNotice } from '@/components/LicenseBanner';
import { UNRESTRICTED, entitlementFor } from '@/lib/licensing/entitlement';
import { trialStatus } from '@/lib/licensing/trial';

// With licensing off (mocked above), Settings shows no License card and the purchase page sells and reads nothing.
describe('licensing screens while licensing is off', () => {
  it('Settings has no License card', () => {
    expect(renderToStaticMarkup(<LicenseCard />)).toBe('');
  });

  it('the purchase page only says licenses aren\'t available', () => {
    const html = renderToStaticMarkup(<LicensePurchasedPage />);
    expect(html).toContain('available in this version');
    expect(html).not.toMatch(/Getting your license key|Activate/);
  });

  it('the Privacy Notice says nothing is sent to a server, and has no license section', () => {
    const html = renderToStaticMarkup(<PrivacyPage />);
    expect(html).toContain('Nothing is sent to a server');
    expect(html).not.toContain('Licenses and payments');
    expect(html).toMatch(/grades, device\s+identifiers/);
  });

  it('no page shows a trial, grace or read-only notice', () => {
    expect(renderToStaticMarkup(<LicenseBanner />)).toBe('');
    expect(renderToStaticMarkup(<LicenseNotice entitlement={UNRESTRICTED} />)).toBe('');
  });
});

// The notices themselves, for the states licensing can reach once it is switched on (rendered directly here).
describe('license notices', () => {
  const render = (e: Parameters<typeof LicenseNotice>[0]['entitlement']) => renderToStaticMarkup(<LicenseNotice entitlement={e} />);

  it('read-only after the trial, with what is still allowed', () => {
    const html = render(entitlementFor({ state: 'none' }, true, trialStatus('2020-01-01', '2026-12-19')));
    expect(html).toContain('Read-only');
    expect(html).toContain('60-day free trial has ended');
    expect(html).toMatch(/view,\s+export, back up and delete/);
    expect(html).toMatch(/href="\/settings\/?#license"/);
  });

  it('days left on the trial', () => {
    expect(render(entitlementFor({ state: 'none' }, true, trialStatus('2026-12-10', '2026-12-19')))).toContain('60-day free trial: 51 days left');
  });

  it('a grace-period reminder', () => {
    expect(render(entitlementFor({ state: 'grace', plan: 'yearly' }, true))).toContain('License ended');
  });

  it('a paused district license notice', () => {
    const html = render(entitlementFor({ state: 'none' }, true, null, true));
    expect(html).toContain('District license paused');
    expect(html).toContain('resumes automatically');
  });

  it('nothing with a current license', () => {
    expect(render(entitlementFor({ state: 'active', plan: 'yearly' }, true))).toBe('');
  });
});
