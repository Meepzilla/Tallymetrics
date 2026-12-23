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
    // A new device: its data has loaded, and there is none.
    const noData = { enabled: true, publicKey: null, earliestRecordAt: () => null };
    expect(await client.currentEntitlement({ ...noData, now: at('2027-01-01') })).toMatchObject({ level: 'trial', canEdit: true });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('2027-01-01');
    expect(await client.currentEntitlement({ ...noData, now: at('2027-01-30') })).toMatchObject({ level: 'trial' });
    expect(await client.currentEntitlement({ ...noData, now: at('2027-01-31') })).toMatchObject({ level: 'limited', canEdit: false, canExport: true });
  });

  it('starts a missing trial from the earliest student, not today, when the device has data', async () => {
    const { earliestCreatedAt } = await import('../licensing/trial-data');
    const earliest = earliestCreatedAt([
      { createdAt: '2027-01-05T10:00:00' }, { createdAt: 'not a date' }, { createdAt: new Date('2026-12-20T09:00:00') }, {},
    ]);
    expect(earliest).toBe(new Date('2026-12-20T09:00:00').getTime());
    // The trial started, data was added, then only the stored start was removed.
    const options = { enabled: true, publicKey: null, earliestRecordAt: () => earliest };
    expect(await client.currentEntitlement({ ...options, now: at('2027-02-01') })).toMatchObject({ level: 'limited', canEdit: false, canExport: true });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('2026-12-20');
  });

  it('starts today on a device with no data, and stores nothing until the data has loaded', async () => {
    const now = at('2027-03-01');
    expect(client.currentTrial({ enabled: true, now, earliestRecordAt: () => undefined })).toMatchObject({ state: 'active', daysLeft: 30 });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBeNull();
    expect(client.currentTrial({ enabled: true, now, earliestRecordAt: () => null })).toMatchObject({ state: 'active', startedOn: '2027-03-01' });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('2027-03-01');
  });

  it('moves a stored start back to an earlier student, so a reinstall and restore continues the old trial', () => {
    const first = new Date('2027-01-05T10:00:00').getTime();
    const options = { enabled: true, now: at('2027-02-20') };
    // Reinstalled: a new trial starts on the empty device, then the old backup is restored.
    expect(client.currentTrial({ ...options, earliestRecordAt: () => null })).toMatchObject({ state: 'active', daysLeft: 30 });
    expect(client.currentTrial({ ...options, earliestRecordAt: () => first })).toMatchObject({ state: 'ended', startedOn: '2027-01-05' });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('2027-01-05');
    // Deleting the restored students doesn't bring the new trial back.
    expect(client.currentTrial({ ...options, earliestRecordAt: () => null })).toMatchObject({ state: 'ended' });
  });

  it('keeps the days left when the restored trial hasn\'t run out, and never moves the start forward', () => {
    storage.setItem(client.TRIAL_START_KEY, '2027-02-20');
    const restored = () => new Date('2027-02-10T10:00:00').getTime();
    expect(client.currentTrial({ enabled: true, now: at('2027-02-20'), earliestRecordAt: restored })).toMatchObject({ state: 'active', daysLeft: 20 });
    const later = () => new Date('2027-02-15T10:00:00').getTime();
    expect(client.currentTrial({ enabled: true, now: at('2027-02-20'), earliestRecordAt: later })).toMatchObject({ startedOn: '2027-02-10' });
  });

  it('leaves a start in the future ended, whatever the students say', () => {
    storage.setItem(client.TRIAL_START_KEY, '2030-01-01');
    const earliest = () => new Date('2027-02-10T10:00:00').getTime();
    expect(client.currentTrial({ enabled: true, now: at('2027-02-20'), earliestRecordAt: earliest })).toMatchObject({ state: 'ended' });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('2030-01-01');
  });

  it('uses the students the data provider reported, and keeps nothing while licensing is off', async () => {
    const trialData = await import('../licensing/trial-data');
    trialData.noteLoadedStudents([{ createdAt: '2026-01-01T12:00:00' }], false);
    expect(trialData.earliestRecordAt()).toBeUndefined();
    trialData.noteLoadedStudents([{ createdAt: '2026-01-01T12:00:00' }], true);
    expect(client.currentTrial({ enabled: true, now: at('2027-01-01') })).toMatchObject({ state: 'ended', startedOn: '2026-01-01' });
  });

  it('treats an edited start value as an ended trial, not a new one', async () => {
    storage.setItem(client.TRIAL_START_KEY, 'forever');
    expect(await client.currentEntitlement({ enabled: true, publicKey: null, now: at('2027-01-01') })).toMatchObject({ level: 'limited' });
    expect(storage.getItem(client.TRIAL_START_KEY)).toBe('forever');
  });

  it('neither starts nor reads a trial while licensing is off', async () => {
    expect(await client.currentEntitlement({ now: at('2027-01-01'), enabled: false })).toMatchObject({ level: 'unrestricted' });
    expect(client.currentTrial({ enabled: false })).toBeNull();
    expect(storage.getItem(client.TRIAL_START_KEY)).toBeNull();
  });
});
