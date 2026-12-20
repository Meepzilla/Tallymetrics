// The key vault copy of a Stripe checkout's license key (version 2, KEY_VAULT_SECRET_V2), in the admin app's format.
import { describe, expect, it } from 'vitest';
import { vaultDecrypt, vaultEncrypt } from '../licensing/crypto';
import { D1LicenseStore, type D1Database, type D1PreparedStatement, type LicenseRecord } from '../licensing/store';
import { handleStripeEvent } from '../licensing/stripe';
import { MemoryLicenseStore } from './memory-store';
import { testServer } from './test-server';

// Test-only values. The secret is bytes 0..31 and the nonce bytes 1..12, both base64. The ciphertext was made
// separately with Node's crypto.createCipheriv('aes-256-gcm') (ciphertext then the 16-byte tag, base64), so this
// checks the format against a second implementation, not just against itself.
const TEST_SECRET = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=';
const TEST_NONCE = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
const TEST_KEY = 'TM-ABCD-EFGH-JKMN-PQRS';
const TEST_CIPHERTEXT = 'Uad3lK7XtKsJ5CQPPVmhZQxusa/FPst3P4U8mg00LfVtSrlcDOQ=';

const checkout = (id: string) => ({
  id: `evt_${id}`,
  type: 'checkout.session.completed',
  data: { object: { id: `cs_${id}`, payment_status: 'paid', metadata: { plan: 'yearly' }, customer: 'cus_1', subscription: `sub_${id}` } },
});

describe('key vault encryption', () => {
  it('round-trips with a fresh 12-byte random nonce each time', async () => {
    const a = await vaultEncrypt(TEST_SECRET, TEST_KEY);
    const b = await vaultEncrypt(TEST_SECRET, TEST_KEY);
    expect(atob(a.nonceB64)).toHaveLength(12);
    expect(a.nonceB64).not.toBe(b.nonceB64);
    expect(a.ciphertextB64).not.toBe(b.ciphertextB64);
    expect(await vaultDecrypt(TEST_SECRET, a.ciphertextB64, a.nonceB64)).toBe(TEST_KEY);
    expect(await vaultDecrypt(TEST_SECRET, b.ciphertextB64, b.nonceB64)).toBe(TEST_KEY);
  });

  it('matches the fixed test vector made with a separate AES-GCM implementation', async () => {
    const fixed = await vaultEncrypt(TEST_SECRET, TEST_KEY, TEST_NONCE);
    expect(fixed).toEqual({ ciphertextB64: TEST_CIPHERTEXT, nonceB64: 'AQIDBAUGBwgJCgsM' });
    expect(await vaultDecrypt(TEST_SECRET, TEST_CIPHERTEXT, 'AQIDBAUGBwgJCgsM')).toBe(TEST_KEY);
  });

  it('refuses a secret that is not 32 bytes, and a wrong secret', async () => {
    await expect(vaultEncrypt(btoa('too short'), TEST_KEY)).rejects.toThrow();
    const other = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
    await expect(vaultDecrypt(other, TEST_CIPHERTEXT, 'AQIDBAUGBwgJCgsM')).rejects.toThrow();
  });
});

describe('Stripe checkout with the key vault', () => {
  it('stores the encrypted key, its last 4 and version 2 when KEY_VAULT_SECRET_V2 is set', async () => {
    const s = await testServer({ KEY_VAULT_SECRET_V2: TEST_SECRET });
    expect((await s.stripe(checkout('v'))).json.note).toBe('created yearly license');
    const [license] = [...s.store.licenses.values()];
    const { json } = await s.call('checkout-key', { sessionId: 'cs_v' });
    const key = json.key as string;
    expect(license.key_vault_version).toBe(2);
    expect(license.key_last4).toBe(key.slice(-4));
    expect(atob(license.key_nonce!)).toHaveLength(12);
    expect(await vaultDecrypt(TEST_SECRET, license.key_ciphertext!, license.key_nonce!)).toBe(key);
  });

  it('stores nulls (hash only) when the secret is not set', async () => {
    const s = await testServer();
    await s.stripe(checkout('h'));
    const [license] = [...s.store.licenses.values()];
    expect(license.key_hash).toMatch(/^[0-9a-f]{64}$/);
    for (const field of ['key_ciphertext', 'key_nonce', 'key_last4', 'key_vault_version'] as const) {
      expect(license[field] ?? null).toBeNull();
    }
  });

  it('never fails the purchase over a bad vault secret: the license is stored hash-only', async () => {
    const s = await testServer({ KEY_VAULT_SECRET_V2: 'not base64 at all!' });
    expect((await s.stripe(checkout('b'))).status).toBe(200);
    const [license] = [...s.store.licenses.values()];
    expect(license.key_ciphertext ?? null).toBeNull();
    const { json } = await s.call('checkout-key', { sessionId: 'cs_b' });
    expect((await s.call('activate', { key: json.key, deviceId: 'device-aaaa-1111' })).status).toBe(200);
  });

  it('stores hash-only when the insert with the vault copy fails (a database without the vault columns)', async () => {
    const store = new MemoryLicenseStore();
    const insert = store.insert.bind(store);
    store.insert = async (record: LicenseRecord) => {
      if (record.key_ciphertext) throw new Error('table licenses has no column named key_ciphertext');
      return insert(record);
    };
    const outcome = await handleStripeEvent(checkout('m'), { store, keySecret: 'key-secret-for-tests', vaultSecretV2: TEST_SECRET, now: 1 });
    expect(outcome.note).toBe('created yearly license');
    expect(store.licenses.size).toBe(1);
  });
});

