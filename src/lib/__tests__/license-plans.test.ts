import { describe, expect, it } from 'vitest';
import { CLINICIAN_PLANS, CUSTOMER_PORTAL_URL, DISTRICT_OFFER, isContactLink, isStripeLink } from '../licensing/plans';

describe('license plans', () => {
  it('offer clinicians monthly, yearly and lifetime, each with a price', () => {
    expect(CLINICIAN_PLANS.map(p => p.plan)).toEqual(['monthly', 'yearly', 'lifetime']);
    for (const p of CLINICIAN_PLANS) expect(p.price).toMatch(/^\$\d+(\.\d{2})?$/);
    expect(DISTRICT_OFFER.price).toMatch(/^\$\d+/);
  });

  it('only ever link to Stripe, or to an email or https contact', () => {
    for (const p of CLINICIAN_PLANS) expect(p.paymentLink === null || isStripeLink(p.paymentLink)).toBe(true);
    expect(CUSTOMER_PORTAL_URL === null || isStripeLink(CUSTOMER_PORTAL_URL)).toBe(true);
    expect(DISTRICT_OFFER.contact === null || isContactLink(DISTRICT_OFFER.contact)).toBe(true);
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
