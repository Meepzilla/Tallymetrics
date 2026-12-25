// The app's side of licensing: the license kept on this device, and the requests that activate, refresh and remove
// it. Used by the License card, the purchase page, Delete All Data and the entitlement checks (entitlement-store.ts).
//
// While licensing is off (config.ts) every function here does nothing: no request is made and nothing is read or
// stored. Tests turn it on for a call by passing `enabled: true`.
//
// A license check carries only the license key, this device's random ID, the app version and the kind of device and browser
// (device-kind.ts). The trial count (reportTrialStart) carries only the day the trial started. The trial's own record
// (syncTrialDevice), which the user can turn off, carries the random ID, that day and the kind of device. No student data,
// and nothing typed about students, is ever sent; license-client.test.ts, license-trial-count.test.ts and
// license-trial-device.test.ts check the request bodies.

import { readLocal, removeLocal, restoreLocal, writeLocal } from '../safe-storage';
import { CROSS_TAB_PREFIX, storageKey } from '../storage-names';
import { generateUUID } from '../helpers';
import { LICENSE_API_BASE, LICENSE_PUBLIC_KEY, licensingEnabled } from './config';
import { UNRESTRICTED, entitlementFor, type Entitlement } from './entitlement';
import { isTrialDay, trialStatus, type TrialStatus } from './trial';
import { earliestRecordAt } from './trial-data';
import { deviceKind } from './device-kind';
import { localDayKey } from '../helpers';
import { normalizeLicenseKey } from './key-format';
import { licenseStatus, shouldRefresh, type LicenseStatus } from './status';
import { decodeLicenseToken, importPublicKey, verifyLicenseToken, type LicenseTokenPayload } from './token';

// Plain localStorage, outside passcode encryption: a license key is not student data, and the app must be able to
// read it before the passcode is entered. None of these are in backups, so a restored backup never carries a
// license (or another device's ID) to a new device.
export const LICENSE_KEY_KEY = storageKey('license_key');
export const LICENSE_TOKEN_KEY = storageKey('license_token');
export const LICENSE_DEVICE_KEY = storageKey('license_device');
/** Set to '1' when a district key is paused (org_inactive), so the UI keeps explaining why while the token is absent. */
export const LICENSE_SUSPENDED_KEY = storageKey('license_suspended');
/** The day this device's free trial started (YYYY-MM-DD). */
export const TRIAL_START_KEY = storageKey('trial_started');
/** '1' once the license server has counted this device's trial, so it is never counted again; '0' while it is being asked. */
export const TRIAL_COUNTED_KEY = storageKey('trial_counted');
/** Whether this trial's device ID is shared with the license server (TrialSharing). Absent on a trial that began before 6.11.0. */
export const TRIAL_DEVICE_KEY = storageKey('trial_device');

/** Why a license request failed, worded for the License card. */
export type LicenseError =
  | 'bad_format'
  | 'unknown_key'
  | 'revoked'
  | 'expired'
  | 'device_limit'
  | 'org_inactive'
  | 'offline'
  | 'server_error'
  | 'bad_token'
  | 'storage'
  | 'disabled';

export const LICENSE_ERROR_MESSAGES: Record<LicenseError, string> = {
  bad_format: 'That doesn\'t look like a license key. Keys start with TM- and have four groups of four letters and numbers.',
  unknown_key: 'That license key wasn\'t found. Check it for typing mistakes against the copy you saved or were given.',
  revoked: 'That license key is no longer active. Contact support if you think this is a mistake.',
  expired: 'That license key has ended, so it can\'t be added to another device. Renew it, or contact support if you think this is a mistake.',
  device_limit: 'That license key is already in use on as many devices as it allows. Remove it from a device you no longer use, then try again.',
  org_inactive: 'Your district\'s Tallymetrics license isn\'t active right now. Ask your district\'s Tallymetrics contact.',
  offline: 'The license server couldn\'t be reached. Check the connection and try again.',
  server_error: 'The license server had a problem. Try again in a few minutes.',
  bad_token: 'The license server sent a reply this app couldn\'t check. Try again, or contact support.',
  storage: 'The license couldn\'t be saved on this device, which may be out of storage space. Free some space, then try again.',
  disabled: 'Licensing isn\'t turned on in this version of the app.',
};

