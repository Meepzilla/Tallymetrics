// The license server: routes under /api/license/ on the app's own Worker. Same address as the app, so the app's
// Content Security Policy (connect-src 'self') needs no change.
//
// It answers only when licensing is turned on for the Worker (LICENSING_ENABLED = "true", with the database and
// signing key set up: see docs/licensing.md). Otherwise every route answers 404 and nothing is read or stored.
//
//   POST /api/license/activate       { key, deviceId, appVersion, deviceType, browser } → { token }
//   POST /api/license/deactivate     { key, deviceId }               → { ok }
//   POST /api/license/trial-start    { startedOn }                   → { ok }    (adds one to that day's count of free trials)
//   POST /api/license/trial-device   { deviceId, startedOn, deviceType, browser } → { ok }  (records a trial that shares its device ID)
//   POST /api/license/trial-forget   { deviceId }                    → { ok }    (deletes that record)
//   POST /api/license/checkout-key   { sessionId }                   → { key, emailing }  (within 24 hours of a Stripe checkout; not once revoked)
//   POST /api/license/stripe-webhook (Stripe's signed event)         → { received }
//   POST /api/license/admin/issue    { plan, maxDevices?, expiresAt?, note? }, Authorization: Bearer ADMIN_TOKEN → { id, key }
//   POST /api/license/admin/revoke   { key } or { subscriptionId } or { checkoutSessionId },
//                                                                              Authorization: Bearer ADMIN_TOKEN → { ok }
//   POST /api/license/admin/checkout-key { sessionId },             Authorization: Bearer ADMIN_TOKEN → { key }
//                                                                   (a buyer's lost key, at any time)
//
// License requests carry only a license key, the app's random device ID, its version and the kind of device and browser
// (two words from fixed lists). The trial count carries only the day it started, and only a total per day is kept. A trial
// whose user hasn't turned sharing off also records its device ID, start day and kind of device. Nothing about students.

import { normalizeLicenseKey } from '../../src/lib/licensing/key-format';
import { BROWSERS, DEVICE_TYPES, type Browser, type DeviceType } from '../../src/lib/licensing/device-kind';
import { TRIAL_DAYS, isTrialDay } from '../../src/lib/licensing/trial';
import { LICENSE_PLANS, TOKEN_VERSION, importPrivateKey, signLicenseToken, type LicensePlan } from '../../src/lib/licensing/token';
import { checkoutLicenseKey, randomId, randomLicenseKey, sha256Hex, timingSafeEqual } from './crypto';
import { keyEmailEnabled, sendKeyEmail, type KeyEmail, type KeyEmailEnv } from './key-email';
import { D1LicenseStore, type D1Database, type LicenseRecord, type LicenseStore, type OrganizationRecord } from './store';
import { DEFAULT_MAX_DEVICES, handleStripeEvent, verifyStripeSignature, type StripeEvent } from './stripe';

