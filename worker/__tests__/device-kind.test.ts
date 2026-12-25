import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { D1LicenseStore } from '../licensing/store';
import { testServer } from './test-server';

// The kind of device on a license check, and the trial records that hold a device ID.

const ID = '3f2b8c1e-0a4d-4e5f-8a6b-7c8d9e0f1a2b';
const trial = { deviceId: ID, startedOn: '2027-01-15', deviceType: 'ipad', browser: 'safari' };
afterEach(() => vi.restoreAllMocks());

describe('the kind of device on a license check', () => {
  it('keeps only words from the lists', async () => {
    const s = await testServer();
    const { json: { key, id } } = await s.issue({ plan: 'lifetime' });
    const kind = async (extra: object) => { await s.call('activate', { key, deviceId: ID, ...extra }); return s.store.deviceKinds.get(`${id}/${ID}`); };
    expect(await kind({})).toBeUndefined();
    expect(await kind({ deviceType: 'Mozilla/5.0', browser: 7 })).toBeUndefined();
    expect(await kind({ deviceType: 'ipad', browser: 'Mozilla/5.0' })).toEqual({ deviceType: 'ipad', browser: null });
    expect(await kind({ deviceType: 'windows', browser: 'edge' })).toEqual({ deviceType: 'windows', browser: 'edge' });
  });

  it.each([[1, { deviceType: 'ipad', browser: 'safari' }], [0, { deviceType: null, browser: null }], [undefined, { deviceType: null, browser: null }]])(
    'for a district whose record_device_type is %s keeps %o', async (record_device_type, kept) => {
      const s = await testServer();
      const { json: { key, id } } = await s.issue({ plan: 'lifetime' });
      const license = s.store.licenses.get(String(id))!;
      license.plan = 'district_member';
      license.org_id = 'org';
      s.store.organizations.set('org', { status: 'active', term_end: null, record_device_type });
      s.store.trialDevices.set(ID, trial);
      expect((await s.call('activate', { key, ...trial })).status).toBe(200);
      expect(s.store.deviceKinds.get(`${id}/${ID}`)).toEqual(kept);
      expect(s.store.trialDevices.size).toBe(0); // a district's device keeps no trial record
    });

  it('never keeps it for a site key, which has no district setting', async () => {
    const s = await testServer();
    const { json: { key, id } } = await s.issue({ plan: 'site' });
    await s.call('activate', { key, ...trial });
    expect(s.store.deviceKinds.get(`${id}/${ID}`)).toEqual({ deviceType: null, browser: null });
  });

  it('a license works, and nothing is logged, before the migration; another failure is logged and doesn\'t stop it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = await testServer();
    const { json: { key } } = await s.issue({ plan: 'site' });
    s.store.recordDeviceKind = async () => { throw new Error('D1_ERROR: no such column: device_type'); };
    s.store.forgetTrialDevice = async () => { throw new Error('D1_ERROR: no such table: trial_devices'); };
    expect((await s.call('activate', { key, ...trial })).status).toBe(200);
    expect(log).not.toHaveBeenCalled();
    s.store.recordDeviceKind = async () => { throw new Error('busy'); };
    expect((await s.call('activate', { key, ...trial })).status).toBe(200);
    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe('trial-device and trial-forget', () => {
  it('records a running trial with nothing else that was sent, and deletes it', async () => {
    const s = await testServer();
    expect((await s.call('trial-device', { ...trial, email: 'a@example.com' })).json).toEqual({ ok: true });
    expect([...s.store.trialDevices]).toEqual([[ID, { startedOn: '2027-01-15', deviceType: 'ipad', browser: 'safari' }]]);
    expect(s.store.trialStarts.size).toBe(0);
    for (let i = 0; i < 2; i++) expect((await s.call('trial-forget', { deviceId: ID })).json).toEqual({ ok: true });
    expect(s.store.trialDevices.size).toBe(0);
  });

  it('deletes records more than 24 months old when a new one comes in', async () => {
    const s = await testServer(); // 2027-01-15
    s.store.trialDevices.set('old', { ...trial, startedOn: '2025-01-14' });
    s.store.trialDevices.set('kept', { ...trial, startedOn: '2025-01-15' });
    await s.call('trial-device', trial);
    expect([...s.store.trialDevices.keys()]).toEqual(['kept', ID]);
  });

  it('refuses a day no running trial started on, and an ID the app didn\'t make', async () => {
    const s = await testServer();
    for (const bad of [{ startedOn: '2026-11-15' }, { startedOn: undefined }, { deviceId: 'jane-smith' }, { deviceId: undefined }]) {
      expect((await s.call('trial-device', { ...trial, ...bad })).status).toBe(400);
    }
    expect((await s.call('trial-forget', { deviceId: 'jane-smith' })).status).toBe(400);
  });

  it('before the migration, says to try later, and has nothing to delete', async () => {
    const s = await testServer();
    s.store.recordTrialDevice = s.store.forgetTrialDevice = async () => { throw new Error('no such table: trial_devices'); };
    expect((await s.call('trial-device', trial)).status).toBe(503);
    expect((await s.call('trial-forget', { deviceId: ID })).status).toBe(200);
  });
});

describe('the database', () => {
  const read = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../licensing', f), 'utf8');
  const columns = (db: DatabaseSync, t: string) => db.prepare(`SELECT name, type FROM pragma_table_info('${t}')`).all();
  const store = (db: DatabaseSync) => new D1LicenseStore({ prepare: (sql: string) => ({ bind: (...args: never[]) => ({
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }), first: async () => db.prepare(sql).get(...args) ?? null,
  }) }) } as never);
  const before = read('schema.sql').replace(/  device_type TEXT,\n  browser TEXT,\n  PRIMARY/, '  PRIMARY').replace(/CREATE TABLE IF NOT EXISTS trial_devices[\s\S]*?\);\n/, '');

  it('0005-device-kind.sql gives the columns of schema.sql, and the store\'s statements run on it', async () => {
    const fresh = new DatabaseSync(':memory:');
    fresh.exec(read('schema.sql'));
    const db = new DatabaseSync(':memory:');
    db.exec(before);
    const s = store(db);
    await expect(s.recordTrialDevice(ID, '2027-01-15', 'ipad', 'safari')).rejects.toThrow(/no such table/);
    await expect(s.recordDeviceKind('l', ID, 'ipad', 'safari')).rejects.toThrow(/no such column/);
    db.exec(read('migrations/0005-device-kind.sql'));
    const names = (t: string, d: DatabaseSync) => columns(d, t).map(c => JSON.stringify(c)).sort();
    for (const t of ['activations', 'trial_devices']) expect(names(t, db)).toEqual(names(t, fresh));

    await s.recordTrialDevice(ID, '2027-01-15', 'ipad', 'safari');
    await s.recordTrialDevice(ID, '2027-01-14', 'ipad', 'chrome');
    expect(db.prepare('SELECT * FROM trial_devices').all()).toEqual([{ device_id: ID, started_on: '2027-01-14', device_type: 'ipad', browser: 'chrome' }]);
    await s.purgeTrialDevices('2027-01-14');
    expect(db.prepare('SELECT COUNT(*) AS n FROM trial_devices').get()).toEqual({ n: 1 });
    await s.forgetTrialDevice(ID);
    expect(db.prepare('SELECT COUNT(*) AS n FROM trial_devices').get()).toEqual({ n: 0 });
    db.exec("INSERT INTO licenses (id, key_hash, plan, created_at, updated_at) VALUES ('l', 'h', 'site', 1, 1)");
    await s.claimActivation('l', ID, '1', 1, 3);
    const kind = () => db.prepare('SELECT device_type, browser FROM activations').get();
    await s.recordDeviceKind('l', ID, 'ipad', 'safari');
    expect(kind()).toEqual({ device_type: 'ipad', browser: 'safari' });
    await s.recordDeviceKind('l', ID, null, null);
    expect(kind()).toEqual({ device_type: null, browser: null });
  });
});
