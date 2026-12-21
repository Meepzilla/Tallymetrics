import { describe, expect, it } from 'vitest';
import { MemoryLicenseStore } from './memory-store';
import type { LicenseRecord } from '../licensing/store';

const record = (id: string, extra: Partial<LicenseRecord> = {}): LicenseRecord => ({
  id, key_hash: `hash_${id}`, plan: 'yearly', status: 'active', expires_at: null, max_devices: 5, note: null,
  stripe_customer_id: null, stripe_subscription_id: null, stripe_checkout_session_id: null, created_at: 0, updated_at: 0,
  ...extra,
});

// The test store must refuse what the D1 schema's UNIQUE columns refuse, or tests can't catch a duplicate insert.
describe('MemoryLicenseStore', () => {
  it('refuses a second license with the same key hash, subscription or checkout, like the D1 schema', async () => {
    const store = new MemoryLicenseStore();
    await store.insert(record('a', { stripe_subscription_id: 'sub_1', stripe_checkout_session_id: 'cs_1' }));
    await expect(store.insert(record('b', { key_hash: 'hash_a' }))).rejects.toThrow(/UNIQUE/);
    await expect(store.insert(record('c', { stripe_subscription_id: 'sub_1' }))).rejects.toThrow(/UNIQUE/);
    await expect(store.insert(record('d', { stripe_checkout_session_id: 'cs_1' }))).rejects.toThrow(/UNIQUE/);
    expect(store.licenses.size).toBe(1);
  });

  it('allows any number of licenses without Stripe IDs (NULL is never a duplicate)', async () => {
    const store = new MemoryLicenseStore();
    await store.insert(record('a'));
    await store.insert(record('b'));
    expect(store.licenses.size).toBe(2);
  });
});
