// What Tallymetrics costs and where to buy it. Shown in Settings → License (LicenseCard).
//
// The prices were re-settled 2026-12-23 ($24/mo, $219/yr, district $199). Solo checkout was off from
// 2026-12-22 and is on again since 2026-12-25. Each link also has to be active in Stripe, or its button opens a page
// saying it is deactivated; docs/licensing.md, "Solo checkout", says how to turn it off. The customer portal link is
// shared across prices. The district quote contact was set 2026-12-21 (Devin's pick, the same address the landing page uses), so
// Settings shows an "Ask for a quote" link for districts. A plan with no link shows as "not available yet" rather
// than a broken button.
//
// Solo clinicians subscribe monthly or yearly by card. Districts buy seats by quote and invoice (purchase orders
// accepted): each clinician gets their own key (plan "district_member", 3 devices), issued from the district's seat
// pool in the admin app or the district portal (tallymetrics-admin). Lifetime is not sold: it is issued by hand for the
// owner's own account.

import type { LicensePlan } from './token';


export interface SoloPlan {
  plan: Extract<LicensePlan, 'monthly' | 'yearly'>;
  name: string;
  /** Display price, e.g. "$24". */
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
  { plan: 'monthly', name: 'Solo monthly', price: '$24', per: 'per month', summary: 'One clinician. Cancel any time.', paymentLink: 'https://buy.stripe.com/14A5kD7Vkb90fstgz92Nq04' },
  { plan: 'yearly', name: 'Solo yearly', price: '$219', per: 'per year', summary: 'One clinician. $69 less than paying monthly.', paymentLink: 'https://buy.stripe.com/cNicN52B0gtk1BD2Ij2Nq05' },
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
  { plan: 'district_member', name: 'District', price: '$199', per: 'per clinician per year', summary: 'Each clinician gets their own key, for up to 3 devices.' },
];

/** Where schools and districts ask for a quote (billed by invoice; purchase orders accepted): mailto: or https:. Null until there is one. */
export const SITE_QUOTE_CONTACT: string | null = 'mailto:devinllewis+tallymetrics@pm.me';

/**
 * Stripe's customer portal login link (https://billing.stripe.com/p/login/…), where subscribers cancel or change cards.
 * Its ID is the same as the first Solo monthly payment link's, which looks like a paste mistake but isn't: checked
 * 2026-12-24 against the live account, whose portal configuration gives exactly this address (login_page.url).
 */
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
