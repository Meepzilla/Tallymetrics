// The email a buyer gets with their license key, sent through Resend when Stripe says a checkout was paid (stripe.ts).
// It is off until the Worker has both RESEND_API_KEY and LICENSE_EMAIL_FROM. It carries the key, the plan, and how to
// use and cancel it: nothing about students, and nothing else the license server holds.

import { CUSTOMER_PORTAL_URL, SOLO_PLANS } from '../../src/lib/licensing/plans';
import { APP_ADDRESS } from '../../src/lib/app-address';

/** Where a buyer's reply goes: the contact address the app and its policies give. */
export const REPLY_TO = 'devinllewis+tallymetrics@pm.me';
const TIMEOUT_MS = 8000;

export interface KeyEmailEnv {
  /** Secret: a Resend API key with sending access only. */
  RESEND_API_KEY?: string;
  /** The sender, on a domain verified in Resend: "Name <address>" (wrangler.jsonc). */
  LICENSE_EMAIL_FROM?: string;
}
export interface KeyEmail { to: string; key: string; plan: 'monthly' | 'yearly'; sessionId: string }
/** retry: sending again later may work. Only a message Resend finds invalid (400, 422), such as a bad address, never will. */
export type KeyEmailResult = { sent: true } | { sent: false; reason: string; retry: boolean };

export const keyEmailEnabled = (env: KeyEmailEnv): boolean => !!env.RESEND_API_KEY && !!env.LICENSE_EMAIL_FROM;

/**
 * The message. The same purchase must always give the same text: a repeat is sent under the same idempotency key, which
 * Resend refuses if anything in it changed. So no dates. It gives the renewal terms with the amount, because the buyer has
 * to get those in a form they can keep (docs/legal/README.md, question 1).
 */
export function keyEmailText({ key, plan }: Pick<KeyEmail, 'key' | 'plan'>): string {
  const period = plan === 'yearly' ? 'year' : 'month';
  const price = SOLO_PLANS.find(p => p.plan === plan)?.price;
  return [
    'Thank you for buying Tallymetrics.',
    '',
    `Your license key: ${key}`,
    `Your plan: Solo ${plan}`,
    '',
    'To use it:',
    `1. Open Tallymetrics from its Home Screen icon, or go to ${APP_ADDRESS}`,
    '2. Go to Settings, then License.',
    '3. Enter the key and choose Activate.',
    '',
    'If you activated it on the page after paying, that browser is ready. The Home Screen app is separate, even on the same iPad, so enter the key there too. The key works on up to 3 devices, and a browser and the Home Screen app each count as one.',
    '',
    `Your plan renews automatically: your card is charged ${price} every ${period}, plus any tax, until you cancel. We will tell you before any price change takes effect. Cancelling stops the next renewal, and the app keeps working until the end of the period you paid for.`,
    '',
    ...(CUSTOMER_PORTAL_URL ? [`To cancel or change your card, sign in with this email address at ${CUSTOMER_PORTAL_URL}`] : []),
    'You can also reply to this email and we will cancel it for you.',
    plan === 'yearly'
      ? 'Refunds: a full refund if you ask within 30 days of the purchase or of a yearly renewal.'
      : 'Refunds: a month already started is not refunded.',
    '',
    `Terms of Service: ${APP_ADDRESS}/terms/`,
    `Refund and Cancellation Policy: ${APP_ADDRESS}/refund/`,
    '',
    'Keep this email: it has your key. Anyone with the key can use one of your devices, so don\'t forward it. If you reply, please don\'t include any student information.',
  ].join('\n');
}

export async function sendKeyEmail(env: KeyEmailEnv, email: KeyEmail, fetchImpl: typeof fetch = fetch): Promise<KeyEmailResult> {
  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'User-Agent': 'tallymetrics-license-server',
        // Stripe can deliver one checkout twice. Resend sends one email for the same value within 24 hours.
        'Idempotency-Key': `license-key/${email.sessionId}`,
      },
      body: JSON.stringify({
        from: env.LICENSE_EMAIL_FROM, to: [email.to], reply_to: REPLY_TO, subject: 'Your Tallymetrics license key', text: keyEmailText(email),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return { sent: true };
    // Only the number: Resend's message can repeat an email address.
    return { sent: false, reason: `Resend answered ${response.status}`, retry: response.status !== 400 && response.status !== 422 };
  } catch {
    return { sent: false, reason: 'Resend did not answer', retry: true };
  }
}
