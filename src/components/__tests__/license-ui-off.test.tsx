import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import LicenseCard from '@/components/settings/LicenseCard';
import LicensePurchasedPage from '@/app/(app)/license-purchased/page';

// With licensing off (the shipped app), Settings shows no License card and the purchase page sells and reads nothing.
describe('licensing screens while licensing is off', () => {
  it('Settings has no License card', () => {
    expect(renderToStaticMarkup(<LicenseCard />)).toBe('');
  });

  it('the purchase page only says licenses aren\'t available', () => {
    const html = renderToStaticMarkup(<LicensePurchasedPage />);
    expect(html).toContain('available in this version');
    expect(html).not.toMatch(/Getting your license key|Activate/);
  });
});
