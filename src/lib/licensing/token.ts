// License tokens: a short signed statement, issued by the license server (worker/licensing/) and checked by the app
// with the public key built into it, so a device can tell whether its license is valid without going online.
//
// Format: base64url(JSON payload) + "." + base64url(ECDSA P-256 / SHA-256 signature over the first part).
// ECDSA P-256 is used rather than Ed25519 because every browser the app supports (iPad Safari included) and
// Cloudflare Workers have it in Web Crypto.
//
// This file has no imports: the Worker bundles it too, outside the Next.js app and its "@/" paths.

// monthly and yearly: a solo clinician's subscription. district_member: one clinician's own key in a district's seat
// pool, issued only by the admin app or the district portal (tallymetrics-admin). site: one key shared by a district's
// clinicians, the older model, no longer offered. lifetime and developer: never sold; issued by hand (the owner's own
// account, testers).
export const LICENSE_PLANS = ['monthly', 'yearly', 'lifetime', 'site', 'developer', 'district_member'] as const;
export type LicensePlan = (typeof LICENSE_PLANS)[number];

export const TOKEN_VERSION = 1;

export interface LicenseTokenPayload {
  /** Format version. */
  v: typeof TOKEN_VERSION;
  /** The license's ID on the server (never the key itself). */
  lid: string;
  plan: LicensePlan;
  /** The device the token was issued to (the app's random device ID). */
  dev: string;
  /** Issued at, in ms since 1970. */
  iat: number;
  /**
   * Valid until, in ms since 1970. For a subscription, the end of the paid period; for any other plan, a date the
   * device must go online again by (the server also caps it at the license's own expiry, for a developer code).
   */
  exp: number;
}

const SIGN_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' } as const;
const KEY_ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' } as const;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** The payload, if it has every field with the right type; otherwise null. */
export function parsePayload(value: unknown): LicenseTokenPayload | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  if (p.v !== TOKEN_VERSION) return null;
  if (typeof p.lid !== 'string' || p.lid === '') return null;
  if (typeof p.plan !== 'string' || !(LICENSE_PLANS as readonly string[]).includes(p.plan)) return null;
  if (typeof p.dev !== 'string' || p.dev === '') return null;
  if (!isFiniteNumber(p.iat) || !isFiniteNumber(p.exp)) return null;
  return { v: TOKEN_VERSION, lid: p.lid, plan: p.plan as LicensePlan, dev: p.dev, iat: p.iat, exp: p.exp };
}

/** Reads a token's payload without checking its signature (for display only; use verifyLicenseToken to trust it). */
export function decodeLicenseToken(token: string): LicenseTokenPayload | null {
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  const bytes = base64UrlToBytes(body);
  if (!bytes) return null;
  try {
    return parsePayload(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

export async function importPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, KEY_ALGORITHM, false, ['verify']);
}

export async function importPrivateKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, KEY_ALGORITHM, false, ['sign']);
}

/** Signs a payload into a token (the license server's side). */
export async function signLicenseToken(payload: LicenseTokenPayload, privateKey: CryptoKey): Promise<string> {
  const body = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = new Uint8Array(await crypto.subtle.sign(SIGN_ALGORITHM, privateKey, new TextEncoder().encode(body)));
  return `${body}.${bytesToBase64Url(signature)}`;
}

/** The payload if the token is well formed and signed by the key; otherwise null. Never throws. */
export async function verifyLicenseToken(token: string, publicKey: CryptoKey): Promise<LicenseTokenPayload | null> {
  const payload = decodeLicenseToken(token);
  if (!payload) return null;
  const [body, signature] = token.split('.');
  const signatureBytes = base64UrlToBytes(signature);
  if (!signatureBytes) return null;
  try {
    const ok = await crypto.subtle.verify(SIGN_ALGORITHM, publicKey, signatureBytes, new TextEncoder().encode(body));
    return ok ? payload : null;
  } catch {
    return null;
  }
}
