// The license server: routes under /api/license/ on the app's own Worker. Same address as the app, so the app's
// Content Security Policy (connect-src 'self') needs no change.
//
// It answers only when licensing is turned on for the Worker (LICENSING_ENABLED = "true", with the database and
// signing key set up: see docs/licensing.md). Otherwise every route answers 404 and nothing is read or stored.
//
//   POST /api/license/activate       { key, deviceId, appVersion }   → { token }
//   POST /api/license/deactivate     { key, deviceId }               → { ok }
//   POST /api/license/checkout-key   { sessionId }                   → { key }   (within 24 hours of a Stripe checkout; not once revoked)
//   POST /api/license/stripe-webhook (Stripe's signed event)         → { received }
//   POST /api/license/admin/issue    { plan, maxDevices?, expiresAt?, note? }, Authorization: Bearer ADMIN_TOKEN → { id, key }
//   POST /api/license/admin/revoke   { key } or { subscriptionId } or { checkoutSessionId },
//                                                                              Authorization: Bearer ADMIN_TOKEN → { ok }
//   POST /api/license/admin/checkout-key { sessionId },             Authorization: Bearer ADMIN_TOKEN → { key }
//                                                                   (a buyer's lost key, at any time)
//
// Requests carry only a license key, the app's random device ID and its version. Nothing about students.

import { normalizeLicenseKey } from '../../src/lib/licensing/key-format';
import { LICENSE_PLANS, TOKEN_VERSION, importPrivateKey, signLicenseToken, type LicensePlan } from '../../src/lib/licensing/token';
import { checkoutLicenseKey, randomId, randomLicenseKey, sha256Hex, timingSafeEqual } from './crypto';
import { D1LicenseStore, type D1Database, type LicenseRecord, type LicenseStore } from './store';
import { DEFAULT_MAX_DEVICES, handleStripeEvent, verifyStripeSignature, type StripeEvent } from './stripe';

export interface LicenseEnv {
  /** "true" turns the license server on. */
  LICENSING_ENABLED?: string;
  /** The D1 database (binding in wrangler.jsonc). */
  LICENSE_DB?: D1Database;
  /** Secret: the ECDSA P-256 private key as JWK text, from scripts/license-keygen.mjs. */
  LICENSE_SIGNING_KEY?: string;
  /** Secret: works out each Stripe buyer's key from their checkout (any long random string; never change it). */
  LICENSE_KEY_SECRET?: string;
  /**
   * Secret, optional: the key vault's version 2 secret (base64 of 32 bytes, shared with the admin app). When set, each
   * Stripe checkout's license also stores an encrypted copy of its key that the admin app can reveal.
   */
  KEY_VAULT_SECRET_V2?: string;
  /** Secret: the Stripe webhook endpoint's signing secret (whsec_…). */
  STRIPE_WEBHOOK_SECRET?: string;
  /** Secret: the bearer token for the admin routes that issue and revoke keys. */
  ADMIN_TOKEN?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** A token for a license that isn't a subscription must be refreshed online within this long. */
export const OFFLINE_TOKEN_LIFETIME_MS = 180 * DAY_MS;
const MAX_BODY_BYTES = 64 * 1024;
/**
 * How long after a checkout its key can be fetched with the checkout ID alone. The ID is in the success page's
 * address, so it can linger in browser history, sync or a screenshot; after this, only admin/checkout-key gives it.
 */
export const CHECKOUT_KEY_WINDOW_MS = DAY_MS;
const SUBSCRIPTION_PLANS: readonly LicensePlan[] = ['monthly', 'yearly'];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      // The Worker's own answers don't get the static files' headers (public/_headers), so the same baseline is
      // sent here: HTTPS only, kept out of search engines and frames, and (being JSON, not a page) allowed to load
      // nothing and use no browser features.
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-Robots-Tag': 'noindex',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()',
    },
  });
}
const fail = (error: string, status: number) => json({ error }, status);

