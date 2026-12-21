import { describe, expect, it } from 'vitest';
import {
  TOKEN_VERSION, decodeLicenseToken, importPrivateKey, importPublicKey, signLicenseToken, verifyLicenseToken,
  type LicenseTokenPayload,
} from '../licensing/token';
import { licenseKeyFromBytes, maskLicenseKey, normalizeLicenseKey } from '../licensing/key-format';
import { GRACE_PERIOD_MS, REFRESH_AFTER_MS, isLicensed, licenseStatus, shouldRefresh } from '../licensing/status';

async function keyPair() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
    publicJwk: await crypto.subtle.exportKey('jwk', pair.publicKey),
  };
}

const NOW = Date.UTC(2027, 0, 15);
const payload: LicenseTokenPayload = { v: TOKEN_VERSION, lid: 'lic-1', plan: 'yearly', dev: 'device-1', iat: NOW, exp: NOW + 1000 };

describe('license tokens', () => {
  it('verify with the matching public key and give back the payload', async () => {
    const { privateJwk, publicJwk } = await keyPair();
    const token = await signLicenseToken(payload, await importPrivateKey(privateJwk));
    expect(await verifyLicenseToken(token, await importPublicKey(publicJwk))).toEqual(payload);
  });

  it('are refused when signed by another key', async () => {
    const a = await keyPair();
    const b = await keyPair();
    const token = await signLicenseToken(payload, await importPrivateKey(a.privateJwk));
    expect(await verifyLicenseToken(token, await importPublicKey(b.publicJwk))).toBeNull();
  });

  it('are refused when the payload is changed after signing', async () => {
    const { privateJwk, publicJwk } = await keyPair();
    const token = await signLicenseToken(payload, await importPrivateKey(privateJwk));
    const [, signature] = token.split('.');
    const forged = btoa(JSON.stringify({ ...payload, exp: NOW + 10 ** 12 })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeLicenseToken(`${forged}.${signature}`)?.exp).toBe(NOW + 10 ** 12);
    expect(await verifyLicenseToken(`${forged}.${signature}`, await importPublicKey(publicJwk))).toBeNull();
  });

  it('are refused, without throwing, when malformed', async () => {
    const { publicJwk } = await keyPair();
    const key = await importPublicKey(publicJwk);
    for (const bad of ['', 'abc', 'a.b.c', '!!!.???', `${btoa('{"v":1}')}.AAAA`]) {
      expect(await verifyLicenseToken(bad, key)).toBeNull();
    }
  });

  it('refuse a payload with an unknown plan', async () => {
    const { privateJwk, publicJwk } = await keyPair();
    const token = await signLicenseToken({ ...payload, plan: 'free' as never }, await importPrivateKey(privateJwk));
    expect(await verifyLicenseToken(token, await importPublicKey(publicJwk))).toBeNull();
  });
});

describe('license keys', () => {
  it('are put in standard form, forgiving case, spaces, dashes and look-alike letters', () => {
    expect(normalizeLicenseKey('tm-abcd-efgh-jkmn-pqrs')).toBe('TM-ABCD-EFGH-JKMN-PQRS');
    expect(normalizeLicenseKey('ABCD EFGH JKMN PQRS')).toBe('TM-ABCD-EFGH-JKMN-PQRS');
    expect(normalizeLicenseKey('TM-0OIL-0000-0000-0000')).toBe('TM-0011-0000-0000-0000');
  });

  it('are refused when the wrong length or with letters outside the alphabet', () => {
    expect(normalizeLicenseKey('TM-ABCD-EFGH-JKMN')).toBeNull();
    expect(normalizeLicenseKey('TM-ABCD-EFGH-JKMN-PQRU')).toBeNull();
    expect(normalizeLicenseKey('')).toBeNull();
  });

  it('keeps a body that starts with T and M (about 1 key in 1,000): made, and typed with or without the prefix', () => {
    const key = licenseKeyFromBytes(Uint8Array.of(0xd5, 0, 0, 0, 0, 0, 0, 0, 0, 0));
    expect(key).toBe('TM-TM00-0000-0000-0000');
    expect(normalizeLicenseKey(key)).toBe(key);
    expect(normalizeLicenseKey('TM00 0000 0000 0000')).toBe(key); // typed without the prefix
    expect(normalizeLicenseKey('tm-tm00-0000-0000-0000')).toBe(key);
  });

  it('are made from 10 random bytes as 16 characters', () => {
    const key = licenseKeyFromBytes(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
    expect(key).toMatch(/^TM-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(normalizeLicenseKey(key)).toBe(key);
    expect(licenseKeyFromBytes(new Uint8Array(10).fill(255))).toBe('TM-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    expect(licenseKeyFromBytes(new Uint8Array(10))).toBe('TM-0000-0000-0000-0000');
  });

  it('are masked down to their last group', () => {
    expect(maskLicenseKey('TM-ABCD-EFGH-JKMN-PQRS')).toBe('TM-••••-••••-••••-PQRS');
  });
});

describe('license status', () => {
  const opts = { deviceId: 'device-1', verified: true };

  it('is active up to the expiry, in grace for 30 days after, then expired', () => {
    expect(licenseStatus(payload, { ...opts, now: payload.exp }).state).toBe('active');
    expect(licenseStatus(payload, { ...opts, now: payload.exp + 1 }).state).toBe('grace');
    expect(licenseStatus(payload, { ...opts, now: payload.exp + GRACE_PERIOD_MS }).state).toBe('grace');
    expect(licenseStatus(payload, { ...opts, now: payload.exp + GRACE_PERIOD_MS + 1 }).state).toBe('expired');
  });

  it('counts active and grace as licensed', () => {
    expect(isLicensed({ state: 'active' })).toBe(true);
    expect(isLicensed({ state: 'grace' })).toBe(true);
    expect(isLicensed({ state: 'expired' })).toBe(false);
    expect(isLicensed({ state: 'invalid' })).toBe(false);
    expect(isLicensed({ state: 'none' })).toBe(false);
  });

  it('is invalid for a token issued to another device or that failed its check', () => {
    expect(licenseStatus(payload, { ...opts, deviceId: 'device-2', now: NOW }).state).toBe('invalid');
    expect(licenseStatus(null, { ...opts, verified: false, now: NOW }).state).toBe('invalid');
    expect(licenseStatus(null, { ...opts, now: NOW }).state).toBe('none');
  });

  it('asks for a refresh after an hour, or once expired', () => {
    expect(REFRESH_AFTER_MS).toBe(60 * 60 * 1000);
    const longLived = { ...payload, exp: NOW + 10 * REFRESH_AFTER_MS };
    expect(shouldRefresh(longLived, NOW + REFRESH_AFTER_MS - 1)).toBe(false);
    expect(shouldRefresh(longLived, NOW + REFRESH_AFTER_MS)).toBe(true);
    expect(shouldRefresh(payload, payload.exp + 1)).toBe(true);
    expect(shouldRefresh(null, NOW)).toBe(false);
  });
});