describe('D1 insert', () => {
  const fakeDb = () => {
    const calls: { sql: string; values: unknown[] }[] = [];
    const db: D1Database = {
      prepare(sql: string) {
        const call = { sql, values: [] as unknown[] };
        calls.push(call);
        const statement: D1PreparedStatement = {
          bind: (...values: unknown[]) => { call.values = values; return statement; },
          first: async () => null,
          all: async () => ({ results: [] }),
          run: async () => ({}),
        };
        return statement;
      },
    };
    return { db, calls };
  };
  const base: LicenseRecord = {
    id: 'id1', key_hash: 'h', plan: 'yearly', status: 'active', expires_at: 5, max_devices: 5, note: null,
    stripe_customer_id: 'cus', stripe_subscription_id: 'sub', stripe_checkout_session_id: 'cs', created_at: 1, updated_at: 1,
  };
  const columns = (sql: string) => sql.match(/\(([^)]*)\)/)![1].split(',').map(c => c.trim());

  it('names the four vault columns, bound in order, when there is a vault copy', async () => {
    const { db, calls } = fakeDb();
    await new D1LicenseStore(db).insert({ ...base, key_ciphertext: 'ct', key_nonce: 'nn', key_last4: 'PQRS', key_vault_version: 2 });
    const cols = columns(calls[0].sql);
    expect(cols.slice(-4)).toEqual(['key_ciphertext', 'key_nonce', 'key_last4', 'key_vault_version']);
    expect(calls[0].values).toHaveLength(cols.length);
    expect(calls[0].sql.match(/\?/g)).toHaveLength(cols.length);
    expect(calls[0].values.slice(-4)).toEqual(['ct', 'nn', 'PQRS', 2]);
  });

  it('names no vault columns when there is none', async () => {
    const { db, calls } = fakeDb();
    await new D1LicenseStore(db).insert(base);
    const cols = columns(calls[0].sql);
    expect(cols).toHaveLength(14);
    expect(cols.some(c => c.startsWith('key_') && c !== 'key_hash')).toBe(false);
    expect(calls[0].values).toHaveLength(14);
    expect(calls[0].sql.match(/\?/g)).toHaveLength(14);
  });

  it('binds the email (or null) in both inserts', async () => {
    for (const vault of [{}, { key_ciphertext: 'ct', key_nonce: 'nn', key_last4: 'PQRS', key_vault_version: 2 }]) {
      for (const email of ['buyer@example.com', undefined]) {
        const { db, calls } = fakeDb();
        await new D1LicenseStore(db).insert({ ...base, ...vault, ...(email ? { email } : {}) });
        const cols = columns(calls[0].sql);
        expect(calls[0].values[cols.indexOf('email')]).toBe(email ?? null);
      }
    }
  });

  it('binds the client_reference_id (or null) in both inserts', async () => {
    for (const vault of [{}, { key_ciphertext: 'ct', key_nonce: 'nn', key_last4: 'PQRS', key_vault_version: 2 }]) {
      for (const ref of ['device-123', undefined]) {
        const { db, calls } = fakeDb();
        await new D1LicenseStore(db).insert({ ...base, ...vault, ...(ref ? { client_reference_id: ref } : {}) });
        const cols = columns(calls[0].sql);
        expect(cols).toContain('client_reference_id');
        expect(calls[0].values[cols.indexOf('client_reference_id')]).toBe(ref ?? null);
      }
    }
  });
});
