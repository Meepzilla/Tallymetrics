// Hashing and random values for the license server, from Web Crypto (available in Workers and in Node for tests).

import { licenseKeyFromBytes } from '../../src/lib/licensing/key-format';

const encoder = new TextEncoder();

const toHex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

export async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  return toHex((await hmacSha256(secret, message)).buffer as ArrayBuffer);
}

/** Compares two strings in time that doesn't depend on where they differ (both are hashed first, so length doesn't leak). */
export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

export function randomLicenseKey(): string {
  return licenseKeyFromBytes(crypto.getRandomValues(new Uint8Array(10)));
}

/**
 * The key for a Stripe checkout, worked out from the checkout's ID with a secret, so the buyer's key can be shown
 * after payment without the server ever storing it.
 */
export async function checkoutLicenseKey(secret: string, checkoutSessionId: string): Promise<string> {
  return licenseKeyFromBytes(await hmacSha256(secret, `checkout:${checkoutSessionId}`));
}

export function randomId(): string {
  return crypto.randomUUID();
}
