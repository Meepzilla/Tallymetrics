// The one switch for licensing in the app: LICENSING_ENABLED. It is on: the production license server is live, so the
// app runs the 60-day free trial, the License card, and license checks described in docs/licensing.md.
//
// There is deliberately no other way to turn licensing on or off: no environment variable, URL parameter,
// localStorage value, special key or "developer mode". Anyone can read the scripts the browser downloads, so any such
// override would work for anyone. Turning licensing on is a code change to this constant (and a public key below),
// reviewed like any other; license-entitlement.test.ts fails if it is flipped without updating that test, so it can't
// happen by accident.
// Developers and testers get access the same way as everyone else: with a license key (a "developer" code issued by
// the license server, which is an ordinary license that can expire and be revoked).
//
// Tests exercise licensing with it on by passing `enabled: true` to the functions that take it.

export const LICENSING_ENABLED: boolean = true;

/**
 * The license server's ECDSA P-256 public key (a JWK with kty, crv, x and y), from scripts/license-keygen.mjs. While it
 * is null no token can be verified, so licensing stays off even if LICENSING_ENABLED is set to true.
 */
export const LICENSE_PUBLIC_KEY: JsonWebKey | null = {
  kty: 'EC',
  crv: 'P-256',
  x: 'Ub12Wv-S9bPuGt3xQVdE2vLokyc9bOAbS6fwTMji7G8',
  y: 'm-9yYaZ7PB65G1TKURKtzfpF1aXd-nH_hsizuRLn3lg',
};

/** Where the app sends license requests: the license server runs on the app's own address (worker/licensing/). */
export const LICENSE_API_BASE = '/api/license';

export function licensingEnabled(): boolean {
  return LICENSING_ENABLED && LICENSE_PUBLIC_KEY !== null;
}
