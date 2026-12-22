// What Tallymetrics costs and where to buy it. Shown in Settings → License (LicenseCard).
//
// The prices were re-settled 2026-12-21 ($29/mo, $249/yr, district $219). The Stripe Payment Links below are
// the new $29/$249 live links, created and verified 2026-12-21. The old $20/$199 links stay active until this
// change deploys, then they get deactivated. The customer portal link is shared across prices. The district
// quote contact stays empty by decision (2026-12-20): districts are held until the product ships fully, so no quote
// path is shown yet. A plan with no link shows as "not available yet" rather than a broken button.
//
// Solo clinicians subscribe monthly or yearly by card. Districts buy seats by quote and invoice (purchase orders
// accepted): each clinician gets their own key (plan "district_member", 3 devices), issued from the district's seat
// pool in the admin app or the district portal (tallymetrics-admin). Lifetime is not sold: it is issued by hand for the
// owner's own account.

import type { LicensePlan } from './token';


export interface SoloPlan {
  plan: Extract<LicensePlan, 'monthly' | 'yearly'>;
  name: string;
  /** Display price, e.g. "$29". */
  price: string;
  /** What the price is per, e.g. "per month". */
  per: string;
  summary: string;
  /**
   * The Stripe Payment Link (https://buy.stripe.com/…), whose metadata "plan" must match `plan` and whose success URL
   * must be https://<app address>/license-purchased/?session_id={CHECKOUT_SESSION_ID}. Null until it exists.
   */
  paymentLink: string | null;
}

export const SOLO_PLANS: readonly SoloPlan[] = [
  { plan: 'monthly', name: 'Solo monthly', price: '$29', per: 'per month', summary: 'One clinician. Cancel any time.', paymentLink: 'https://buy.stripe.com/7sYcN5grQ4KC6VX5Uv2Nq02' },
  { plan: 'yearly', name: 'Solo yearly', price: '$249', per: 'per year', summary: 'One clinician. $99 less than paying monthly.', paymentLink: 'https://buy.stripe.com/7sY00j0sSb900xz82D2Nq03' },
];

export interface DistrictOffer {
  plan: Extract<LicensePlan, 'district_member'>;
  name: string;
  /** Display price per clinician. */
  price: string;
  per: string;
  summary: string;
}

export const DISTRICT_OFFERS: readonly DistrictOffer[] = [
  { plan: 'district_member', name: 'District', price: '$219', per: 'per clinician per year', summary: 'Each clinician gets their own key, for up to 3 devices.' },
];

/** Where schools and districts ask for a quote (billed by invoice; purchase orders accepted): mailto: or https:. Null until there is one. */
export const SITE_QUOTE_CONTACT: string | null = null;

/** Stripe's customer portal login link (https://billing.stripe.com/p/login/…), where subscribers cancel or change cards. */
export const CUSTOMER_PORTAL_URL: string | null = 'https://billing.stripe.com/p/login/14A28r2B090Sbcd5Uv2Nq00';

const STRIPE_HOSTS = ['buy.stripe.com', 'billing.stripe.com', 'checkout.stripe.com'];

/** Whether a link goes to Stripe over https, so a mistyped buy or portal link can't send people elsewhere. */
export function isStripeLink(url: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && STRIPE_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

/** Whether the district contact is an email address (mailto:) or an https page. */
export function isContactLink(url: string | null): url is string {
  if (!url) return false;
  if (url.startsWith('mailto:')) return /^mailto:[^\s@]+@[^\s@]+$/.test(url);
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}
