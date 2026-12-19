// Whether licensing is turned on in this build. It is off unless both are true:
// - the build sets NEXT_PUBLIC_LICENSING=on (Next.js writes the value into the app when it builds, so this is a
//   build switch, not something a user can change); and
// - LICENSE_PUBLIC_KEY below holds the license server's public key, made by scripts/license-keygen.mjs.
//
// Off, the License card is hidden, the app makes no license requests, and nothing is locked. There is no
// "developer mode" switch in the app: anything in the app's code can be read by anyone, so a built-in bypass would be
// a free license for everyone. Developers and testers use a developer code instead, issued by the license server.

/**
 * The license server's ECDSA P-256 public key (a JWK with kty, crv, x and y). Null until a key pair is made; while it
 * is null, licensing stays off even when NEXT_PUBLIC_LICENSING is on.
 */
export const LICENSE_PUBLIC_KEY: JsonWebKey | null = null;

/** Where the app sends license requests: the license server runs on the app's own address (worker/licensing/). */
export const LICENSE_API_BASE = '/api/license';

export function licensingEnabled(): boolean {
  return process.env.NEXT_PUBLIC_LICENSING === 'on' && LICENSE_PUBLIC_KEY !== null;
}
