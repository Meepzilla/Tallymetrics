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

const toBase64 = (bytes: Uint8Array) => {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
};
const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** The key vault's AES-GCM key: the secret is base64 of 32 raw bytes (the admin app's format). */
async function vaultKey(secretB64: string, usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const raw = fromBase64(secretB64);
  if (raw.length !== 32) throw new Error('Key vault secret must be 32 bytes');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [usage]);
}

/**
 * Encrypts a license key for the key vault, so the admin app can reveal it later: AES-GCM with a fresh 12-byte
 * random nonce, both returned as base64. `nonce` is only for tests, which need a fixed one.
 */
export async function vaultEncrypt(secretB64: string, plaintext: string, nonce?: Uint8Array): Promise<{ ciphertextB64: string; nonceB64: string }> {
  const iv = nonce ?? crypto.getRandomValues(new Uint8Array(12));
  if (iv.length !== 12) throw new Error('Key vault nonce must be 12 bytes');
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vaultKey(secretB64, 'encrypt'), encoder.encode(plaintext));
  return { ciphertextB64: toBase64(new Uint8Array(ciphertext)), nonceB64: toBase64(iv) };
}

/** Decrypts a key vault value (used by tests; the admin app does this for real). */
export async function vaultDecrypt(secretB64: string, ciphertextB64: string, nonceB64: string): Promise<string> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(nonceB64) }, await vaultKey(secretB64, 'decrypt'), fromBase64(ciphertextB64));
  return new TextDecoder().decode(plain);
}

export function randomId(): string {
  return crypto.randomUUID();
}
