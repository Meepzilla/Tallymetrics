import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './helpers';
import { testServer } from '../../../worker/__tests__/test-server';

// Sharing a free trial's device ID: on for a trial that starts now, off for one already running, and off means deleted.

let storage: ReturnType<typeof memoryStorage>;
let client: typeof import('../licensing/client');
let store: typeof import('../licensing/entitlement-store');
beforeEach(async () => {
  storage = memoryStorage();
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Safari/605.1.15', maxTouchPoints: 5 });
  vi.resetModules();
  client = await import('../licensing/client');
  store = await import('../licensing/entitlement-store');
});
afterEach(() => vi.unstubAllGlobals());

const HOUR = 60 * 60 * 1000;
const offline = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
async function setup() {
  const s = await testServer();
  s.clock.now = new Date('2027-01-15T12:00:00').getTime();
  const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: true, now: () => s.clock.now, earliestRecordAt: () => null as number | null | undefined };
  const paths = () => s.requests.map(r => r.url.replace('/api/license/', ''));
  return { s, options, paths };
}
const shared = async (t: Awaited<ReturnType<typeof setup>>) => {
  client.currentTrial(t.options);
  await client.syncTrialDevice(t.options);
};

describe('sharing a trial\'s device ID', () => {
  it('the app\'s first check of a new trial sends the ID, start day and kind of device, once, apart from the count', async () => {
    const { s, options } = await setup();
    await store.refreshEntitlement(options);
    await vi.waitFor(() => expect(client.trialSharing()).toBe('sent'));
    await vi.waitFor(() => expect(storage.getItem(client.TRIAL_COUNTED_KEY)).toBe('1'));
    const deviceId = client.getDeviceId();
    expect(s.requests).toHaveLength(2);
    expect(s.requests).toContainEqual({ url: '/api/license/trial-start', body: { startedOn: '2027-01-15' } });
    expect(s.requests).toContainEqual({ url: '/api/license/trial-device', body: { deviceId, startedOn: '2027-01-15', deviceType: 'ipad', browser: 'safari' } });
    expect([...s.store.trialDevices]).toEqual([[deviceId, { startedOn: '2027-01-15', deviceType: 'ipad', browser: 'safari' }]]);
    s.clock.now += 5 * HOUR;
    await client.syncTrialDevice(options);
    expect(s.requests).toHaveLength(2);
  });

  it('never sends it for a trial that was already running, unless the user turns it on', async () => {
    const t = await setup();
    storage.setItem(client.TRIAL_START_KEY, '2027-01-10');
    await shared(t);
    expect(t.s.requests).toEqual([]);
    expect(client.trialSharing()).toBeNull();
    expect(await client.setTrialSharing(true, t.options)).toBe('sent');
    expect(t.s.store.trialDevices.size).toBe(1);
  });

  it('nor for a device whose students are older than today, whose trial is an old one continuing', async () => {
    const t = await setup();
    const options = { ...t.options, earliestRecordAt: () => new Date('2027-01-02T12:00:00').getTime() };
    client.currentTrial(options);
    expect(client.trialSharing()).toBeNull();
  });

  it('is not sent before the data loads, with a license key, after the trial, or while licensing is off', async () => {
    const t = await setup();
    client.currentTrial(t.options);
    await client.syncTrialDevice({ ...t.options, earliestRecordAt: () => undefined });
    await client.syncTrialDevice({ ...t.options, enabled: false });
    storage.setItem(client.LICENSE_KEY_KEY, 'TM-0000-0000-0000-0000');
    await client.syncTrialDevice(t.options);
    storage.removeItem(client.LICENSE_KEY_KEY);
    storage.setItem(client.TRIAL_START_KEY, '2026-01-01');
    await client.syncTrialDevice(t.options);
    expect(t.s.requests).toEqual([]);
  });

  it('turning it off deletes the record, and it stays off', async () => {
    const t = await setup();
    await shared(t);
    expect(await client.setTrialSharing(false, t.options)).toBe('off');
    expect(t.s.store.trialDevices.size).toBe(0);
    expect(t.s.requests.at(-1)).toEqual({ url: '/api/license/trial-forget', body: { deviceId: client.getDeviceId() } });
    t.s.clock.now += 48 * HOUR;
    await shared(t);
    expect(t.s.store.trialDevices.size).toBe(0);
  });

  it('turned off offline, it is deleted at a later check', async () => {
    const t = await setup();
    await shared(t);
    expect(await client.setTrialSharing(false, { ...t.options, fetchImpl: offline })).toBe('del');
    await client.syncTrialDevice(t.options); // the next check, without waiting an hour
    expect([client.trialSharing(), t.s.store.trialDevices.size]).toEqual(['off', 0]);
  });

  it('turned off while the ID is on its way, the record is still deleted', async () => {
    const t = await setup();
    client.currentTrial(t.options);
    let release = () => {};
    const gate = new Promise<void>(r => { release = r; });
    const slow = (async (url: string, init: RequestInit) => {
      if (String(url).endsWith('trial-device')) await gate;
      return t.s.fetchImpl(url, init);
    }) as unknown as typeof fetch;
    const sending = client.syncTrialDevice({ ...t.options, fetchImpl: slow });
    expect(await client.setTrialSharing(false, t.options)).toBe('off');
    release();
    await sending;
    expect([client.trialSharing(), t.s.store.trialDevices.size]).toEqual(['off', 0]);
  });

  it('waits an hour after a failure, and doesn\'t take a page served in its place for an answer', async () => {
    const t = await setup();
    client.currentTrial(t.options);
    await client.syncTrialDevice({ ...t.options, fetchImpl: (async () => new Response('<!doctype html>')) as typeof fetch });
    await client.syncTrialDevice(t.options);
    expect([client.trialSharing(), t.s.requests.length]).toEqual(['due', 0]);
    t.s.clock.now += HOUR;
    await client.syncTrialDevice(t.options);
    expect(client.trialSharing()).toBe('sent');
  });

  it('a district key removes the record; a solo key keeps it', async () => {
    const t = await setup();
    await shared(t);
    const solo = await t.s.issue({ plan: 'lifetime' });
    expect((await client.activateLicense(String(solo.json.key), t.options)).ok).toBe(true);
    expect([client.trialSharing(), t.s.store.trialDevices.size]).toEqual(['sent', 1]);
    const site = await t.s.issue({ plan: 'site' });
    expect((await client.activateLicense(String(site.json.key), t.options)).ok).toBe(true);
    expect([client.trialSharing(), t.s.store.trialDevices.size]).toEqual(['del', 0]);
  });

  it.each(['before it was sent', 'after it was sent'])('restoring an older trial\'s backup %s stops sharing', async when => {
    const t = await setup();
    if (when.startsWith('after')) await shared(t); else client.currentTrial(t.options);
    const options = { ...t.options, earliestRecordAt: () => new Date('2026-12-20T12:00:00').getTime() };
    await client.syncTrialDevice(options, true); // may be the call that finds the older trial
    client.currentTrial(options);
    await client.syncTrialDevice(options);
    expect([client.trialSharing(), t.s.store.trialDevices.size]).toEqual(['off', 0]);
    expect(t.s.requests.some(r => (r.body as { startedOn?: string }).startedOn === '2026-12-20')).toBe(false);
  });

  it('can be turned off when storage is full, and sends nothing under an ID it can\'t keep', async () => {
    const t = await setup();
    await shared(t);
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key: string, value: string) => {
      if (value.length > (storage.getItem(key) ?? '').length) throw new DOMException('full', 'QuotaExceededError');
      setItem(key, value);
    };
    expect(await client.setTrialSharing(false, t.options)).toBe('off');
    expect(t.s.store.trialDevices.size).toBe(0);
    storage.removeItem(client.LICENSE_DEVICE_KEY);
    setItem(client.TRIAL_DEVICE_KEY, 'due');
    await client.syncTrialDevice(t.options, true);
    expect([client.trialSharing(), t.s.store.trialDevices.size]).toEqual(['due', 0]);
  });

  it('Delete All Data asks for the record to be deleted, only when there may be one', async () => {
    const t = await setup();
    await client.forgetTrialDevice(t.options);
    expect(t.s.requests).toEqual([]);
    await shared(t);
    await client.forgetTrialDevice(t.options);
    expect(t.s.store.trialDevices.size).toBe(0);
  });
});