export type LicenseResult = { ok: true; status: LicenseStatus } | { ok: false; error: LicenseError };

type Fetch = typeof fetch;

export interface LicenseClientOptions {
  fetchImpl?: Fetch;
  now?: () => number;
  /** The public key to check tokens with (tests pass their own); defaults to the one built into the app. */
  publicKey?: JsonWebKey | null;
  /** Whether licensing is on; defaults to the app's switch (config.ts). Tests pass true. */
  enabled?: boolean;
  /** When the earliest student on this device was created (trial-data.ts); tests pass their own. */
  earliestRecordAt?: () => number | null | undefined;
}

const isEnabled = (options: LicenseClientOptions) => options.enabled ?? licensingEnabled();

/** This device's random ID, made the first time it is asked for. */
export function getDeviceId(): string {
  const existing = readLocal(LICENSE_DEVICE_KEY);
  if (existing) return existing;
  const id = generateUUID();
  writeLocal(LICENSE_DEVICE_KEY, id);
  return id;
}

/**
 * The payment link with Stripe's client_reference_id set to this install's device ID, so the purchase can be tied
 * to the install that clicked Buy. Other query parameters on the link are kept. An empty or unparsable link is
 * returned as it was.
 */
export function withClientReference<T extends string | null>(paymentLink: T, deviceId: string): T {
  if (!paymentLink) return paymentLink;
  try {
    new URL(paymentLink);
  } catch {
    return paymentLink;
  }
  const stamped = `client_reference_id=${encodeURIComponent(deviceId)}`;
  if (/[?&]client_reference_id=/.test(paymentLink)) {
    return paymentLink.replace(/([?&])client_reference_id=[^&]*/, `$1${stamped}`) as T;
  }
  return `${paymentLink}${paymentLink.includes('?') ? '&' : '?'}${stamped}` as T;
}

export function storedLicenseKey(): string | null {
  return readLocal(LICENSE_KEY_KEY);
}

/** Whether the saved district license key is paused because its organization is suspended or closed. */
export function isLicenseSuspended(): boolean {
  return readLocal(LICENSE_SUSPENDED_KEY) === '1' && storedLicenseKey() !== null;
}

async function verify(token: string, jwk: JsonWebKey | null): Promise<LicenseTokenPayload | null> {
  if (!jwk) return null;
  try {
    return await verifyLicenseToken(token, await importPublicKey(jwk));
  } catch {
    return null;
  }
}

/** The license on this device as it stands now, checked offline against the public key. */
export async function currentLicenseStatus(options: LicenseClientOptions = {}): Promise<LicenseStatus> {
  if (!isEnabled(options)) return { state: 'none' };
  const now = (options.now ?? Date.now)();
  const token = readLocal(LICENSE_TOKEN_KEY);
  if (!token) return licenseStatus(null, { deviceId: '', now, verified: true });
  const payload = await verify(token, options.publicKey === undefined ? LICENSE_PUBLIC_KEY : options.publicKey);
  return licenseStatus(payload, { deviceId: getDeviceId(), now, verified: payload !== null });
}

