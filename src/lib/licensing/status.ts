// What a device's license token means right now. Pure, so it can be tested and shared by any screen that asks.
//
// Nothing in the app is locked by this yet: licensing is built but not turned on (see config.ts). When it is, a
// lapsed license must never stop anyone viewing, backing up or exporting their own data.

import type { LicensePlan, LicenseTokenPayload } from './token';

/** How long a license keeps working past its token's expiry, so a missed renewal or a week offline isn't a lockout. */
export const GRACE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;
/**
 * The token age after which refreshLicenseIfDue asks the server again (an hour). The app's launch, focus, visibility
 * and 5-minute checks (LicenseBanner → refreshEntitlement → refreshLicense) ask every time and do not use this gate.
 */
export const REFRESH_AFTER_MS = 60 * 60 * 1000;

export type LicenseState =
  /** No license on this device. */
  | 'none'
  /** The stored token isn't signed by the license server, or was issued to another device. */
  | 'invalid'
  | 'active'
  /** Past the token's expiry but within the grace period. */
  | 'grace'
  | 'expired';

export interface LicenseStatus {
  state: LicenseState;
  plan?: LicensePlan;
  /** The token's expiry (ms). */
  expiresAt?: number;
  /** When the grace period ends (ms). */
  graceEndsAt?: number;
}

/**
 * The status of a verified token payload: pass null when there is no token, and `verified: false` when there is one
 * that failed its signature check.
 */
export function licenseStatus(
  payload: LicenseTokenPayload | null,
  options: { deviceId: string; now: number; verified: boolean },
): LicenseStatus {
  if (!payload) return { state: options.verified ? 'none' : 'invalid' };
  if (!options.verified || payload.dev !== options.deviceId) return { state: 'invalid' };
  const graceEndsAt = payload.exp + GRACE_PERIOD_MS;
  const state: LicenseState = options.now <= payload.exp ? 'active' : options.now <= graceEndsAt ? 'grace' : 'expired';
  return { state, plan: payload.plan, expiresAt: payload.exp, graceEndsAt };
}

/** Whether the device should ask the server for a fresh token (when it is online). */
export function shouldRefresh(payload: LicenseTokenPayload | null, now: number): boolean {
  if (!payload) return false;
  return now - payload.iat >= REFRESH_AFTER_MS || now > payload.exp;
}

/** Whether the license counts as paid for: active or in its grace period. */
export const isLicensed = (status: LicenseStatus) => status.state === 'active' || status.state === 'grace';

export const PLAN_LABELS: Record<LicensePlan, string> = {
  monthly: 'Monthly',
  yearly: 'Yearly',
  lifetime: 'Lifetime',
  school: 'School site license',
  site: 'District site license',
  developer: 'Developer',
  district_member: 'District license',
};
