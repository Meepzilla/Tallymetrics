import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './helpers';
import { testServer } from '../../../worker/__tests__/test-server';

// Counting free trials: the app tells the license server the day its trial started, once per device, and nothing else.

let storage: ReturnType<typeof memoryStorage>;
let client: typeof import('../licensing/client');
let store: typeof import('../licensing/entitlement-store');

beforeEach(async () => {
  storage = memoryStorage();
  vi.stubGlobal('window', { localStorage: storage });
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
  client = await import('../licensing/client');
  store = await import('../licensing/entitlement-store');
});
afterEach(() => vi.unstubAllGlobals());

const HOUR = 60 * 60 * 1000;

async function setup() {
  const s = await testServer();
  s.clock.now = new Date('2027-01-15T12:00:00').getTime();
  const options = { fetchImpl: s.fetchImpl, publicKey: s.publicJwk, enabled: true, now: () => s.clock.now, earliestRecordAt: () => null as number | null | undefined };
  return { s, options };
}

describe('counting a free trial', () => {
  it('sends only the day it started, once', async () => {
    const { s, options } = await setup();
    await client.reportTrialStart(options);
    expect(s.requests).toEqual([{ url: '/api/license/trial-start', body: { startedOn: '2027-01-15' } }]);
    expect(s.store.trialStarts).toEqual(new Map([['2027-01-15', 1]]));
    s.clock.now += 48 * HOUR;
    await client.reportTrialStart(options);
    expect(s.requests).toHaveLength(1);
    // No device ID is made for it.
    expect(storage.getItem(client.LICENSE_DEVICE_KEY)).toBeNull();
  });

  it('is sent by the app\'s regular check, and counts a trial already running on the day it started', async () => {
    const { s, options } = await setup();
    storage.setItem(client.TRIAL_START_KEY, '2026-12-20');
    expect(await store.refreshEntitlement(options)).toMatchObject({ level: 'trial' });
    await vi.waitFor(() => expect(storage.getItem(client.TRIAL_COUNTED_KEY)).toBe('1'));
    expect(s.store.trialStarts).toEqual(new Map([['2026-12-20', 1]]));
  });

  it('is not sent while licensing is off, before the data has loaded, with a license key, or once the trial has ended', async () => {
    const { s, options } = await setup();
    await client.reportTrialStart({ ...options, enabled: false });
    await client.reportTrialStart({ ...options, earliestRecordAt: () => undefined });
    storage.setItem(client.LICENSE_KEY_KEY, 'TM-0000-0000-0000-0000');
    await client.reportTrialStart(options);
    storage.removeItem(client.LICENSE_KEY_KEY);
    storage.setItem(client.TRIAL_START_KEY, '2026-01-01');
    await client.reportTrialStart(options);
    storage.setItem(client.TRIAL_START_KEY, 'forever');
    await client.reportTrialStart(options);
    expect(s.requests).toEqual([]);
  });

  it('tries again after an hour when the server can\'t be reached, without affecting the trial', async () => {
    const { s, options } = await setup();
    const offline = vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    expect(await store.refreshEntitlement({ ...options, fetchImpl: offline })).toMatchObject({ level: 'trial', canEdit: true });
    await vi.waitFor(() => expect(offline).toHaveBeenCalledTimes(2)); // the count, and the trial's device ID
    await client.reportTrialStart(options);
    expect(s.requests).toEqual([]);
    s.clock.now += HOUR;
    await client.reportTrialStart(options);
    expect(s.store.trialStarts.get('2027-01-15')).toBe(1);
  });

  it('doesn\'t take a page served in place of the license server for an answer', async () => {
    const { options } = await setup();
    const page = (async () => new Response('<!doctype html>', { status: 200 })) as typeof fetch;
    await client.reportTrialStart({ ...options, fetchImpl: page });
    expect(storage.getItem(client.TRIAL_COUNTED_KEY)).not.toBe('1');
  });

  it('counts the device once when several tabs check at the same time', async () => {
    const { s, options } = await setup();
    const held = new Set<string>();
    vi.stubGlobal('navigator', { locks: { request: async (name: string, _o: unknown, fn: (lock: object | null) => Promise<void>) => {
      if (held.has(name)) return fn(null);
      held.add(name);
      try { return await fn({}); } finally { held.delete(name); }
    } } });
    const tabs = [client];
    for (let i = 0; i < 2; i++) { vi.resetModules(); tabs.push(await import('../licensing/client')); }
    await Promise.all(tabs.map(tab => tab.reportTrialStart(options)));
    expect(s.store.trialStarts.get('2027-01-15')).toBe(1);
  });

  it('sends nothing when the device can\'t save that it was counted', async () => {
    const { s, options } = await setup();
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key: string, value: string) => {
      if (key === client.TRIAL_COUNTED_KEY) throw new DOMException('full', 'QuotaExceededError');
      setItem(key, value);
    };
    await client.reportTrialStart(options);
    expect(s.requests).toEqual([]);
  });
});
