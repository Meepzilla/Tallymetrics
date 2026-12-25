// The entitlement the app is enforcing right now, held in one place so every save can check it synchronously.
//
// While licensing is off (config.ts) canEditNow() is always true and nothing here is read: whatever this holds, the
// app gives full access. With licensing on, LicenseBanner keeps it current (refreshEntitlement), and the
// save paths refuse changes when it says read-only. Deleting, exporting, backing up and restoring are never checked
// here: they are always allowed.

import { useSyncExternalStore } from 'react';
import { licensingEnabled } from './config';
import { UNRESTRICTED, type Entitlement } from './entitlement';
import { currentEntitlement, refreshLicense, reportTrialStart, syncTrialDevice, type LicenseClientOptions } from './client';

/** Shown when a change is refused because the app is read-only. */
export const READ_ONLY_MESSAGE =
  'Tallymetrics is read-only because the 60-day free trial or license has ended. You can still view, export, back up and delete your data. To make changes, enter a license key in Settings → License.';

let current: Entitlement = UNRESTRICTED;
const listeners = new Set<() => void>();

export const getEntitlement = (): Entitlement => current;

export function subscribeEntitlement(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setEntitlement(next: Entitlement) {
  current = next;
  for (const listener of listeners) listener();
}

/** The check in progress, so checks fired together (launch, focus and visibility at once) share one request. */
let inFlight: Promise<Entitlement> | null = null;

/** The check queued behind the running one by an activation or removal (see `afterChange`). */
let followUp: Promise<Entitlement> | null = null;

/** When the last check finished, whatever its outcome; null before the first. */
let lastCheckedAt: number | null = null;

function startCheck(options: LicenseClientOptions): Promise<Entitlement> {
  const run = (async () => {
    await refreshLicense(options);
    const next = await currentEntitlement(options);
    setEntitlement(next);
    // Not waited for: counting the trial must never delay or change what the user may do.
    void reportTrialStart(options).catch(() => undefined);
    void syncTrialDevice(options).catch(() => undefined);
    return next;
  })();
  inFlight = run;
  const clear = () => {
    lastCheckedAt = (options.now ?? Date.now)();
    if (inFlight === run) inFlight = null;
  };
  run.then(clear, clear);
  return run;
}

/**
 * Re-reads the license and trial, asking the license server about the stored key every time (no token-age gate), so a
 * revoked key reaches the device at its next check. A call made while a check is running gets that check's
 * result instead of starting another. Does nothing while licensing is off.
 *
 * `afterChange`: the caller has just activated or removed a license. A check already running began before that and may
 * have read the old license (the banner would keep saying "trial" until the next check), so wait for it to finish and
 * run a fresh one. Callers that pass it at the same time share that one fresh check.
 *
 * `cooldownMs`: skip the check, keeping the current entitlement, when the last one finished less than this long ago.
 */
export function refreshEntitlement(
  options: LicenseClientOptions & { enabled?: boolean; afterChange?: boolean; cooldownMs?: number } = {},
): Promise<Entitlement> {
  const enabled = options.enabled ?? licensingEnabled();
  if (!enabled) return Promise.resolve(UNRESTRICTED);
  if (!options.afterChange) {
    if (inFlight) return inFlight;
    if (options.cooldownMs !== undefined && lastCheckedAt !== null) {
      const since = (options.now ?? Date.now)() - lastCheckedAt;
      // A clock set back gives a negative time: check rather than wait for it to catch up.
      if (since >= 0 && since < options.cooldownMs) return Promise.resolve(current);
    }
    return startCheck(options);
  }
  if (!inFlight) return startCheck(options);
  if (followUp) return followUp;
  const settle = () => undefined;
  const queued: Promise<Entitlement> = inFlight.then(settle, settle).then(() => {
    if (followUp === queued) followUp = null;
    return startCheck(options);
  });
  followUp = queued;
  return queued;
}

/** Whether changes may be saved now. Always true while licensing is off. */
export function canEditNow(enabled: boolean = licensingEnabled()): boolean {
  return !enabled || current.canEdit;
}

/** Throws READ_ONLY_MESSAGE when changes may not be saved now: for save paths that report errors by throwing. */
export function assertCanEdit(enabled: boolean = licensingEnabled()): void {
  if (!canEditNow(enabled)) throw new Error(READ_ONLY_MESSAGE);
}

/** For tests only: puts the store back to its starting state. */
export function resetEntitlementForTests() {
  current = UNRESTRICTED;
  inFlight = null;
  followUp = null;
  lastCheckedAt = null;
  listeners.clear();
}

/** React: the current entitlement, re-rendering when it changes. */
export function useEntitlement(): Entitlement {
  return useSyncExternalStore(subscribeEntitlement, getEntitlement, getEntitlement);
}
