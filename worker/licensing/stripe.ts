// Stripe webhooks: checks each delivery's signature, then keeps the license database in step with payments.
//
// Set metadata "plan" (monthly or yearly) on each Payment Link or Checkout Session; a checkout without it is ignored.
// Both are subscriptions (checkouts in subscription mode). Lifetime and district licenses are never sold
// through checkout: they are issued by hand (admin/issue, or the admin app for districts).
//
// Events handled (choose these when adding the webhook endpoint in Stripe):
// - checkout.session.completed, checkout.session.async_payment_succeeded: a paid checkout creates its license, and its key
//   is emailed to the buyer (key-email.ts). If the email can't be sent for now, the event is answered with an error, so
//   Stripe delivers it again and the key is emailed then. The license works meanwhile.
// - customer.subscription.created, customer.subscription.updated: the license runs to the end of the paid period
//   (this event also arrives on each renewal) while the subscription is active or trialing; a past_due or other
//   unpaid status leaves it as it is; a subscription that has ended or stopped being paid is cancelled.
// - customer.subscription.deleted: the license is cancelled, ending when the subscription ended. A cancelled license
//   ignores any later event but another deletion, which can only shorten it.
// A subscription event that arrives before its checkout has made the license is answered with an error, so Stripe
// delivers it again once the license exists (otherwise a cancellation would be lost and the checkout's provisional
// period would stand). It stops asking after SUBSCRIPTION_RETRY_WINDOW_MS, for a subscription no checkout will create.
// A refund ends a license only by cancelling its subscription (refund and cancel in Stripe), or by admin/revoke.

import { checkoutLicenseKey, hmacSha256Hex, randomId, sha256Hex, timingSafeEqual, vaultEncrypt } from './crypto';
import type { KeyEmail, KeyEmailResult } from './key-email';
import type { LicenseRecord, LicenseStore } from './store';
import type { LicensePlan } from '../../src/lib/licensing/token';

/** How old a signed delivery may be (Stripe's own libraries use 5 minutes). */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * How long a new subscription's license runs before the first subscription event sets its real end: the events can
 * arrive in any order, so the checkout gives the license a period of its own, a few days longer than the plan's.
 */
const PROVISIONAL_PERIOD_MS: Record<'monthly' | 'yearly', number> = { monthly: 35 * DAY_MS, yearly: 370 * DAY_MS };
/**
 * How long after Stripe created a subscription event it is retried while its license doesn't exist yet. A checkout
 * arrives within seconds; a subscription sold some other way never gets a license and stops failing after this.
 */
export const SUBSCRIPTION_RETRY_WINDOW_MS = DAY_MS;
/** Devices a license may be active on unless issued with its own number (a school or district license's seats). */
export const DEFAULT_MAX_DEVICES = 3;

/** Whether the Stripe-Signature header is valid for this body and secret, and recent. */
export async function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowMs: number): Promise<boolean> {
  if (!header) return false;
  const parts = header.split(',').map(p => p.trim().split('='));
  const timestamp = Number(parts.find(([k]) => k === 't')?.[1]);
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v ?? '');
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false;
  if (Math.abs(nowMs / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = await hmacSha256Hex(secret, `${timestamp}.${rawBody}`);
  for (const signature of signatures) if (await timingSafeEqual(signature, expected)) return true;
  return false;
}

type StripeObject = Record<string, unknown>;
export interface StripeEvent { id: string; type: string; created?: number; data: { object: StripeObject } }

const str = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);
/** A Stripe ID field, which is an ID string, or an object with one when the field was expanded. */
const idOf = (value: unknown): string | null => str(value) ?? (value && typeof value === 'object' ? str((value as StripeObject).id) : null);

/** The end of a subscription's paid period, in ms. Newer API versions keep it on each item instead of the subscription. */
export function subscriptionPeriodEnd(sub: StripeObject): number | null {
  if (typeof sub.current_period_end === 'number') return sub.current_period_end * 1000;
  const items = (sub.items as { data?: StripeObject[] } | undefined)?.data ?? [];
  const ends = items.map(i => i.current_period_end).filter((v): v is number => typeof v === 'number');
  return ends.length ? Math.max(...ends) * 1000 : null;
}

const ENDED_SUBSCRIPTION = new Set(['canceled', 'incomplete_expired', 'unpaid']);
/**
 * The statuses in which the subscription has been paid for its current period, so its period end may extend the
 * license. Any other status (past_due after a failed renewal, incomplete, or one Stripe adds later) leaves the license
 * as it is: Stripe moves the period end on before the renewal is paid, and the app's grace period covers retries.
 */
const PAID_SUBSCRIPTION = new Set(['active', 'trialing']);

/**
 * Whether the subscription is paused: by the customer portal's pause (pause_collection set; Stripe keeps the status
 * "active" and moves the period on without charging) or with status "paused". A paused subscription is not paying, so
 * its period end must not extend the license.
 */