async function post(path: string, body: unknown, fetchImpl: Fetch): Promise<{ status: number; json: Record<string, unknown> } | null> {
  try {
    const response = await fetchImpl(`${LICENSE_API_BASE}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'omit',
      cache: 'no-store',
    });
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: response.status, json };
  } catch {
    return null;
  }
}

/** Plans a district or school holds: a device on one keeps no trial record. */
const DISTRICT_PLANS: readonly string[] = ['district_member', 'site'];

const SERVER_ERRORS: readonly LicenseError[] = ['bad_format', 'unknown_key', 'revoked', 'expired', 'device_limit', 'org_inactive'];

/** Activates a key on this device (or refreshes it, if it is already active here) and keeps the token. */
export async function activateLicense(typedKey: string, options: LicenseClientOptions = {}): Promise<LicenseResult> {
  return requestToken(typedKey, options, () => true);
}

/** `stillWanted` is asked just before the reply is kept: a background check's reply is dropped once its key has been replaced or removed. */
async function requestToken(typedKey: string, options: LicenseClientOptions, stillWanted: () => boolean): Promise<LicenseResult> {
  if (!isEnabled(options)) return { ok: false, error: 'disabled' };
  const key = normalizeLicenseKey(typedKey);
  if (!key) return { ok: false, error: 'bad_format' };
  const fetchImpl = options.fetchImpl ?? fetch;
  const deviceId = getDeviceId();
  const reply = await post('activate', { key, deviceId, appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? '', ...deviceKind() }, fetchImpl);
  if (!reply) return { ok: false, error: 'offline' };
  if (reply.status !== 200) {
    const error = reply.json.error as LicenseError;
    return { ok: false, error: SERVER_ERRORS.includes(error) ? error : 'server_error' };
  }
  const token = typeof reply.json.token === 'string' ? reply.json.token : '';
  const jwk = options.publicKey === undefined ? LICENSE_PUBLIC_KEY : options.publicKey;
  const payload = await verify(token, jwk);
  if (!payload || payload.dev !== deviceId) return { ok: false, error: 'bad_token' };
  if (!stillWanted()) return { ok: true, status: await currentLicenseStatus(options) };
  // A key saved without its token (or a new token beside the old key) would leave the device half-licensed while the
  // card said it worked, so if either write fails (storage full or blocked) put back what was there and say so.
  const previousKey = readLocal(LICENSE_KEY_KEY);
  const previousToken = readLocal(LICENSE_TOKEN_KEY);
  if (!writeLocal(LICENSE_KEY_KEY, key) || !writeLocal(LICENSE_TOKEN_KEY, token)) {
    restoreLocal(LICENSE_KEY_KEY, previousKey);
    restoreLocal(LICENSE_TOKEN_KEY, previousToken);
    return { ok: false, error: 'storage' };
  }
  removeLocal(LICENSE_SUSPENDED_KEY);
  // A district's device: its trial record goes. The server drops it too; this also covers a message still on its way.
  if (DISTRICT_PLANS.includes(payload.plan) && isTrialShared()) writeTrialSharing('del');
  return { ok: true, status: await currentLicenseStatus(options) };
}

/**
 * Server refusals that mean the key itself is gone. Not 'unknown_key': a server with the wrong LICENSE_KEY_SECRET or
 * database would say that of every key, and one bad deploy would wipe the license from every device that was online.
 */
const KEY_GONE_ERRORS: readonly LicenseError[] = ['revoked'];

/**
 * Gets a fresh token for the stored key when the current one is due for it (see shouldRefresh), so a renewal,
 * cancellation or refund reaches the device. When the server explicitly refuses the key as revoked, the key and token
 * are removed from the device, so it drops to unlicensed (read-only once any trial is over) at once. When it says the
 * key's district is suspended (org_inactive), only the token is removed: the device is read-only (even during a trial),
 * but keeps the key and asks again at each check, so it recovers by itself once the district is reactivated. Offline, or
 * on any other error (unknown_key, server_error, device_limit, bad_token, bad_format), the key and token on the device
 * are kept as they are, so a deleted key works until its token and grace period run out.
 */
export async function refreshLicenseIfDue(options: LicenseClientOptions = {}): Promise<LicenseStatus> {
  return checkLicense(options, true);
}

/**
 * Asks the server about the stored key now, however fresh the token is: the app's event-driven check (launch, window
 * focus, returning to the tab, and every few minutes while open). Same outcomes as refreshLicenseIfDue: a revoked
 * key is removed from the device; offline or any other error leaves the key and token as they are.
 */
export async function refreshLicense(options: LicenseClientOptions = {}): Promise<LicenseStatus> {
  return checkLicense(options, false);
}

async function checkLicense(options: LicenseClientOptions, onlyIfDue: boolean): Promise<LicenseStatus> {
  if (!isEnabled(options)) return { state: 'none' };
  const key = storedLicenseKey();
  const token = readLocal(LICENSE_TOKEN_KEY);
  const now = (options.now ?? Date.now)();
  // A key whose token is missing or can't be read is always due: shouldRefresh can't tell the token's age, and without
  // asking again the device would stay unlicensed (or 'invalid') with a working key until the user re-entered it.
  const payload = token ? decodeLicenseToken(token) : null;
  if (key && (!onlyIfDue || !payload || shouldRefresh(payload, now))) {
    // The user may activate another key, or remove this one, while the reply is on its way: it is then about a key
    // this device no longer has, and must not overwrite or remove what is stored now.
    const stillStored = () => storedLicenseKey() === key;
    const result = await requestToken(key, options, stillStored);
    if (!stillStored()) return currentLicenseStatus(options);
    if (!result.ok && KEY_GONE_ERRORS.includes(result.error)) {
      removeLocal(LICENSE_KEY_KEY);
      removeLocal(LICENSE_TOKEN_KEY);
      removeLocal(LICENSE_SUSPENDED_KEY);
    } else if (!result.ok && result.error === 'org_inactive') {
      removeLocal(LICENSE_TOKEN_KEY);
      writeLocal(LICENSE_SUSPENDED_KEY, '1');
    }
  }
  return currentLicenseStatus(options);
}

/**
 * Removes the license from this device, and tells the server so the device no longer counts against the key. False when
 * the server couldn't be told (offline, or an error): the license is still removed here, but keeps its place there.
 */
export async function removeLicense(options: LicenseClientOptions = {}): Promise<boolean> {
  if (!isEnabled(options)) return true;
  const key = storedLicenseKey();
  const reply = key && await post('deactivate', { key, deviceId: getDeviceId() }, options.fetchImpl ?? fetch);
  removeLocal(LICENSE_KEY_KEY);
  removeLocal(LICENSE_TOKEN_KEY);
  removeLocal(LICENSE_SUSPENDED_KEY);
  return !key || (!!reply && reply.status === 200);
}

/**
 * This device's trial, starting it if it hasn't started. A stored value that isn't a day counts as a trial that has
 * ended, rather than starting a new one.
 *
 * With no start stored, a device that already has students starts its trial on the day the earliest of them was
 * created, not today: removing the stored day alone doesn't give a new trial. Until the data has loaded
 * (earliestRecordAt undefined) the trial counts from today but nothing is stored, so the start is fixed only once the
 * data can be checked.
 *
 * A stored start later than the earliest student is moved back to that student's day, so reinstalling the app and
 * restoring a backup continues the old trial instead of getting a new one. It never moves forward, and a start in the
 * future (a changed clock or an edited value) is left alone: it already counts as ended.
 */
export function currentTrial(options: LicenseClientOptions = {}): TrialStatus | null {
  if (!isEnabled(options)) return null;
  const today = localDayKey(new Date((options.now ?? Date.now)()));
  let started = readLocal(TRIAL_START_KEY);
  const earliest = (options.earliestRecordAt ?? earliestRecordAt)();
  const firstDay = typeof earliest === 'number' ? localDayKey(new Date(earliest)) : null;
  if (started === null) {
    if (earliest === undefined) return trialStatus(today, today);
    started = firstDay !== null && firstDay < today ? firstDay : today;
    writeLocal(TRIAL_START_KEY, started);
    // Only a trial that starts now shares its device ID: one already running began under a notice that said it wouldn't.
    if (started === today && trialSharing() === null) writeTrialSharing('due');
  }
  if (!isTrialDay(started)) return { state: 'ended', startedOn: today, endsOn: today, daysLeft: 0 };
  if (firstDay !== null && isTrialDay(firstDay) && firstDay < started && started <= today) {
    started = firstDay;
    writeLocal(TRIAL_START_KEY, started);
    // A restored backup continues an older trial, so it is no longer one that started here and now: not shared.
    if (isTrialShared()) writeTrialSharing('del');
  }
  return trialStatus(started, today);
}

/** How long to wait before trying again when the trial couldn't be counted (offline, or a server problem). */
export const TRIAL_COUNT_RETRY_MS = 60 * 60 * 1000;
let lastTrialCountAttempt: number | null = null;
const trialUncounted = () => storedLicenseKey() === null && readLocal(TRIAL_COUNTED_KEY) !== '1';

/**
 * Tells the license server, once per device, that a trial started, so trials can be counted. The request holds only the
 * day it started: no device ID, key or anything else that says who it is, and the server keeps only a total per day.
 *
 * Sent only for a running trial on a device with no license key, once the data has loaded (until then the start day can
 * still move back, see currentTrial). It never affects the trial or what the user may do. A reply that isn't the
 * server's own (the Android app has no license server at its address) doesn't mark the trial as counted.
 *
 * One tab at a time, where the browser can say so (Web Locks), so tabs opened together don't each count the device.
 */
export async function reportTrialStart(options: LicenseClientOptions = {}): Promise<void> {
  if (!isEnabled(options) || !trialUncounted()) return;
  if ((options.earliestRecordAt ?? earliestRecordAt)() === undefined) return;
  const trial = currentTrial(options);
  if (trial?.state !== 'active') return;
  const now = (options.now ?? Date.now)();
  if (lastTrialCountAttempt !== null && Math.abs(now - lastTrialCountAttempt) < TRIAL_COUNT_RETRY_MS) return;
  lastTrialCountAttempt = now;
  const send = async () => {
    // Asked again now that this tab holds the lock. The mark is written first: if it can't be saved, nothing is sent, or the
    // device would be counted again at every try.
    if (!trialUncounted() || !writeLocal(TRIAL_COUNTED_KEY, '0')) return;
    const reply = await post('trial-start', { startedOn: trial.startedOn }, options.fetchImpl ?? fetch);
    if (reply?.status === 200 && reply.json.ok === true) writeLocal(TRIAL_COUNTED_KEY, '1');
  };
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks?.request) return send();
  await locks.request(`${CROSS_TAB_PREFIX}-trial-count`, { ifAvailable: true }, async lock => { if (lock) await send(); });
}

/**
 * Where sharing this trial's device ID stands: 'due' (on, not yet sent), 'sent' (on), 'del' (off, but the server hasn't
 * confirmed it deleted the record), 'off'. Turning it off never needs a longer word, so it works when storage is full. null on a trial that began before the app shared it, which counts as off.
 */
export type TrialSharing = 'due' | 'sent' | 'del' | 'off';
export function trialSharing(): TrialSharing | null {
  const value = readLocal(TRIAL_DEVICE_KEY);
  return value === 'due' || value === 'sent' || value === 'del' || value === 'off' ? value : null;
}
const sharingListeners = new Set<() => void>();
function writeTrialSharing(value: TrialSharing): boolean {
  const saved = writeLocal(TRIAL_DEVICE_KEY, value);
  sharingListeners.forEach(listener => listener());
  return saved;
}
/** Calls back when trialSharing() may have changed, in this tab or another. */
export function subscribeTrialSharing(listener: () => void): () => void {
  sharingListeners.add(listener);
  window.addEventListener('storage', listener);
  return () => { sharingListeners.delete(listener); window.removeEventListener('storage', listener); };
}
/** Whether this device's trial has a start day yet: until its data has loaded, it isn't known whether the trial is a new one. */
export const trialStartKnown = () => readLocal(TRIAL_START_KEY) !== null;
export function isTrialShared(): boolean {
  const state = trialSharing();
  return state === 'due' || state === 'sent';
}

const accepted = (reply: Awaited<ReturnType<typeof post>>) => reply?.status === 200 && reply.json.ok === true;
let lastTrialDeviceAttempt: number | null = null;

/**
 * Sends this trial's device ID, start day and kind of device to the license server, so a trial can be matched to a purchase
 * made on the same device; or, once turned off, asks for that record to be deleted, again at each check until it is.
 * Sent only for a running trial on a device with no license key, once the data has loaded. Never affects the trial.
 * After sending it waits TRIAL_COUNT_RETRY_MS to try again, unless `force` (the user has just used the switch); a deletion
 * doesn't wait.
 */
export async function syncTrialDevice(options: LicenseClientOptions = {}, force = false): Promise<void> {
  if (!isEnabled(options)) return;
  const state = trialSharing();
  if (state !== 'due' && state !== 'del') return;
  let trial: TrialStatus | null = null;
  if (state === 'due') {
    if (storedLicenseKey() !== null || (options.earliestRecordAt ?? earliestRecordAt)() === undefined) return;
    trial = currentTrial(options);
    // Asked again: currentTrial may just have found that this is an older trial.
    if (trial?.state !== 'active' || trialSharing() !== 'due') return;
  }
  const now = (options.now ?? Date.now)();
  if (trial && !force && lastTrialDeviceAttempt !== null && Math.abs(now - lastTrialDeviceAttempt) < TRIAL_COUNT_RETRY_MS) return;
  if (trial) lastTrialDeviceAttempt = now;
  const fetchImpl = options.fetchImpl ?? fetch;
  const deviceId = getDeviceId();
  if (!trial) {
    if (accepted(await post('trial-forget', { deviceId }, fetchImpl)) && trialSharing() === 'del') writeTrialSharing('off');
    return;
  }
  // An ID that couldn't be saved is a different one each time: a record under it could never be deleted.
  if (readLocal(LICENSE_DEVICE_KEY) !== deviceId) return;
  const reply = await post('trial-device', { deviceId, startedOn: trial.startedOn, ...deviceKind() }, fetchImpl);
  if (trialSharing() === 'due') {
    if (accepted(reply)) writeTrialSharing('sent');
  } else if (!isTrialShared()) {
    // Turned off while this was on its way: the record may have been made after the deletion, so delete it again.
    writeTrialSharing('del');
    await syncTrialDevice(options, true);
  }
}

/** The user's switch. Off takes effect here at once; the server's copy is deleted now, or when the device is next online. */
export async function setTrialSharing(on: boolean, options: LicenseClientOptions = {}): Promise<TrialSharing | null> {
  if (!isEnabled(options)) return null;
  if (writeTrialSharing(on ? 'due' : 'del')) await syncTrialDevice(options, true);
  return trialSharing();
}

/** For Delete All Data: deletes the server's record of this trial, if there may be one. */
export async function forgetTrialDevice(options: LicenseClientOptions = {}): Promise<void> {
  const state = trialSharing();
  if (isEnabled(options) && state !== null && state !== 'off') await post('trial-forget', { deviceId: getDeviceId() }, options.fetchImpl ?? fetch);
}

/** What this user may do now. Full access, without reading or storing anything, while licensing is off. */
export async function currentEntitlement(options: LicenseClientOptions = {}): Promise<Entitlement> {
  if (!isEnabled(options)) return UNRESTRICTED;
  return entitlementFor(await currentLicenseStatus(options), true, currentTrial(options), isLicenseSuspended());
}

/** A Stripe Checkout Session ID as Stripe writes it into the success page's address, or null. */
export function parseCheckoutSessionId(value: string | null): string | null {
  return value && /^cs_[A-Za-z0-9_]{1,200}$/.test(value) ? value : null;
}

export type CheckoutKeyResult =
  /** emailing: the server also emails the key to the buyer. */
  | { ok: true; key: string; emailing: boolean }
  | { ok: false; error: 'pending' | 'expired' | 'revoked' | 'offline' | 'server_error' | 'disabled' };

/**
 * Asks the license server once for the key bought in this checkout. 'pending' means the payment isn't recorded yet;
 * 'expired' means the checkout is more than a day old, so the key is only given through support; 'revoked' means the
 * license was ended (refunded, or for misuse), so the key isn't given out again.
 */
export async function fetchCheckoutKey(sessionId: string, options: LicenseClientOptions = {}): Promise<CheckoutKeyResult> {
  if (!isEnabled(options)) return { ok: false, error: 'disabled' };
  const reply = await post('checkout-key', { sessionId }, options.fetchImpl ?? fetch);
  if (!reply) return { ok: false, error: 'offline' };
  if (reply.status === 404 && reply.json.error === 'pending') return { ok: false, error: 'pending' };
  if (reply.status === 410 && reply.json.error === 'expired') return { ok: false, error: 'expired' };
  if (reply.status === 410 && reply.json.error === 'revoked') return { ok: false, error: 'revoked' };
  const key = typeof reply.json.key === 'string' ? normalizeLicenseKey(reply.json.key) : null;
  return reply.status === 200 && key ? { ok: true, key, emailing: reply.json.emailing === true } : { ok: false, error: 'server_error' };
}

/**
 * Asks for the checkout's key until it is ready: Stripe tells the license server about the payment a few seconds
 * after the buyer comes back, so the first answers can be 'pending'. Stops at the first other answer.
 */
export async function waitForCheckoutKey(
  sessionId: string,
  options: LicenseClientOptions & { attempts?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<CheckoutKeyResult> {
  const attempts = options.attempts ?? 10;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  let result: CheckoutKeyResult = { ok: false, error: 'pending' };
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await sleep(options.delayMs ?? 2000);
    result = await fetchCheckoutKey(sessionId, options);
    if (result.ok || result.error !== 'pending') return result;
  }
  return result;
}
