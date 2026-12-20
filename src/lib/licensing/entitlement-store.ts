// The entitlement the app is enforcing right now, held in one place so every save can check it synchronously.
//
// While licensing is off (config.ts) canEditNow() is always true and nothing here is read: whatever this holds, the
// shipped app behaves exactly as before. With licensing on, LicenseEntitlementSync keeps it current
// (refreshEntitlement), and the save paths refuse changes when it says read-only. Deleting, exporting, backing up and
// restoring are never checked here: they are always allowed.

import { useSyncExternalStore } from 'react';
import { licensingEnabled } from './config';
import { UNRESTRICTED, type Entitlement } from './entitlement';
import { currentEntitlement, refreshLicense, type LicenseClientOptions } from './client';

/** Shown when a change is refused because the app is read-only. */
export const READ_ONLY_MESSAGE =
  'Tallymetrics is read-only because the free trial or license has ended. You can still view, export, back up and delete your data. To make changes, enter a license key in Settings → License.';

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

/**
 * Re-reads the license and trial, asking the license server about the stored key every time (no token-age gate), so a
 * revoked or deleted key reaches the device at its next check. A call made while a check is running gets that check's
 * result instead of starting another. Does nothing while licensing is off.
 */
export function refreshEntitlement(options: LicenseClientOptions & { enabled?: boolean } = {}): Promise<Entitlement> {
  const enabled = options.enabled ?? licensingEnabled();
  if (!enabled) return Promise.resolve(UNRESTRICTED);
  if (inFlight) return inFlight;
  const run = (async () => {
    await refreshLicense(options);
    const next = await currentEntitlement(options);
    setEntitlement(next);
    return next;
  })();
  inFlight = run;
  const clear = () => { if (inFlight === run) inFlight = null; };
  run.then(clear, clear);
  return run;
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
  listeners.clear();
}

/** React: the current entitlement, re-rendering when it changes. */
export function useEntitlement(): Entitlement {
  return useSyncExternalStore(subscribeEntitlement, getEntitlement, getEntitlement);
}
