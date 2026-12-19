// What a user may do, given their license. This is the single place enforcement is decided: any screen that limits
// something asks here, and gets full access whenever licensing is off (config.ts), whatever is stored on the device.
//
// Whatever a license's state, viewing, backing up, exporting and deleting one's own data are always allowed: a lapsed
// license must never hold anyone's student records hostage.

import { licensingEnabled } from './config';
import type { LicenseState, LicenseStatus } from './status';

export type EntitlementLevel =
  /** Licensing is off: everything allowed, nothing shown. */
  | 'unrestricted'
  /** A valid license. */
  | 'licensed'
  /** Past expiry but within the grace period: everything allowed, with a reminder to renew. */
  | 'grace'
  /** No valid license: read-only. */
  | 'limited';

export interface Entitlement {
  level: EntitlementLevel;
  /** The license state behind it (absent when licensing is off). */
  licenseState?: LicenseState;
  /** Record sessions and add or change students, goals and other data. */
  canEdit: boolean;
  /** Always true. */
  canView: true;
  /** Always true: backups, restores, CSV export and printed reports. */
  canExport: true;
  /** Always true. */
  canDelete: true;
  /** Whether to show a renew or activate reminder. */
  showReminder: boolean;
}

const ALWAYS = { canView: true, canExport: true, canDelete: true } as const;

export const UNRESTRICTED: Entitlement = { level: 'unrestricted', canEdit: true, showReminder: false, ...ALWAYS };

/**
 * The entitlement for a license status. `enabled` defaults to the app's switch; tests pass true to exercise the
 * licensed, grace and limited states. With licensing off the status is ignored.
 */
export function entitlementFor(status: LicenseStatus | null, enabled: boolean = licensingEnabled()): Entitlement {
  if (!enabled) return UNRESTRICTED;
  const licenseState = status?.state ?? 'none';
  switch (licenseState) {
    case 'active':
      return { level: 'licensed', licenseState, canEdit: true, showReminder: false, ...ALWAYS };
    case 'grace':
      return { level: 'grace', licenseState, canEdit: true, showReminder: true, ...ALWAYS };
    case 'none':
    case 'invalid':
    case 'expired':
      return { level: 'limited', licenseState, canEdit: false, showReminder: true, ...ALWAYS };
  }
}
