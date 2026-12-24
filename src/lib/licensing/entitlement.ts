// What a user may do, given their license. This is the single place enforcement is decided: any screen that limits
// something asks here, and gets full access whenever licensing is off (config.ts), whatever is stored on the device.
//
// The rules, the same on every plan:
// - a valid license, or one within its 30-day grace period, gives full access;
// - a district key whose district is paused is read-only, even during the free trial, until it is reactivated or removed;
// - without one, the 60-day free trial (no card) gives full access;
// - otherwise the app is read-only: no new sessions and no changes to students, goals or other data.
// Viewing, backing up, exporting, printing and deleting one's own data are always allowed: a lapsed license must
// never hold anyone's student records hostage.

import { licensingEnabled } from './config';
import type { LicenseState, LicenseStatus } from './status';
import type { TrialStatus } from './trial';

export type EntitlementLevel =
  /** Licensing is off: everything allowed, nothing shown. */
  | 'unrestricted'
  /** A valid license. */
  | 'licensed'
  /** Past expiry but within the grace period: everything allowed, with a reminder to renew. */
  | 'grace'
  /** No valid license, within the free trial: everything allowed, with a reminder of the days left. */
  | 'trial'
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
  /** The trial, when there is one (shown in reminders). */
  trial?: TrialStatus;
  /** True when the saved district license key is paused because its organization is suspended or closed. */
  districtSuspended?: boolean;
}

const ALWAYS = { canView: true, canExport: true, canDelete: true } as const;

export const UNRESTRICTED: Entitlement = { level: 'unrestricted', canEdit: true, showReminder: false, ...ALWAYS };

/**
 * The entitlement for a license status and the trial. `enabled` defaults to the app's switch; tests pass true to
 * exercise the other states. With licensing off the status and trial are ignored.
 */
export function entitlementFor(
  status: LicenseStatus | null,
  enabled: boolean = licensingEnabled(),
  trial: TrialStatus | null = null,
  districtSuspended = false,
): Entitlement {
  if (!enabled) return UNRESTRICTED;
  const licenseState = status?.state ?? 'none';
  const withTrial = trial ? { trial } : {};
  if (licenseState !== 'active' && licenseState !== 'grace' && !districtSuspended && trial?.state === 'active') {
    return { level: 'trial', licenseState, canEdit: true, showReminder: true, ...withTrial, ...ALWAYS };
  }
  switch (licenseState) {
    case 'active':
      return { level: 'licensed', licenseState, canEdit: true, showReminder: false, ...ALWAYS };
    case 'grace':
      return { level: 'grace', licenseState, canEdit: true, showReminder: true, ...ALWAYS };
    case 'none':
    case 'invalid':
    case 'expired':
      return {
        level: 'limited',
        licenseState,
        canEdit: false,
        showReminder: true,
        ...withTrial,
        ...(districtSuspended ? { districtSuspended: true } : {}),
        ...ALWAYS,
      };
  }
}
