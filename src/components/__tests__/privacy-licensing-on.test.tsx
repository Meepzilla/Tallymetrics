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
    expect(html).toContain('The app never sends student data to a server');
  });

  it('says email is kept, for how long, and that a message can hold student information', () => {
    expect(html).toContain('Copies of email.');
    expect(html).toContain('deleted automatically after 365 days');
    expect(html).toContain('If we find student information in a message');
    // Email sent to us can carry student information, so neither may be promised without limits.
    expect(html).not.toContain('it never reaches a server');
    expect(html).not.toContain('None of it is student data.');
  });

  it('lists exactly what the license server receives and that it never receives student data', () => {
    expect(html).toContain('Licenses and payments');
    expect(html).toContain('It never receives student data.');
    expect(html).toContain('the license key you entered');
    expect(html).toContain('a random ID the app made for this device');
    expect(html).toContain('version number');
  });

  it('says which device identifiers it doesn\'t collect, since the license server gets a random device ID', () => {
    expect(html).toContain('hardware or advertising device identifiers');
  });

  it('names Stripe as the payment processor', () => {
    expect(html).toContain('https://stripe.com/privacy');
  });

  it('discloses the buyer email and encrypted key copy kept for online purchases', () => {
    expect(html).toContain('the email address given at checkout');
    expect(html).toContain('an encrypted copy of the key');
  });

  it('discloses the email kept for a license issued directly', () => {
    expect(html).toMatch(/For a license we issue to\s+you directly, it keeps the email address given for that license/);
  });

  it('promises 72-hour breach notice for license data and a change notice', () => {
    expect(html).toContain('within 72 hours of learning');
    expect(html).toContain('Changes to this notice');
    expect(html).toContain('Who this covers');
  });

  it('says a new trial shares its device ID, how to turn it off, and what the kind of device is for', () => {
    expect(html).toContain('A trial&#x27;s device ID.');
    expect(html).toContain('This is on unless you turn it off in Settings → License, which deletes the record.');
    expect(html).toContain('the trial can be matched to your purchase, and so to you');
    expect(html).toContain('24 months after the trial started');
    expect(html).toContain('the kind of device and browser, such as iPad and Safari');
    expect(html).not.toContain('can&#x27;t be matched to buyers');
  });

  it('says what business records are kept, how check-in dates are used, and that Stripe gets the device ID', () => {
    expect(html).toContain('Business information');
    expect(html).toContain('When devices last checked in.');
    expect(html).toContain('The Buy link also gives Stripe the device&#x27;s random ID');
    expect(html).toMatch(/marketing or survey\s+emails only if you have agreed/);
    expect(html).not.toContain('usage data');
  });
});
