// What Tallymetrics costs and where to buy it. Licensing is off (config.ts), so nothing here is shown yet.
//
// PLACEHOLDERS: the prices are not decided, and the links are empty until the Stripe Payment Links and customer
// portal exist (docs/licensing.md). A plan with no link shows as "not available yet" rather than a broken button.
//
// Clinicians buy monthly, yearly or lifetime plans themselves by card. Districts buy site licenses by quote and
// invoice (purchase order), and their key is issued by hand (admin/issue with plan "site").

import type { LicensePlan } from './token';

/** True while the prices below are placeholders; the License card says so. */
export const PRICES_ARE_PLACEHOLDERS = true;

export interface ClinicianPlan {
  plan: Extract<LicensePlan, 'monthly' | 'yearly' | 'lifetime'>;
  name: string;
  /** Display price, e.g. "$9". */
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

export const CLINICIAN_PLANS: readonly ClinicianPlan[] = [
  { plan: 'monthly', name: 'Monthly', price: '$9', per: 'per month', summary: 'Cancel any time.', paymentLink: null },
  { plan: 'yearly', name: 'Yearly', price: '$90', per: 'per year', summary: 'Two months free compared with monthly.', paymentLink: null },
  { plan: 'lifetime', name: 'Lifetime', price: '$199', per: 'once', summary: 'Pay once; includes future updates.', paymentLink: null },
];

export const DISTRICT_OFFER = {
  name: 'District site license',
  /** Display price per clinician seat. */
  price: '$60',
  per: 'per clinician per year',
  summary: 'One key for your district\'s clinicians, billed by quote and invoice (purchase orders accepted).',
  /** Where districts ask for a quote: a mailto: or https: address. Null until there is one. */
  contact: null as string | null,
};

/** Stripe's customer portal login link (https://billing.stripe.com/p/login/…), where subscribers cancel or change cards. */
export const CUSTOMER_PORTAL_URL: string | null = null;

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
