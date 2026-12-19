import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './helpers';
import { TRIAL_DAYS, trialStatus } from '../licensing/trial';
import { entitlementFor } from '../licensing/entitlement';

describe('trial status', () => {
  it('lasts 30 days, counting the first', () => {
    expect(TRIAL_DAYS).toBe(30);
    expect(trialStatus('2027-01-01', '2027-01-01')).toEqual({ state: 'active', startedOn: '2027-01-01', endsOn: '2027-01-31', daysLeft: 30 });
    expect(trialStatus('2027-01-01', '2027-01-30')).toMatchObject({ state: 'active', daysLeft: 1 });
    expect(trialStatus('2027-01-01', '2027-01-31')).toMatchObject({ state: 'ended', daysLeft: 0 });
  });

  it('crosses months, years and daylight saving without losing or gaining a day', () => {
    expect(trialStatus('2027-02-15', '2027-03-16')).toMatchObject({ state: 'active', daysLeft: 1 });
    expect(trialStatus('2027-02-15', '2027-03-17').state).toBe('ended');
    expect(trialStatus('2026-12-20', '2027-01-18')).toMatchObject({ state: 'active', daysLeft: 1 });
  });

  it('counts a start in the future as ended, so it can\'t be stretched', () => {
    expect(trialStatus('2030-01-01', '2027-01-01').state).toBe('ended');
  });
});

describe('entitlement with the trial (licensing on)', () => {
  const active = trialStatus('2027-01-01', '2027-01-10');
  const ended = trialStatus('2027-01-01', '2027-03-01');

  it('gives full access during the trial without a license, with a reminder', () => {
    for (const state of ['none', 'invalid', 'expired'] as const) {
      expect(entitlementFor({ state }, true, active)).toMatchObject({ level: 'trial', canEdit: true, showReminder: true, trial: { daysLeft: 21 } });
    }
  });

  it('is read-only once the trial has ended without a license', () => {
    expect(entitlementFor({ state: 'none' }, true, ended)).toMatchObject({ level: 'limited', canEdit: false, canExport: true, canView: true, canDelete: true });
  });

  it('follows the license when there is one, whatever the trial', () => {
    expect(entitlementFor({ state: 'active' }, true, ended).level).toBe('licensed');
    expect(entitlementFor({ state: 'grace' }, true, ended).level).toBe('grace');
  });

  it('ignores the trial while licensing is off', () => {
    expect(entitlementFor({ state: 'none' }, false, ended)).toMatchObject({ level: 'unrestricted', canEdit: true });
  });
});

describe('trial on the device', () => {
  let storage: ReturnType<typeof memoryStorage>;
  let client: typeof import('../licensing/client');

  beforeEach(async () => {
    storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    vi.stubGlobal('localStorage', storage);
    vi.resetModules();
    client = await import('../licensing/client');
  });
  afterEach(() => vi.unstubAllGlobals());

  const at = (day: string) => () => new Date(`${day}T12:00:00`).getTime();

  it('starts the first time it is checked, then runs out to read-only', async () => {
    expect(await client.currentEntitlement({ enabled: true, publicKey: null, now: at('2027-01-01') })).toMatchObject({ level: 'trial', canEdit: true });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('2027-01-01');
    expect(await client.currentEntitlement({ enabled: true, publicKey: null, now: at('2027-01-30') })).toMatchObject({ level: 'trial' });
    expect(await client.currentEntitlement({ enabled: true, publicKey: null, now: at('2027-01-31') })).toMatchObject({ level: 'limited', canEdit: false, canExport: true });
  });

  it('treats an edited start value as an ended trial, not a new one', async () => {
    storage.setItem(client.TRIAL_START_KEY, 'forever');
    expect(await client.currentEntitlement({ enabled: true, publicKey: null, now: at('2027-01-01') })).toMatchObject({ level: 'limited' });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('forever');
  });

  it('neither starts nor reads a trial while licensing is off', async () => {
    expect(await client.currentEntitlement({ now: at('2027-01-01') })).toMatchObject({ level: 'unrestricted' });
    expect(client.currentTrial()).toBeNull();
    expect(storage.getItem(client.TRIAL_START_KEY)).toBeNull();
  });
});
