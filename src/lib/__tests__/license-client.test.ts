import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './helpers';
import { testServer } from '../../../worker/__tests__/test-server';

// The app's license client against a real license server (in memory), with an in-memory localStorage.

let storage: ReturnType<typeof memoryStorage>;
let client: typeof import('../licensing/client');

beforeEach(async () => {
  storage = memoryStorage();
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
  client = await import('../licensing/client');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('license client with licensing off (the shipped app)', () => {
  it('makes no requests, stores nothing and gives full access, even with a license stored on the device', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk };
    expect(await client.activateLicense(json.key as string, options)).toEqual({ ok: false, error: 'disabled' });
    storage.setItem(client.LICENSE_KEY_KEY, json.key as string);
    storage.setItem(client.LICENSE_TOKEN_KEY, 'not-a-token');
    expect(await client.refreshLicenseIfDue(options)).toEqual({ state: 'none' });
    await client.removeLicense(options);
    expect(s.requests).toEqual([]);
    expect(storage.getItem(client.LICENSE_DEVICE_KEY)).toBeNull();
    expect(await client.currentEntitlement(options)).toMatchObject({ level: 'unrestricted', canEdit: true });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBeNull();
  });
});

describe('license client', () => {
  it('activates a key, keeps the token and reports the license active', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    const result = await client.activateLicense(json.key as string, options);
    expect(result).toMatchObject({ ok: true, status: { state: 'active', plan: 'developer' } });
    expect(client.storedLicenseKey()).toBe(json.key);
    expect(await client.currentLicenseStatus(options)).toMatchObject({ state: 'active' });
  });

  it('sends only the key, the device ID and the app version', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    await client.activateLicense(json.key as string, { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: true });
    await client.removeLicense({ fetchImpl: s.fetchImpl, enabled: true });
    expect(s.requests.map(r => Object.keys(r.body as object).sort())).toEqual([
      ['appVersion', 'deviceId', 'key'],
      ['deviceId', 'key'],
    ]);
  });

  it('refuses a token not signed by the built-in key', async () => {
    const s = await testServer();
    const other = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    const result = await client.activateLicense(json.key as string, { fetchImpl: s.fetchImpl, publicKey: other.publicJwk, enabled: true });
    expect(result).toEqual({ ok: false, error: 'bad_token' });
    expect(client.storedLicenseKey()).toBeNull();
  });

  it('reports a token copied from another device as invalid', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    await client.activateLicense(json.key as string, options);
    storage.setItem(client.LICENSE_DEVICE_KEY, 'some-other-device');
    expect((await client.currentLicenseStatus(options)).state).toBe('invalid');
  });

  it('turns server answers and a failed connection into the card\'s errors', async () => {
    const s = await testServer();
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: true };
    expect(await client.activateLicense('oops', options)).toEqual({ ok: false, error: 'bad_format' });
    expect(await client.activateLicense('TM-0000-0000-0000-0000', options)).toEqual({ ok: false, error: 'unknown_key' });
    const offline = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    expect(await client.activateLicense('TM-0000-0000-0000-0000', { ...options, fetchImpl: offline })).toEqual({ ok: false, error: 'offline' });
  });

  it('refreshes a week-old token, and keeps it when the server can\'t be reached', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'lifetime' });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    await client.activateLicense(json.key as string, options);
    const first = storage.getItem(client.LICENSE_TOKEN_KEY);

    s.clock.now += 8 * 24 * 60 * 60 * 1000;
    const offline = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    await client.refreshLicenseIfDue({ ...options, fetchImpl: offline });
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(first);

    expect((await client.refreshLicenseIfDue(options)).state).toBe('active');
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).not.toBe(first);
  });

  it('drops a revoked key at the next refresh, with no grace period', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'yearly', expiresAt: s.clock.now + 365 * 24 * 60 * 60 * 1000 });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    storage.setItem(client.TRIAL_START_KEY, '2020-01-01'); // a trial long over
    await client.activateLicense(json.key as string, options);
    await s.call('admin/revoke', { key: json.key }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });

    // Not due yet: the token on the device still stands.
    expect((await client.refreshLicenseIfDue(options)).state).toBe('active');
    // Due (a week on): the server refuses it as revoked, and the device lets it go at once.
    s.clock.now += 8 * 24 * 60 * 60 * 1000;
    expect((await client.refreshLicenseIfDue(options)).state).toBe('none');
    expect(client.storedLicenseKey()).toBeNull();
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
    expect(await client.currentEntitlement(options)).toMatchObject({ level: 'limited', canEdit: false, canExport: true });
  });

  it('keeps the token when the server doesn\'t recognize the key, so a server fault can\'t lock devices', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'lifetime' });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    await client.activateLicense(json.key as string, options);
    const token = storage.getItem(client.LICENSE_TOKEN_KEY);
    s.store.licenses.clear();
    s.clock.now += 8 * 24 * 60 * 60 * 1000;
    expect((await client.refreshLicenseIfDue(options)).state).toBe('active');
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
  });

  it('carries a cancellation to the device at the next refresh, then the grace period runs', async () => {
    const s = await testServer();
    const end = s.clock.now + 300 * 24 * 60 * 60 * 1000;
    const { json } = await s.issue({ plan: 'yearly', expiresAt: end });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    await client.activateLicense(json.key as string, options);
    const [license] = [...s.store.licenses.values()];
    // Cancelled today, as when a refund is given and the subscription is cancelled at once.
    s.clock.now += 8 * 24 * 60 * 60 * 1000;
    await s.store.update(license.id, { status: 'cancelled', expires_at: s.clock.now - 1 }, s.clock.now);
    expect((await client.refreshLicenseIfDue(options)).state).toBe('grace');
  });

  it('gives full access with a valid license, and read-only access once it has run out', async () => {
    const s = await testServer();
    const end = s.clock.now + 24 * 60 * 60 * 1000;
    const { json } = await s.issue({ plan: 'developer', expiresAt: end });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    storage.setItem(client.TRIAL_START_KEY, '2020-01-01'); // a trial long over
    expect(await client.currentEntitlement(options)).toMatchObject({ level: 'limited', canEdit: false });
    await client.activateLicense(json.key as string, options);
    expect(await client.currentEntitlement(options)).toMatchObject({ level: 'licensed', canEdit: true });
    s.clock.now = end + 1;
    expect(await client.currentEntitlement(options)).toMatchObject({ level: 'grace', canEdit: true, showReminder: true });
    s.clock.now = end + 31 * 24 * 60 * 60 * 1000;
    expect(await client.currentEntitlement(options)).toMatchObject({ level: 'limited', canEdit: false, canExport: true });
  });

  it('tells a new device that an ended key has ended, and stores nothing', async () => {
    const s = await testServer();
    const end = s.clock.now + 24 * 60 * 60 * 1000;
    const { json } = await s.issue({ plan: 'developer', expiresAt: end });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    s.clock.now = end + 1;
    expect(await client.activateLicense(json.key as string, options)).toEqual({ ok: false, error: 'expired' });
    expect(client.storedLicenseKey()).toBeNull();
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
    expect(client.LICENSE_ERROR_MESSAGES.expired).toMatch(/ended/);
  });

  it('removes the license from the device and frees its slot on the server', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer', maxDevices: 1 });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: true };
    await client.activateLicense(json.key as string, options);
    await client.removeLicense(options);
    expect(client.storedLicenseKey()).toBeNull();
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
    expect(await s.store.activations([...s.store.licenses.keys()][0])).toEqual([]);
  });
});