/** Cloudflare's rate limit binding. */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface LicenseEnv extends KeyEmailEnv {
  /** "true" turns the license server on. */
  LICENSING_ENABLED?: string;
  /** The D1 database (binding in wrangler.jsonc). */
  LICENSE_DB?: D1Database;
  /** Per-address request limit (binding in wrangler.jsonc). Without it, requests aren't limited. */
  LICENSE_LIMITER?: RateLimiter;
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

/** The kind of device and browser in a request, keeping only the words the app sends. null when it says neither (an older app). */
function kindOf(body: Record<string, unknown>): { deviceType: DeviceType | null; browser: Browser | null } | null {
  const deviceType = DEVICE_TYPES.find(t => t === body.deviceType) ?? null;
  const browser = BROWSERS.find(b => b === body.browser) ?? null;
  return deviceType || browser ? { deviceType, browser } : null;
}

/** The database doesn't have a table or column yet: the app is published on merge, which can be before a migration is applied. */
const notMigrated = (error: unknown) => /no such (table|column)/i.test(String((error as Error)?.message ?? error));

/** Runs a write that must never stop a license from working. */
async function bestEffort(write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (error) {
    if (!notMigrated(error)) console.error('License server: optional write failed', error);
  }
}

const isDeviceId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(value);

/** When a token for this license, issued now, stops being valid. */
export function tokenExpiry(license: LicenseRecord, now: number): number {
  if (SUBSCRIPTION_PLANS.includes(license.plan)) return license.expires_at ?? now;
  return Math.min(license.expires_at ?? Infinity, now + OFFLINE_TOKEN_LIFETIME_MS);
}

export interface LicenseServer {
  store: LicenseStore;
  env: LicenseEnv;
  now: () => number;
}

/**
 * A district_member license as its organization allows it now: null while the organization isn't active (suspended or
 * closed), and never running past the organization's term end. Checked on every activation and refresh, so suspending a
 * district or shortening its term in the admin app reaches its devices without changing each license row. A member
 * license whose organization can't be found is refused. Any other license is returned as it is.
 */
async function withinOrganization(license: LicenseRecord, store: LicenseStore): Promise<{ license: LicenseRecord; org: OrganizationRecord | null } | null> {
  if (license.plan !== 'district_member') return { license, org: null };
  const org = license.org_id ? await store.findOrganization(license.org_id) : null;
  if (org?.status !== 'active') return null;
  if (org.term_end === null) return { license, org };
  return { license: { ...license, expires_at: Math.min(license.expires_at ?? Infinity, org.term_end) }, org };
}

async function activate(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const key = typeof body.key === 'string' ? normalizeLicenseKey(body.key) : null;
  if (!key) return fail('bad_format', 400);
  if (!isDeviceId(body.deviceId)) return fail('bad_request', 400);
  const appVersion = typeof body.appVersion === 'string' ? body.appVersion.slice(0, 32) : '';
  const found = await server.store.findByKeyHash(await sha256Hex(key));
  if (!found) return fail('unknown_key', 404);
  if (found.status === 'revoked') return fail('revoked', 403);
  // A plan the app doesn't know (a database row from before the plan list was settled, or one a later release adds) would
  // be signed into a token the app discards, leaving the buyer with a key that activates but never works.
  if (!(LICENSE_PLANS as readonly string[]).includes(found.plan)) return fail('bad_plan', 403);
  const within = await withinOrganization(found, server.store);
  if (!within) return fail('org_inactive', 403);
  const { license, org } = within;

  const now = server.now();
  // A license that has ended (run out, or cancelled and past its end) takes no new devices: a token for it would have
  // already expired, and the app would still give it the grace period. A device already counted gets its refreshed
  // token, which is how a cancellation shortens the token it holds.
  const ended = license.expires_at !== null && license.expires_at <= now;
  // The device limit is checked in the same write that adds the device, so parallel requests can't pass it together.
  const added = await server.store.claimActivation(license.id, body.deviceId, appVersion, now, ended ? 0 : license.max_devices);
  if (!added) return ended ? fail('expired', 403) : fail('device_limit', 409);
  const { deviceId } = body;
  const kind = kindOf(body);
  // A district can have the kind of device not kept (organizations.record_device_type, set in the admin app). Until that
  // column exists its choice isn't known, so nothing is kept for it. A site key has no organization to hold a choice.
  const keepKind = license.plan !== 'site' && (license.plan !== 'district_member' || org?.record_device_type === 1);
  if (kind) await bestEffort(() => server.store.recordDeviceKind(license.id, deviceId, keepKind ? kind.deviceType : null, keepKind ? kind.browser : null));
  // A trial on what turns out to be a district's device isn't kept.
  if (license.plan === 'district_member' || license.plan === 'site') await bestEffort(() => server.store.forgetTrialDevice(deviceId));
  const privateKey = await importPrivateKey(JSON.parse(server.env.LICENSE_SIGNING_KEY!));
  const token = await signLicenseToken(
    { v: TOKEN_VERSION, lid: license.id, plan: license.plan, dev: body.deviceId, iat: now, exp: tokenExpiry(license, now) },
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

/**
 * Counts a free trial on the day it started. The day is the device's own, which can be a day either side of UTC. A day
 * a running trial can't have started on is refused, so the table can't be filled with made-up days. Nothing about
 * the sender is stored.
 */
async function trialStart(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const day = runningTrialDay(body.startedOn, server.now());
  if (!day) return fail('bad_request', 400);
  await server.store.countTrialStart(day);
  return json({ ok: true });
}

/** A day a trial still running now can have started on, or null. */
function runningTrialDay(value: unknown, now: number): string | null {
  if (typeof value !== 'string' || !isTrialDay(value)) return null;
  const daysAgo = Math.floor(now / DAY_MS) - Date.parse(`${value}T00:00:00Z`) / DAY_MS;
  return daysAgo < -1 || daysAgo > TRIAL_DAYS ? null : value;
}

/** How long a trial's record is kept after the trial started. */
const TRIAL_RECORD_DAYS = 730;

/** The app's device IDs are UUIDs. Trial records take nothing else, so no other text can be stored as one. */
const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);

/** Records a free trial that shares its device ID, so it can be matched to a purchase made on the same device. */
async function trialDevice(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  const day = runningTrialDay(body.startedOn, server.now());
  if (!day || !isUuid(body.deviceId)) return fail('bad_request', 400);
  const kind = kindOf(body);
  try {
    await server.store.recordTrialDevice(body.deviceId, day, kind?.deviceType ?? null, kind?.browser ?? null);
  } catch (error) {
    if (notMigrated(error)) return fail('not_ready', 503); // the app tries again later
    throw error;
  }
  // The Privacy Notice promises 24 months at most. The portal's daily job deletes old records too, for days with no new trial.
  await bestEffort(() => server.store.purgeTrialDevices(new Date(server.now() - TRIAL_RECORD_DAYS * DAY_MS).toISOString().slice(0, 10)));
  return json({ ok: true });
}

/** Deletes a trial's record. The same answer whether or not there was one. */
async function trialForget(body: Record<string, unknown>, server: LicenseServer): Promise<Response> {
  if (!isUuid(body.deviceId)) return fail('bad_request', 400);
  try {
    await server.store.forgetTrialDevice(body.deviceId);
  } catch (error) {
    if (!notMigrated(error)) throw error; // without the table there is nothing to delete
  }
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
  const key = await checkoutLicenseKey(secret, sessionId);
  // emailing: the key also goes to the buyer's email address, so the page can say so.
  return json(admin ? { key } : { key, emailing: keyEmailEnabled(server.env) && !!license.email });
}

async function stripeWebhook(request: Request, rawBody: string, server: LicenseServer): Promise<Response> {
  const secret = server.env.STRIPE_WEBHOOK_SECRET;
  const keySecret = server.env.LICENSE_KEY_SECRET;
  if (!secret || !keySecret) return fail('not_enabled', 404);
  const now = server.now();
  if (!(await verifyStripeSignature(rawBody, request.headers.get('Stripe-Signature'), secret, now))) return fail('bad_signature', 400);
  const event = parseJson(rawBody) as StripeEvent | null;
  if (!event || typeof event.id !== 'string' || typeof event.type !== 'string') return fail('bad_request', 400);
  const outcome = await handleStripeEvent(event, { store: server.store, keySecret, vaultSecretV2: server.env.KEY_VAULT_SECRET_V2, now,
    ...(keyEmailEnabled(server.env) ? { emailKey: (email: KeyEmail) => sendKeyEmail(server.env, email) } : {}) });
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
  // A district member's key belongs to an organization's seat pool, so only the admin app and portal issue one.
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
    case 'trial-start': return trialStart(body, server);
    case 'trial-device': return trialDevice(body, server);
    case 'trial-forget': return trialForget(body, server);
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

/**
 * Whether this address has sent too many license requests. Stripe's webhook is never limited (it is signed, and a refused
 * delivery would only be sent again). If the limiter is missing or fails, requests go through: keys can't be guessed, so
 * the limit only protects the database and signing from load, and must never lock out a paying user.
 *
 * Cloudflare sets cf-connecting-ip on every request at its edge, so 'unknown' (one shared count) is only reached in
 * environments without it, such as local development.
 */
async function overLimit(request: Request, env: LicenseEnv): Promise<boolean> {
  if (!env.LICENSE_LIMITER || new URL(request.url).pathname === '/api/license/stripe-webhook') return false;
  try {
    return !(await env.LICENSE_LIMITER.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success;
  } catch (error) {
    console.error('License rate limiter failed', error);
    return false;
  }
}

/** The Worker's entry point for /api/license/: 404 for everything while licensing is off. */
export async function handleLicenseRequest(request: Request, env: LicenseEnv): Promise<Response> {
  if (!licenseServerEnabled(env)) return fail('not_found', 404);
  if (await overLimit(request, env)) {
    const response = fail('rate_limited', 429);
    response.headers.set('Retry-After', '60');
    return response;
  }
  try {
    return await handleLicenseRoute(request, { store: new D1LicenseStore(env.LICENSE_DB!), env, now: Date.now });
  } catch (error) {
    console.error('License server error', error);
    return fail('server_error', 500);
  }
}