async function readBody(request: Request): Promise<string | null> {
  const text = await request.text();
  return new TextEncoder().encode(text).length > MAX_BODY_BYTES ? null : text;
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

const isDeviceId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(value);

/** When a token for this license, issued now, stops being valid. */
export function tokenExpiry(license: LicenseRecord, now: number, orgTermEnd: number | null = null): number {
  const end = effectiveExpiry(license.expires_at, orgTermEnd);
  if (SUBSCRIPTION_PLANS.includes(license.plan)) return end ?? now;
  return Math.min(end ?? Infinity, now + OFFLINE_TOKEN_LIFETIME_MS);
}

/** The earlier of the license's own end and its organization's term end (either may be null: no end). */
function effectiveExpiry(licenseEnd: number | null, orgTermEnd: number | null): number | null {
  if (licenseEnd === null) return orgTermEnd;
  return orgTermEnd === null ? licenseEnd : Math.min(licenseEnd, orgTermEnd);
}

export interface LicenseServer {
  store: LicenseStore;
  env: LicenseEnv;
  now: () => number;
}

async function activate(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const key = typeof body.key === 'string' ? normalizeLicenseKey(body.key) : null;
  if (!key) return fail('bad_format', 400);
  if (!isDeviceId(body.deviceId)) return fail('bad_request', 400);
  const appVersion = typeof body.appVersion === 'string' ? body.appVersion.slice(0, 32) : '';
  const license = await server.store.findByKeyHash(await sha256Hex(key));
  if (!license) return fail('unknown_key', 404);
  if (license.status === 'revoked') return fail('revoked', 403);
  // A plan the app doesn't know (a database row from before the plan list was settled, or one a later release adds) would
  // be signed into a token the app discards, leaving the buyer with a key that activates but never works.
  if (!(LICENSE_PLANS as readonly string[]).includes(license.plan)) return fail('bad_plan', 403);

  // A district member's license also depends on its organization. A missing, suspended or closed organization fails
  // the way a revoked license does, so the app removes the key and token at its next check-in. The license's own
  // revoked status was checked first and stays final: reactivating an organization never revives a revoked license.
  const now = server.now();
  let orgTermEnd: number | null = null;
  if (license.org_id) {
    const org = await server.store.findOrganization(license.org_id);
    if (!org || org.status !== 'active') return fail('revoked', 403);
    orgTermEnd = org.term_end;
    const end = effectiveExpiry(license.expires_at, orgTermEnd);
    if (end !== null && now > end) return fail('expired', 403);
  }


  // A license that has ended (run out, or cancelled and past its end) takes no new devices: a token for it would have
  // already expired, and the app would still give it the grace period. A device already counted gets its refreshed
  // token, which is how a cancellation shortens the token it holds.
  const ended = license.expires_at !== null && license.expires_at <= now;
  // The device limit is checked in the same write that adds the device, so parallel requests can't pass it together.
  const added = await server.store.claimActivation(license.id, body.deviceId, appVersion, now, ended ? 0 : license.max_devices);
  if (!added) return ended ? fail('expired', 403) : fail('device_limit', 409);
  const privateKey = await importPrivateKey(JSON.parse(server.env.LICENSE_SIGNING_KEY!));
  const token = await signLicenseToken(
    { v: TOKEN_VERSION, lid: license.id, plan: license.plan, dev: body.deviceId, iat: now, exp: tokenExpiry(license, now, orgTermEnd) },
    privateKey,
  );
  return json({ token });
}

async function deactivate(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const key = typeof body.key === 'string' ? normalizeLicenseKey(body.key) : null;
  if (!key || !isDeviceId(body.deviceId)) return fail('bad_request', 400);
  const license = await server.store.findByKeyHash(await sha256Hex(key));
  if (license) await server.store.removeActivation(license.id, body.deviceId);
  // The same answer whether or not the key exists, so this route can't be used to test keys.
  return json({ ok: true });
}

/** The key bought in a checkout. Without `admin`, only within CHECKOUT_KEY_WINDOW_MS of the license being created. */
async function checkoutKey(body: Record<string, unknown>, server: LicenseServer, admin = false): Promise<Response> {
  const secret = server.env.LICENSE_KEY_SECRET;
  if (!secret) return fail('not_enabled', 404);
  const sessionId = typeof body.sessionId === 'string' && /^cs_[A-Za-z0-9_]{1,200}$/.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId) return fail('bad_request', 400);
  const license = await server.store.findByStripe('stripe_checkout_session_id', sessionId);
  // Not there yet: Stripe's webhook can arrive a few seconds after the buyer returns, so the page asks again.
  if (!license) return fail(admin ? 'unknown_key' : 'pending', 404);
  if (!admin && server.now() - license.created_at > CHECKOUT_KEY_WINDOW_MS) return fail('expired', 410);
  // A revoked license (refunded, or ended for misuse) isn't handed out again from the checkout ID; support still can.
  if (!admin && license.status === 'revoked') return fail('revoked', 410);
  return json({ key: await checkoutLicenseKey(secret, sessionId) });
}

async function stripeWebhook(request: Request, rawBody: string, server: LicenseServer): Promise<Response> {
  const secret = server.env.STRIPE_WEBHOOK_SECRET;
  const keySecret = server.env.LICENSE_KEY_SECRET;
  if (!secret || !keySecret) return fail('not_enabled', 404);
  const now = server.now();
  if (!(await verifyStripeSignature(rawBody, request.headers.get('Stripe-Signature'), secret, now))) return fail('bad_signature', 400);
  const event = parseJson(rawBody) as StripeEvent | null;
  if (!event || typeof event.id !== 'string' || typeof event.type !== 'string') return fail('bad_request', 400);
  const outcome = await handleStripeEvent(event, { store: server.store, keySecret, vaultSecretV2: server.env.KEY_VAULT_SECRET_V2, now });
  // Stripe delivers again anything not answered with a 2xx: used for an event that arrived before it can be applied.
  if (outcome.retry) return json({ received: false, ...outcome }, 409);
  return json({ received: true, ...outcome });
}