export function subscriptionPaused(sub: StripeObject): boolean {
  return sub.status === 'paused' || (!!sub.pause_collection && typeof sub.pause_collection === 'object');
}

/** The key vault version of the copy a checkout stores (version 1 belongs to the admin app). */
export const STRIPE_KEY_VAULT_VERSION = 2;

/**
 * keySecret works out each buyer's key. vaultSecretV2 (KEY_VAULT_SECRET_V2), when set, also stores an encrypted copy
 * of the key that the admin app can reveal; without it the license is hash-only.
 */
export interface WebhookContext {
  store: LicenseStore;
  keySecret: string;
  vaultSecretV2?: string;
  now: number;
  /** Emails a buyer their key. Absent when the Worker isn't set up to send email. */
  emailKey?: (email: KeyEmail) => Promise<KeyEmailResult>;
}

type VaultFields = Pick<LicenseRecord, 'key_ciphertext' | 'key_nonce' | 'key_last4' | 'key_vault_version'>;

/** The key vault columns for this key, or null when there is no vault secret or encrypting fails. */
async function vaultFields(key: string, secret: string | undefined): Promise<VaultFields | null> {
  if (!secret) return null;
  try {
    const { ciphertextB64, nonceB64 } = await vaultEncrypt(secret, key);
    return { key_ciphertext: ciphertextB64, key_nonce: nonceB64, key_last4: key.slice(-4), key_vault_version: STRIPE_KEY_VAULT_VERSION };
  } catch {
    return null;
  }
}
/** retry: the event can't be applied yet, so the webhook answers with an error and Stripe delivers it again. */
export type WebhookOutcome = { handled: boolean; note: string; retry?: boolean };

/**
 * How long after a checkout made its license the key may still be emailed by a repeated delivery. It ends the retries, and
 * stops an old event sent again by hand from emailing a key out of the blue. Resend remembers a sent email as long.
 */
export const KEY_EMAIL_WINDOW_MS = DAY_MS;

/** Emails the buyer their key, once. It never undoes or holds up the license, which exists by now. */
async function emailKey(license: LicenseRecord, key: () => Promise<string>, note: string, ctx: WebhookContext): Promise<WebhookOutcome> {
  const { plan, stripe_checkout_session_id: sessionId } = license;
  if (!ctx.emailKey || !license.email || !sessionId || license.key_emailed_at || license.status !== 'active'
    || (plan !== 'monthly' && plan !== 'yearly') || ctx.now - license.created_at > KEY_EMAIL_WINDOW_MS) return { handled: true, note };
  const result = await ctx.emailKey({ to: license.email, key: await key(), plan, sessionId });
  if (!result.sent) {
    console.error('License key email not sent:', result.reason);
    return { handled: !result.retry, note: `${note}, key not emailed (${result.reason})`, ...(result.retry ? { retry: true } : {}) };
  }
  try {
    await ctx.store.markKeyEmailed(license.id, ctx.now);
  } catch {
    // The column isn't there yet (0006-key-emailed.sql), or the write failed: the email is sent all the same.
  }
  return { handled: true, note: `${note}, key emailed` };
}

async function handleCheckout(session: StripeObject, ctx: WebhookContext): Promise<WebhookOutcome> {
  const sessionId = str(session.id);
  if (!sessionId) return { handled: false, note: 'no session id' };
  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
    return { handled: false, note: 'not paid yet' };
  }
  const plan = str((session.metadata as StripeObject | undefined)?.plan);
  if (plan !== 'monthly' && plan !== 'yearly') return { handled: false, note: 'no plan in metadata' };
  // Made by an earlier delivery, which may not have been able to email the key.
  const existing = await ctx.store.findByStripe('stripe_checkout_session_id', sessionId);
  if (existing) return emailKey(existing, () => checkoutLicenseKey(ctx.keySecret, sessionId), 'already created', ctx);

  const key = await checkoutLicenseKey(ctx.keySecret, sessionId);
  const subscription = idOf(session.subscription);
  // The buyer's purchase email: the one entered at checkout, else the one the session was created with.
  const details = session.customer_details as StripeObject | null | undefined;
  const email = str(details?.email) ?? str(session.customer_email);
  const record: LicenseRecord = {
    id: randomId(),
    key_hash: await sha256Hex(key),
    plan: plan as LicensePlan,
    status: 'active',
    expires_at: ctx.now + PROVISIONAL_PERIOD_MS[plan],
    max_devices: DEFAULT_MAX_DEVICES,
    note: null,
    stripe_customer_id: idOf(session.customer),
    stripe_subscription_id: subscription,
    stripe_checkout_session_id: sessionId,
    created_at: ctx.now,
    updated_at: ctx.now,
    email,
    // The app install that clicked Buy (its device ID, set on the payment link), or null when the link had none.
    client_reference_id: str(session.client_reference_id),
  };
  const created = () => emailKey(record, async () => key, `created ${plan} license`, ctx);
  const vault = await vaultFields(key, ctx.vaultSecretV2);
  let stored = false;
  if (vault) {
    try {
      await ctx.store.insert({ ...record, ...vault });
      stored = true;
    } catch {
      // A vault problem (such as a database without the vault columns) never fails the purchase: store it hash-only.
      // Any other failure happens again below and is reported as before.
    }
  }
  if (stored) return created();
  try {
    await ctx.store.insert(record);
  } catch (error) {
    // Stripe can deliver the same checkout twice at once (or as both completed and async_payment_succeeded): the
    // other delivery made the license between the check above and this insert. Anything else is a real failure.
    // Its key is emailed from here too: this delivery is recorded as handled, so it must not hide an email that failed.
    const made = await ctx.store.findByStripe('stripe_checkout_session_id', sessionId);
    if (made) return emailKey(made, async () => key, 'already created', ctx);
    throw error;
  }
  return created();
}