describe('buying a license', () => {
  const paidCheckout = (id: string) => ({
    id: `evt_${id}`,
    type: 'checkout.session.completed',
    data: { object: { id, payment_status: 'paid', metadata: { plan: 'yearly' }, subscription: 'sub_x' } },
  });

  it('reads only a well-formed checkout ID', () => {
    expect(client.parseCheckoutSessionId('cs_test_a1B2c3')).toBe('cs_test_a1B2c3');
    for (const bad of [null, '', 'pi_123', 'cs_', 'cs_abc/../x', 'cs_abc&x=1']) expect(client.parseCheckoutSessionId(bad)).toBeNull();
  });

  it('asks for nothing while licensing is off', async () => {
    const s = await testServer();
    expect(await client.fetchCheckoutKey('cs_test_1', { fetchImpl: s.fetchImpl })).toEqual({ ok: false, error: 'disabled' });
    expect(s.requests).toEqual([]);
  });

  it('waits for the payment to be recorded, then gives the key, which activates', async () => {
    const s = await testServer();
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    let sleeps = 0;
    const sleep = async () => {
      sleeps++;
      // Stripe's webhook arrives while the page is waiting.
      if (sleeps === 2) await s.stripe(paidCheckout('cs_test_buy'));
    };
    const result = await client.waitForCheckoutKey('cs_test_buy', { ...options, sleep, attempts: 5 });
    expect(result.ok).toBe(true);
    expect(sleeps).toBe(2);
    if (!result.ok) return;
    expect(await client.activateLicense(result.key, options)).toMatchObject({ ok: true, status: { state: 'active', plan: 'yearly' } });
  });

  it('stops with expired once the checkout is more than a day old', async () => {
    const s = await testServer();
    await s.stripe(paidCheckout('cs_test_old'));
    s.clock.now += 2 * 24 * 60 * 60 * 1000;
    let sleeps = 0;
    const result = await client.waitForCheckoutKey('cs_test_old', { fetchImpl: s.fetchImpl, enabled: true, sleep: async () => { sleeps++; } });
    expect(result).toEqual({ ok: false, error: 'expired' });
    expect(sleeps).toBe(0);
  });

  it('gives up as pending when the payment never arrives', async () => {
    const s = await testServer();
    const result = await client.waitForCheckoutKey('cs_test_never', { fetchImpl: s.fetchImpl, enabled: true, attempts: 3, sleep: async () => {} });
    expect(result).toEqual({ ok: false, error: 'pending' });
    expect(s.requests).toHaveLength(3);
  });

  it('stops at once when the server can\'t be reached', async () => {
    const offline = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    let sleeps = 0;
    const result = await client.waitForCheckoutKey('cs_test_x', { fetchImpl: offline, enabled: true, sleep: async () => { sleeps++; } });
    expect(result).toEqual({ ok: false, error: 'offline' });
    expect(sleeps).toBe(0);
  });
});
