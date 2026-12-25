import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './helpers';
import { localDayKey } from '../helpers';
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

describe('license client with licensing off', () => {
  it('makes no requests, stores nothing and gives full access, even with a license stored on the device', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: false };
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

  it('sends only the key, the device ID, the app version and the kind of device', async () => {
    const s = await testServer();
    const { json } = await s.issue({ plan: 'developer' });
    await client.activateLicense(json.key as string, { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: true });
    await client.removeLicense({ fetchImpl: s.fetchImpl, enabled: true });
    expect(s.requests.map(r => Object.keys(r.body as object).sort())).toEqual([
      ['appVersion', 'browser', 'deviceId', 'deviceType', 'key'],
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

  describe('refreshing at launch after a key is revoked or deleted', () => {
    const HOUR = 60 * 60 * 1000;
    const offline = (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch;
    const serverError = (async () => new Response(JSON.stringify({ error: 'server_error' }), { status: 500 })) as typeof fetch;

    async function licensedDevice() {
      const s = await testServer();
      const { json } = await s.issue({ plan: 'developer' });
      const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
      storage.setItem(client.TRIAL_START_KEY, '2020-01-01'); // a trial long over, so unlicensed means read-only
      await client.activateLicense(json.key as string, options);
      const key = json.key as string;
      const token = storage.getItem(client.LICENSE_TOKEN_KEY);
      return { s, options, key, token };
    }

    it('does not ask the server before the hour is up, and does once it is', async () => {
      const { s, options } = await licensedDevice();
      const before = s.requests.length;
      s.clock.now += HOUR - 1;
      await client.refreshLicenseIfDue(options);
      expect(s.requests.length).toBe(before);
      s.clock.now += 1;
      await client.refreshLicenseIfDue(options);
      expect(s.requests.length).toBe(before + 1);
    });

    it('clears the key and token and reports unlicensed (read-only) when the key was revoked', async () => {
      const { s, options, key } = await licensedDevice();
      await s.call('admin/revoke', { key }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
      s.clock.now += HOUR;
      expect(await client.refreshLicenseIfDue(options)).toEqual({ state: 'none' });
      expect(storage.getItem(client.LICENSE_KEY_KEY)).toBeNull();
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
      expect(await client.currentEntitlement(options)).toMatchObject({ level: 'limited', canEdit: false });
    });

    it('drops to read-only while the district is suspended, keeps the key, and recovers once it is reactivated', async () => {
      const { s, options, key } = await licensedDevice();
      const [license] = [...s.store.licenses.values()];
      s.store.licenses.set(license.id, { ...license, plan: 'district_member', org_id: 'org-1' });
      s.store.organizations.set('org-1', { status: 'suspended', term_end: null });
      expect(await client.refreshLicense(options)).toEqual({ state: 'none' });
      expect(storage.getItem(client.LICENSE_KEY_KEY)).toBe(key);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
      expect(client.isLicenseSuspended()).toBe(true);
      expect(await client.currentEntitlement(options)).toMatchObject({ level: 'limited', canEdit: false, districtSuspended: true });
      s.store.organizations.set('org-1', { status: 'active', term_end: null });
      expect(await client.refreshLicense(options)).toMatchObject({ state: 'active', plan: 'district_member' });
      expect(client.isLicenseSuspended()).toBe(false);
      // Removing a suspended license clears the paused flag as well.
      s.store.organizations.set('org-1', { status: 'suspended', term_end: null });
      await client.refreshLicense(options);
      expect(client.isLicenseSuspended()).toBe(true);
      await client.removeLicense(options);
      expect(client.isLicenseSuspended()).toBe(false);
    });

    it('keeps the key and token when the server doesn\'t know the key (unknown_key), which a misconfigured server says of every key', async () => {
      const { s, options, key, token } = await licensedDevice();
      const licenses = new Map(s.store.licenses);
      s.store.licenses.clear();
      s.clock.now += HOUR;
      expect((await client.refreshLicenseIfDue(options)).state).toBe('active');
      expect(storage.getItem(client.LICENSE_KEY_KEY)).toBe(key);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
      expect(await client.currentEntitlement(options)).toMatchObject({ level: 'licensed', canEdit: true });
      // Once the server is put right, the next check gets a fresh token.
      for (const [id, license] of licenses) s.store.licenses.set(id, license);
      expect((await client.refreshLicenseIfDue(options)).state).toBe('active');
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).not.toBe(token);
    });

    it('is read-only while the district is suspended even during the free trial, until the key is removed', async () => {
      const { s, options } = await licensedDevice();
      storage.setItem(client.TRIAL_START_KEY, localDayKey(new Date(s.clock.now)));
      const [license] = [...s.store.licenses.values()];
      s.store.licenses.set(license.id, { ...license, plan: 'district_member', org_id: 'org-1' });
      s.store.organizations.set('org-1', { status: 'suspended', term_end: null });
      await client.refreshLicense(options);
      expect(await client.currentEntitlement(options)).toMatchObject({ level: 'limited', canEdit: false, districtSuspended: true });
      await client.removeLicense(options);
      expect(await client.currentEntitlement(options)).toMatchObject({ level: 'trial', canEdit: true });
    });

    it('keeps the key and token and stays licensed when offline, even for a revoked key', async () => {
      const { s, options, key, token } = await licensedDevice();
      await s.call('admin/revoke', { key }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
      s.clock.now += HOUR;
      expect((await client.refreshLicenseIfDue({ ...options, fetchImpl: offline })).state).toBe('active');
      expect(storage.getItem(client.LICENSE_KEY_KEY)).toBe(key);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
      expect(await client.currentEntitlement(options)).toMatchObject({ level: 'licensed', canEdit: true });
    });

    it('keeps the key and token on a server error', async () => {
      const { s, options, key, token } = await licensedDevice();
      s.clock.now += HOUR;
      expect((await client.refreshLicenseIfDue({ ...options, fetchImpl: serverError })).state).toBe('active');
      expect(storage.getItem(client.LICENSE_KEY_KEY)).toBe(key);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
    });

    describe('event-driven checks (launch, focus, visibility, every 5 minutes), with no token-age gate', () => {
      /** Stubs window and document as event targets, and starts the banner's checks against this test's server. */
      async function startChecks(options: Parameters<typeof client.refreshLicense>[0], cooldown = false) {
        const win = Object.assign(new EventTarget(), { localStorage: storage });
        const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
        vi.stubGlobal('window', win);
        vi.stubGlobal('document', doc);
        const store = await import('../licensing/entitlement-store');
        const banner = await import('../../components/LicenseBanner');
        const runs: Promise<unknown>[] = [];
        const stop = banner.startLicenseChecks(
          () => { runs.push(store.refreshEntitlement({ ...options, enabled: true })); },
          () => { runs.push(store.refreshEntitlement({ ...options, enabled: true, ...(cooldown ? { cooldownMs: banner.RETURN_COOLDOWN_MS } : {}) })); },
        );
        const settle = () => Promise.all(runs);
        return { win, doc, store, banner, runs, stop, settle };
      }

      it('asks the server on window focus and on becoming visible, even with a token issued a moment ago', async () => {
        const { s, options } = await licensedDevice();
        const { win, doc, stop, settle } = await startChecks(options);
        await settle();
        const afterLaunch = s.requests.length;
        s.clock.now += 1000; // the token is one second old, far short of REFRESH_AFTER_MS
        win.dispatchEvent(new Event('focus'));
        await settle();
        expect(s.requests.length).toBe(afterLaunch + 1);
        doc.dispatchEvent(new Event('visibilitychange'));
        await settle();
        expect(s.requests.length).toBe(afterLaunch + 2);
        stop();
      });

      it('checks at launch with a fresh token', async () => {
        const { s, options } = await licensedDevice();
        const before = s.requests.length;
        const { stop, settle } = await startChecks(options);
        await settle();
        expect(s.requests.length).toBe(before + 1);
        stop();
      });

      it('registers a repeating check every 5 minutes, and the teardown clears it', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        try {
          const banner = await import('../../components/LicenseBanner');
          expect(banner.RECHECK_MS).toBe(5 * 60 * 1000);
          vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: storage }));
          vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
          const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
          const check = vi.fn();
          const stop = banner.startLicenseChecks(check);
          expect(setIntervalSpy).toHaveBeenCalledWith(check, 5 * 60 * 1000);
          expect(check).toHaveBeenCalledTimes(1); // launch
          vi.advanceTimersByTime(5 * 60 * 1000);
          expect(check).toHaveBeenCalledTimes(2);
          vi.advanceTimersByTime(10 * 60 * 1000);
          expect(check).toHaveBeenCalledTimes(4);
          stop();
          vi.advanceTimersByTime(15 * 60 * 1000);
          expect(check).toHaveBeenCalledTimes(4);
        } finally {
          vi.useRealTimers();
        }
      });

      it('checks on focus or visibility only once the cooldown since the last check has passed', async () => {
        const { s, options } = await licensedDevice();
        const { win, doc, store, banner, stop, settle } = await startChecks(options, true);
        await settle();
        const afterLaunch = s.requests.length;
        s.clock.now += banner.RETURN_COOLDOWN_MS - 1;
        win.dispatchEvent(new Event('focus'));
        doc.dispatchEvent(new Event('visibilitychange'));
        await settle();
        expect(s.requests.length).toBe(afterLaunch);
        expect(store.getEntitlement()).toMatchObject({ level: 'licensed' });
        s.clock.now += 1;
        win.dispatchEvent(new Event('focus'));
        await settle();
        expect(s.requests.length).toBe(afterLaunch + 1);
        // The timer, an activation and a removal check at once, however recent the last check.
        await store.refreshEntitlement(options);
        await store.refreshEntitlement({ ...options, afterChange: true });
        expect(s.requests.length).toBe(afterLaunch + 3);
        // A failed check counts too, so an offline device doesn't retry at every window switch.
        s.clock.now += banner.RETURN_COOLDOWN_MS;
        const failing = vi.fn(offline);
        for (let i = 0; i < 2; i++) await store.refreshEntitlement({ ...options, fetchImpl: failing, cooldownMs: banner.RETURN_COOLDOWN_MS });
        expect(failing).toHaveBeenCalledTimes(1);
        stop();
      });

      it('uses the cooldown for focus in the app itself, and not for the launch check', async () => {
        vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: storage }));
        vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
        const store = await import('../licensing/entitlement-store');
        const banner = await import('../../components/LicenseBanner');
        const fetchSpy = vi.fn(async (..._args: unknown[]) => new Response('{}', { status: 500 }));
        vi.stubGlobal('fetch', fetchSpy);
        storage.setItem(client.LICENSE_KEY_KEY, 'TM-ABCD-EFGH-JKMN-PQRS');
        const stop = banner.startLicenseChecks();
        await store.refreshEntitlement(); // joins the launch check
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        stop();
      });

      it('shares one request among overlapping checks', async () => {
        const { s, options } = await licensedDevice();
        const store = await import('../licensing/entitlement-store');
        const before = s.requests.length;
        const a = store.refreshEntitlement(options);
        const b = store.refreshEntitlement(options);
        expect(b).toBe(a);
        await Promise.all([a, b]);
        expect(s.requests.length).toBe(before + 1);
        await store.refreshEntitlement(options);
        expect(s.requests.length).toBe(before + 2);
      });

      it('afterChange waits for a check already running and then runs a fresh one, so activation is not missed', async () => {
        const { s, options } = await licensedDevice();
        const store = await import('../licensing/entitlement-store');
        const before = s.requests.length;
        const passive = store.refreshEntitlement(options); // began before the activation finished
        const afterActivation = store.refreshEntitlement({ ...options, afterChange: true });
        const alsoAfter = store.refreshEntitlement({ ...options, afterChange: true });
        expect(afterActivation).not.toBe(passive);
        expect(alsoAfter).toBe(afterActivation); // two activation callers share the one fresh check
        await Promise.all([passive, afterActivation]);
        expect(s.requests.length).toBe(before + 2);
        // With nothing running, afterChange is just a normal check.
        await store.refreshEntitlement({ ...options, afterChange: true });
        expect(s.requests.length).toBe(before + 3);
      });

      it('still clears the key and token when a focus check finds the key revoked, with a fresh token', async () => {
        const { s, options, key } = await licensedDevice();
        const { win, store, stop, settle } = await startChecks(options);
        await settle();
        expect(store.getEntitlement()).toMatchObject({ canEdit: true }); // licensed after the launch check
        await s.call('admin/revoke', { key }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
        s.clock.now += 1000;
        win.dispatchEvent(new Event('focus'));
        await settle();
        expect(storage.getItem(client.LICENSE_KEY_KEY)).toBeNull();
        expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
        expect(store.getEntitlement()).toMatchObject({ level: 'limited', canEdit: false });
        stop();
      });

      it('refreshLicense keeps the key and token when offline or on a server error, even with a revoked key', async () => {
        const { s, options, key, token } = await licensedDevice();
        await s.call('admin/revoke', { key }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
        expect((await client.refreshLicense({ ...options, fetchImpl: offline })).state).toBe('active');
        expect((await client.refreshLicense({ ...options, fetchImpl: serverError })).state).toBe('active');
        expect(storage.getItem(client.LICENSE_KEY_KEY)).toBe(key);
        expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
      });
    });

    it('keeps the key and token on a device_limit refusal', async () => {
      const { s, options, key, token } = await licensedDevice();
      const deviceLimit = (async () => new Response(JSON.stringify({ error: 'device_limit' }), { status: 403 })) as typeof fetch;
      s.clock.now += HOUR;
      expect((await client.refreshLicenseIfDue({ ...options, fetchImpl: deviceLimit })).state).toBe('active');
      expect(storage.getItem(client.LICENSE_KEY_KEY)).toBe(key);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
    });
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

  describe('when this device\'s storage refuses to save the license', () => {
    /** Makes localStorage throw (as when it is full) for writes to the given keys. */
    function refuseWrites(...keys: string[]) {
      const setItem = storage.setItem;
      storage.setItem = (k: string, v: string) => {
        if (keys.includes(k)) throw new DOMException('Storage is full', 'QuotaExceededError');
        setItem(k, v);
      };
    }

    it('reports a storage error and keeps no key when the token can\'t be saved', async () => {
      const s = await testServer();
      const { json } = await s.issue({ plan: 'developer' });
      const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
      refuseWrites(client.LICENSE_TOKEN_KEY);
      expect(await client.activateLicense(json.key as string, options)).toEqual({ ok: false, error: 'storage' });
      expect(client.storedLicenseKey()).toBeNull();
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
      expect(client.LICENSE_ERROR_MESSAGES.storage).toMatch(/couldn't be saved/);
    });

    it('reports a storage error when the key can\'t be saved', async () => {
      const s = await testServer();
      const { json } = await s.issue({ plan: 'developer' });
      const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
      refuseWrites(client.LICENSE_KEY_KEY);
      expect(await client.activateLicense(json.key as string, options)).toEqual({ ok: false, error: 'storage' });
      expect(client.storedLicenseKey()).toBeNull();
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
    });

    it('puts back the license already on the device when a new key\'s token can\'t be saved', async () => {
      const s = await testServer();
      const first = (await s.issue({ plan: 'developer' })).json.key as string;
      const second = (await s.issue({ plan: 'developer' })).json.key as string;
      const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
      await client.activateLicense(first, options);
      const token = storage.getItem(client.LICENSE_TOKEN_KEY);
      refuseWrites(client.LICENSE_TOKEN_KEY);
      expect(await client.activateLicense(second, options)).toEqual({ ok: false, error: 'storage' });
      expect(client.storedLicenseKey()).toBe(first);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
      expect((await client.currentLicenseStatus(options)).state).toBe('active');
    });

    it('keeps the "could not be saved" warning when putting the old license back works', async () => {
      const s = await testServer();
      const first = (await s.issue({ plan: 'developer' })).json.key as string;
      const second = (await s.issue({ plan: 'developer' })).json.key as string;
      const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
      await client.activateLicense(first, options);
      const token = storage.getItem(client.LICENSE_TOKEN_KEY);
      // Only the new token's write fails; writing the old values back succeeds.
      const setItem = storage.setItem;
      let refused = false;
      storage.setItem = (k: string, v: string) => {
        if (k === client.LICENSE_TOKEN_KEY && !refused) {
          refused = true;
          throw new DOMException('Storage is full', 'QuotaExceededError');
        }
        setItem(k, v);
      };
      const { getStorageFailure } = await import('../storage-failure');
      expect(await client.activateLicense(second, options)).toEqual({ ok: false, error: 'storage' });
      expect(client.storedLicenseKey()).toBe(first);
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(token);
      expect(getStorageFailure('safe-storage')).not.toBeNull();
    });
  });

  describe('refreshing when the stored token is missing or damaged', () => {
    for (const [label, damage] of [
      ['damaged', () => storage.setItem(client.LICENSE_TOKEN_KEY, 'not-a-token')],
      ['missing', () => storage.removeItem(client.LICENSE_TOKEN_KEY)],
    ] as const) {
      it(`asks the server for a fresh token when it is ${label}`, async () => {
        const s = await testServer();
        const { json } = await s.issue({ plan: 'developer' });
        const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
        await client.activateLicense(json.key as string, options);
        damage();
        const before = s.requests.length;
        expect((await client.refreshLicenseIfDue(options)).state).toBe('active');
        expect(s.requests.length).toBe(before + 1);
        expect(client.storedLicenseKey()).toBe(json.key);
      });
    }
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
    expect(await client.fetchCheckoutKey('cs_test_1', { fetchImpl: s.fetchImpl, enabled: false })).toEqual({ ok: false, error: 'disabled' });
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
    expect(result).toMatchObject({ ok: true, emailing: false });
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

  it('stops with revoked once the checkout\'s license has been revoked', async () => {
    const s = await testServer();
    await s.stripe(paidCheckout('cs_test_rv'));
    await s.call('admin/revoke', { checkoutSessionId: 'cs_test_rv' }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
    let sleeps = 0;
    const result = await client.waitForCheckoutKey('cs_test_rv', { fetchImpl: s.fetchImpl, enabled: true, sleep: async () => { sleeps++; } });
    expect(result).toEqual({ ok: false, error: 'revoked' });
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

describe('payment link client_reference_id', () => {
  it('stamps the device ID as client_reference_id and keeps existing query parameters', () => {
    const stamped = new URL(client.withClientReference('https://buy.stripe.com/test_abc?prefilled_email=a%40b.co', 'device-123'));
    expect(stamped.origin + stamped.pathname).toBe('https://buy.stripe.com/test_abc');
    expect(stamped.searchParams.get('client_reference_id')).toBe('device-123');
    expect(stamped.searchParams.get('prefilled_email')).toBe('a@b.co');
  });

  it('leaves a null link as null', () => {
    expect(client.withClientReference(null, 'device-123')).toBeNull();
  });
});

describe('a background check that finishes after the license changed', () => {
  /** Holds the refresh's reply until `during` has run. */
  async function checkWhile(s: Awaited<ReturnType<typeof testServer>>, during: () => Promise<unknown>) {
    let release = () => {};
    let asked = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { asked = resolve; });
    const slowFetch = (async (...args: Parameters<typeof s.fetchImpl>) => {
      const reply = await s.fetchImpl(...args);
      asked();
      await held;
      return reply;
    }) as typeof s.fetchImpl;
    const check = client.refreshLicense({ fetchImpl: slowFetch, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true });
    await started;
    await during();
    release();
    await check;
  }

  it('keeps the key activated meanwhile, whether the old key was fine or revoked', async () => {
    for (const revoked of [false, true]) {
      const s = await testServer();
      const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
      const oldKey = (await s.issue({ plan: 'developer' })).json.key as string;
      const newKey = (await s.issue({ plan: 'developer' })).json.key as string;
      await client.activateLicense(oldKey, options);
      if (revoked) await s.call('admin/revoke', { key: oldKey }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
      let newToken: string | null = null;
      await checkWhile(s, async () => {
        expect(await client.activateLicense(newKey, options)).toMatchObject({ ok: true });
        newToken = storage.getItem(client.LICENSE_TOKEN_KEY);
      });
      expect(client.storedLicenseKey()).toBe(newKey);
      expect(newToken).toBeTruthy();
      expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBe(newToken);
    }
  });

  it('does not bring back a license removed meanwhile', async () => {
    const s = await testServer();
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    await client.activateLicense((await s.issue({ plan: 'developer' })).json.key as string, options);
    await checkWhile(s, () => client.removeLicense(options));
    expect(client.storedLicenseKey()).toBeNull();
    expect(storage.getItem(client.LICENSE_TOKEN_KEY)).toBeNull();
  });

  it('says whether removing a license freed its place on the server', async () => {
    const s = await testServer();
    const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, now: () => s.clock.now, enabled: true };
    const key = (await s.issue({ plan: 'developer' })).json.key as string;
    await client.activateLicense(key, options);
    expect(await client.removeLicense(options)).toBe(true);
    await client.activateLicense(key, options);
    const offline = (async () => { throw new TypeError('offline'); }) as unknown as typeof s.fetchImpl;
    expect(await client.removeLicense({ ...options, fetchImpl: offline })).toBe(false);
    expect(client.storedLicenseKey()).toBeNull();
  });
});
