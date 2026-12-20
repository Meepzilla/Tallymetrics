// What Tallymetrics costs and where to buy it. On this staging branch licensing is on (config.ts) and the Stripe
// links below are TEST-mode links for staging only. Master keeps them null: a plan with no link shows as
// "not available yet" rather than a broken button. THIS BRANCH IS NEVER MERGED.
//
// The prices are settled. Solo clinicians subscribe monthly or yearly by card. Schools and districts buy site
// licenses by quote and invoice (purchase orders accepted), and their key is issued by hand (admin/issue with
// plan "school" or "site", and seats as maxDevices). Lifetime is not sold: it is issued by hand for the owner's
// own account.

import type { LicensePlan } from './token';


export interface SoloPlan {
  plan: Extract<LicensePlan, 'monthly' | 'yearly'>;
  name: string;
  /** Display price, e.g. "$20". */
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
  { plan: 'monthly', name: 'Solo monthly', price: '$20', per: 'per month', summary: 'One clinician. Cancel any time.', paymentLink: 'https://buy.stripe.com/test_3cIfZg42dgqddGkd7z4AU00' },
  { plan: 'yearly', name: 'Solo yearly', price: '$199', per: 'per year', summary: 'One clinician. $41 less than paying monthly.', paymentLink: 'https://buy.stripe.com/test_cNi7sKbuFei59q4ebD4AU01' },
];

export interface SiteOffer {
  plan: Extract<LicensePlan, 'school' | 'site'>;
  name: string;
  /** Display price per clinician. */
  price: string;
  per: string;
  summary: string;
}

export const SITE_OFFERS: readonly SiteOffer[] = [
  { plan: 'school', name: 'School', price: '$179', per: 'per clinician per year', summary: 'One key for a school\'s clinicians.' },
  { plan: 'site', name: 'District', price: '$149', per: 'per clinician per year', summary: 'One key for a district\'s clinicians.' },
];

/** Where schools and districts ask for a quote (billed by invoice; purchase orders accepted): mailto: or https:. Null until there is one. */
export const SITE_QUOTE_CONTACT: string | null = null;

/** Stripe's customer portal login link (https://billing.stripe.com/p/login/…), where subscribers cancel or change cards. */
export const CUSTOMER_PORTAL_URL: string | null = 'https://billing.stripe.com/p/login/test_3cIfZg42dgqddGkd7z4AU00';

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
