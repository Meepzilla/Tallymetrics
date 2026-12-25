import { describe, expect, it } from 'vitest';
import { testServer } from './test-server';

// POST /api/license/trial-start: adds one to the number of free trials that started on a day.

describe('trial-start', () => {
  it('adds one to the day, and keeps nothing else that was sent', async () => {
    const s = await testServer(); // 2027-01-15
    expect(await s.call('trial-start', { startedOn: '2027-01-15', deviceId: 'device-0001', email: 'a@example.com' })).toEqual({ status: 200, json: { ok: true } });
    await s.call('trial-start', { startedOn: '2027-01-15' });
    expect([...s.store.trialStarts]).toEqual([['2027-01-15', 2]]);
    expect(s.store.licenses.size + s.store.devices.size + s.store.events.size).toBe(0);
  });

  it('accepts every day a running trial can have started on, wherever the device is', async () => {
    const s = await testServer();
    for (const startedOn of ['2027-01-16', '2026-11-16']) expect((await s.call('trial-start', { startedOn })).status).toBe(200);
    for (const startedOn of ['2027-01-17', '2026-11-15', '2026-02-30', '2027-1-15', '', null, 20270115, undefined]) {
      expect(await s.call('trial-start', { startedOn }), String(startedOn)).toEqual({ status: 400, json: { error: 'bad_request' } });
    }
    expect(s.store.trialStarts.size).toBe(2);
  });
});
