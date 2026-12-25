import { describe, expect, it } from 'vitest';
import {
  CUSTOMER_PORTAL_URL, DISTRICT_OFFERS, SITE_QUOTE_CONTACT, SOLO_PLANS, isContactLink, isStripeLink,
} from '../licensing/plans';

describe('license plans', () => {
  it('have the settled prices', () => {
    expect(SOLO_PLANS.map(p => [p.plan, p.price, p.per])).toEqual([
      ['monthly', '$24', 'per month'],
      ['yearly', '$219', 'per year'],
    ]);
    expect(DISTRICT_OFFERS.map(o => [o.plan, o.price, o.per])).toEqual([
      ['district_member', '$199', 'per clinician per year'],
    ]);
  });

  it('never sell lifetime', () => {
    expect([...SOLO_PLANS, ...DISTRICT_OFFERS].some(p => (p.plan as string) === 'lifetime')).toBe(false);
  });

  // Each link's price, plan metadata and return address were read from the live Stripe account on 2026-12-25.
  it('have the live payment link made for each price', () => {
    expect(Object.fromEntries(SOLO_PLANS.map(p => [p.plan, p.paymentLink]))).toEqual({
      monthly: 'https://buy.stripe.com/14A5kD7Vkb90fstgz92Nq04',
      yearly: 'https://buy.stripe.com/cNicN52B0gtk1BD2Ij2Nq05',
    });
  });

  it('only ever link to Stripe, or to an email or https contact', () => {
    for (const p of SOLO_PLANS) expect(p.paymentLink === null || isStripeLink(p.paymentLink)).toBe(true);
    expect(CUSTOMER_PORTAL_URL === null || isStripeLink(CUSTOMER_PORTAL_URL)).toBe(true);
    expect(SITE_QUOTE_CONTACT === null || isContactLink(SITE_QUOTE_CONTACT)).toBe(true);
  });

  it('link to the live account\'s customer portal (its login_page.url, checked in Stripe 2026-12-24)', () => {
    expect(CUSTOMER_PORTAL_URL).toBe('https://billing.stripe.com/p/login/14A28r2B090Sbcd5Uv2Nq00');
  });

  it('accept Stripe https links and refuse look-alikes', () => {
    expect(isStripeLink('https://buy.stripe.com/test_abc')).toBe(true);
    expect(isStripeLink('https://billing.stripe.com/p/login/abc')).toBe(true);
    for (const bad of [null, '', 'http://buy.stripe.com/x', 'https://buy.stripe.com.evil.test/x', 'https://evil.test/buy.stripe.com', 'javascript:alert(1)']) {
      expect(isStripeLink(bad)).toBe(false);
    }
  });

  it('accept an email or https contact, nothing else', () => {
    expect(isContactLink('mailto:sales@example.com')).toBe(true);
    expect(isContactLink('https://example.com/quote')).toBe(true);
    for (const bad of [null, 'mailto:nobody', 'http://example.com', 'javascript:alert(1)']) expect(isContactLink(bad)).toBe(false);
  });
});