async function isAdmin(request: Request, env: LicenseEnv): Promise<boolean> {
  const expected = env.ADMIN_TOKEN;
  const header = request.headers.get('Authorization') ?? '';
  // An admin token shorter than 32 characters is treated as not set, so a weak one can't be used by mistake.
  if (!expected || expected.length < 32 || !header.startsWith('Bearer ')) return false;
  return timingSafeEqual(header.slice(7), expected);
}

function parseExpiry(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return null;
  const ms = typeof value === 'number' ? value : typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : undefined;
}

async function adminIssue(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const plan = body.plan as LicensePlan;
  // district_member licenses belong to an organization and are issued from the admin app, never from this route.
  if (!LICENSE_PLANS.includes(plan) || plan === 'district_member') return fail('bad_plan', 400);
  const expiresAt = parseExpiry(body.expiresAt);
  if (expiresAt === undefined) return fail('bad_expiry', 400);
  if (SUBSCRIPTION_PLANS.includes(plan) && expiresAt === null) return fail('subscription_needs_expiry', 400);
  const maxDevices = body.maxDevices === undefined ? DEFAULT_MAX_DEVICES : Number(body.maxDevices);
  if (!Number.isInteger(maxDevices) || maxDevices < 1 || maxDevices > 10000) return fail('bad_max_devices', 400);
  const note = typeof body.note === 'string' ? body.note.slice(0, 200) : null;

  const key = randomLicenseKey();
  const now = server.now();
  const id = randomId();
  await server.store.insert({
    id, key_hash: await sha256Hex(key), plan, status: 'active', expires_at: expiresAt, max_devices: maxDevices, note,
    stripe_customer_id: null, stripe_subscription_id: null, stripe_checkout_session_id: null,
    created_at: now, updated_at: now,
  });
  // The only time the key is shown: only its hash is kept.
  return json({ id, key, plan, expiresAt, maxDevices });
}

/**
 * Revokes a license, found by its key, or (for a refund, where only Stripe's records are at hand) by its Stripe
 * subscription or checkout ID. A device using it loses it at its next refresh, with no grace period.
 */
async function adminRevoke(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const stripeId = (field: string, prefix: string) =>
    typeof body[field] === 'string' && new RegExp(`^${prefix}_[A-Za-z0-9_]{1,200}$`).test(body[field] as string) ? body[field] as string : null;
  const subscriptionId = stripeId('subscriptionId', 'sub');
  const checkoutSessionId = stripeId('checkoutSessionId', 'cs');
  let license: LicenseRecord | null;
  if (subscriptionId) license = await server.store.findByStripe('stripe_subscription_id', subscriptionId);
  else if (checkoutSessionId) license = await server.store.findByStripe('stripe_checkout_session_id', checkoutSessionId);
  else {
    const key = typeof body.key === 'string' ? normalizeLicenseKey(body.key) : null;
    if (!key) return fail('bad_format', 400);
    license = await server.store.findByKeyHash(await sha256Hex(key));
  }
  if (!license) return fail('unknown_key', 404);
  await server.store.update(license.id, { status: 'revoked' }, server.now());
  return json({ ok: true, id: license.id });
}

/** Whether the Worker has everything the license server needs. */
export function licenseServerEnabled(env: LicenseEnv): boolean {
  return env.LICENSING_ENABLED === 'true' && !!env.LICENSE_DB && !!env.LICENSE_SIGNING_KEY;
}

/** Handles a request under /api/license/, given a store (tests pass an in-memory one). */
export async function handleLicenseRoute(request: Request, server: LicenseServer): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/^\/api\/license\//, '');
  if (request.method !== 'POST') return fail('method_not_allowed', 405);
  const rawBody = await readBody(request);
  if (rawBody === null) return fail('too_large', 413);
  if (path === 'stripe-webhook') return stripeWebhook(request, rawBody, server);

  const body = parseJson(rawBody);
  if (!body) return fail('bad_request', 400);
  switch (path) {
    case 'activate': return activate(body, server);
    case 'deactivate': return deactivate(body, server);
    case 'checkout-key': return checkoutKey(body, server);
    case 'admin/issue':
    case 'admin/revoke':
    case 'admin/checkout-key':
      if (!(await isAdmin(request, server.env))) return fail('not_found', 404);
      if (path === 'admin/issue') return adminIssue(body, server);
      return path === 'admin/revoke' ? adminRevoke(body, server) : checkoutKey(body, server, true);
    default:
      return fail('not_found', 404);
  }
}

/** The Worker's entry point for /api/license/: 404 for everything while licensing is off. */
export async function handleLicenseRequest(request: Request, env: LicenseEnv): Promise<Response> {
  if (!licenseServerEnabled(env)) return fail('not_found', 404);
  try {
    return await handleLicenseRoute(request, { store: new D1LicenseStore(env.LICENSE_DB!), env, now: Date.now });
  } catch (error) {
    console.error('License server error', error);
    return fail('server_error', 500);
  }
}