async function handleSubscription(sub: StripeObject, deleted: boolean, ctx: WebhookContext, createdMs: number | null): Promise<WebhookOutcome> {
  const subId = str(sub.id);
  const license = subId ? await ctx.store.findByStripe('stripe_subscription_id', subId) : null;
  // A subscription event that arrives before its checkout (Stripe doesn't deliver in order): if it were acknowledged,
  // a deletion would be lost and the checkout would then give a full provisional period to a subscription that has
  // ended. So Stripe is asked to deliver it again, until the window has passed.
  if (!license) {
    const retry = !!subId && (createdMs === null || ctx.now - createdMs < SUBSCRIPTION_RETRY_WINDOW_MS);
    return { handled: false, note: 'no license for this subscription yet', ...(retry ? { retry } : {}) };
  }
  if (license.status === 'revoked') return { handled: true, note: 'license is revoked' };
  // A cancelled Stripe subscription never comes back (buying again is a new checkout and a new license), and Stripe
  // doesn't deliver events in order: an older "updated" event arriving after the deletion must not revive it. Only a
  // deletion is applied, and only ever to shorten it.
  if (license.status === 'cancelled' && !deleted) return { handled: true, note: 'license is cancelled' };
  if (deleted || ENDED_SUBSCRIPTION.has(String(sub.status))) {
    const endedAt = typeof sub.ended_at === 'number' ? sub.ended_at * 1000 : ctx.now;
    await ctx.store.update(license.id, { status: 'cancelled', expires_at: Math.min(endedAt, license.expires_at ?? endedAt) }, ctx.now);
    return { handled: true, note: 'cancelled' };
  }
  const periodEnd = subscriptionPeriodEnd(sub);
  if (subscriptionPaused(sub)) {
    // The license runs to the end of the last period paid for, and no further, until the subscription resumes and
    // a paid period moves it on again. (While paused, Stripe's period end keeps moving, so only ever shorten.)
    const paidUntil = Math.min(license.expires_at ?? Infinity, periodEnd ?? Infinity);
    if (Number.isFinite(paidUntil) && paidUntil !== license.expires_at) {
      await ctx.store.update(license.id, { expires_at: paidUntil }, ctx.now);
    }
    return { handled: true, note: 'paused' };
  }
  if (!PAID_SUBSCRIPTION.has(String(sub.status))) return { handled: true, note: 'not paid: left as it is' };
  await ctx.store.update(license.id, { status: 'active', ...(periodEnd !== null ? { expires_at: periodEnd } : {}) }, ctx.now);
  return { handled: true, note: 'period updated' };
}

/** Applies one verified event to the database. A retried delivery of an event already handled changes nothing. */
export async function handleStripeEvent(event: StripeEvent, ctx: WebhookContext): Promise<WebhookOutcome> {
  if (await ctx.store.hasEvent(event.id)) return { handled: true, note: 'duplicate' };
  const object = event.data?.object ?? {};
  const createdMs = typeof event.created === 'number' ? event.created * 1000 : null;
  let outcome: WebhookOutcome;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      outcome = await handleCheckout(object, ctx);
      break;
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      outcome = await handleSubscription(object, false, ctx, createdMs);
      break;
    case 'customer.subscription.deleted':
      outcome = await handleSubscription(object, true, ctx, createdMs);
      break;
    default:
      return { handled: false, note: 'event type not used' };
  }
  // Only recorded once it has been applied, so a delivery that failed part-way is applied in full on Stripe's retry.
  // An event that changed nothing isn't recorded either: one to be retried must not then be skipped as a duplicate.
  if (outcome.handled) await ctx.store.recordEvent(event.id, event.type, ctx.now);
  return outcome;
}
