// The one switch for licensing in the app: LICENSING_ENABLED. On this staging branch it is true, with the staging
// public key below, so the staging build exercises licensing end to end. Master keeps it false: there the app
// behaves exactly as it did before licensing was built: full access for everyone, no License card, no license
// requests, nothing stored. THIS BRANCH IS NEVER MERGED.
//
// There is deliberately no other way to turn licensing on or off: no environment variable, URL parameter,
// localStorage value, special key or \"developer mode\". The app's code is public, so any such override would work for
// anyone. Turning licensing on is a code change to this constant (and a public key below), reviewed like any other;
// license-entitlement.test.ts fails if it is flipped without updating that test, so it can't happen by accident.
// Developers and testers get access the same way as everyone else: with a license key (a \"developer\" code issued by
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
  x: 'lJDIYsXQk_iXHQmEP1mIkh36jdF9QtLzlXu5zLgLnaw',
  y: 'xUbFkuiiUDfXteOElQelQvSa5qLDSvX53qo1gQdR4S4',
};

/** Where the app sends license requests: the license server runs on the app's own address (worker/licensing/). */
export const LICENSE_API_BASE = '/api/license';

export function licensingEnabled(): boolean {
  return LICENSING_ENABLED && LICENSE_PUBLIC_KEY !== null;
}
