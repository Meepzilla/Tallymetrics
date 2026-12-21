import { describe, expect, it } from 'vitest';
import { CHECKOUT_KEY_WINDOW_MS, handleLicenseRequest, OFFLINE_TOKEN_LIFETIME_MS } from '../licensing/api';
import { hmacSha256Hex } from '../licensing/crypto';
import { importPublicKey, verifyLicenseToken } from '../../src/lib/licensing/token';
import { testServer } from './test-server';

const DAY = 24 * 60 * 60 * 1000;
const DEVICE = 'device-aaaa-1111';

describe('license server switched off', () => {
  it('answers 404 for every route and reads nothing', async () => {
    for (const env of [{}, { LICENSING_ENABLED: 'false' }, { LICENSING_ENABLED: 'true' }]) {
      const response = await handleLicenseRequest(
        new Request('https://app.test/api/license/activate', { method: 'POST', body: '{}' }),
        env,
      );
      expect(response.status).toBe(404);
    }
  });
});

describe('activation', () => {
  it('gives a token signed for this device, valid until the offline limit for a lifetime license', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'lifetime' });
    const { status, json } = await s.call('activate', { key: issued.key, deviceId: DEVICE, appVersion: '5.14.0' });
    expect(status).toBe(200);
    const payload = await verifyLicenseToken(json.token as string, await importPublicKey(s.publicJwk));
    expect(payload).toMatchObject({ plan: 'lifetime', dev: DEVICE, iat: s.clock.now, exp: s.clock.now + OFFLINE_TOKEN_LIFETIME_MS });
  });

  it('accepts the key typed loosely', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'developer' });
    const loose = (issued.key as string).toLowerCase().replace(/-/g, ' ');
    expect((await s.call('activate', { key: loose, deviceId: DEVICE })).status).toBe(200);
  });

  it('caps a developer code\'s token at the code\'s own end date', async () => {
    const s = await testServer();
    const end = s.clock.now + 10 * DAY;
    const { json: issued } = await s.issue({ plan: 'developer', expiresAt: end });
    const { json } = await s.call('activate', { key: issued.key, deviceId: DEVICE });
    const payload = await verifyLicenseToken(json.token as string, await importPublicKey(s.publicJwk));
    expect(payload?.exp).toBe(end);
  });

  it('refuses unknown, malformed and revoked keys', async () => {
    const s = await testServer();
    expect((await s.call('activate', { key: 'TM-0000-0000-0000-0000', deviceId: DEVICE })).json.error).toBe('unknown_key');
    expect((await s.call('activate', { key: 'nope', deviceId: DEVICE })).json.error).toBe('bad_format');
    const { json: issued } = await s.issue({ plan: 'lifetime' });
    await s.call('admin/revoke', { key: issued.key }, { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` });
    const revoked = await s.call('activate', { key: issued.key, deviceId: DEVICE });
    expect(revoked).toMatchObject({ status: 403, json: { error: 'revoked' } });
  });

  it('refuses a license on a plan the app doesn\'t know, instead of signing a token the app would discard', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'lifetime' });
    const record = [...s.store.licenses.values()][0];
    s.store.licenses.set(record.id, { ...record, plan: 'school' as never });
    expect(await s.call('activate', { key: issued.key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'bad_plan' } });
    expect(await s.store.activations(record.id)).toEqual([]);
  });

  it('refuses a device ID that isn\'t one', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'lifetime' });
    expect((await s.call('activate', { key: issued.key, deviceId: 'x' })).status).toBe(400);
    expect((await s.call('activate', { key: issued.key, deviceId: '<script>alert(1)</script>' })).status).toBe(400);
  });

  it('allows the license\'s number of devices, reactivation on one already counted, and frees a slot on deactivate', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'lifetime', maxDevices: 2 });
    const key = issued.key;
    expect((await s.call('activate', { key, deviceId: 'device-0001' })).status).toBe(200);
    expect((await s.call('activate', { key, deviceId: 'device-0002' })).status).toBe(200);
    expect((await s.call('activate', { key, deviceId: 'device-0001' })).status).toBe(200);
    expect((await s.call('activate', { key, deviceId: 'device-0003' })).json.error).toBe('device_limit');
    expect((await s.call('deactivate', { key, deviceId: 'device-0002' })).status).toBe(200);
    expect((await s.call('activate', { key, deviceId: 'device-0003' })).status).toBe(200);
  });

  it('refuses a new device on a key that has ended, and still refreshes a device already counted', async () => {
    const s = await testServer();
    const end = s.clock.now + 10 * DAY;
    const { json: issued } = await s.issue({ plan: 'yearly', expiresAt: end });
    expect((await s.call('activate', { key: issued.key, deviceId: 'device-known' })).status).toBe(200);
    s.clock.now = end + DAY;
    const refused = await s.call('activate', { key: issued.key, deviceId: 'device-new1' });
    expect(refused).toMatchObject({ status: 403, json: { error: 'expired' } });
    const [license] = [...s.store.licenses.values()];
    expect(await s.store.activations(license.id)).toEqual(['device-known']);
    const known = await s.call('activate', { key: issued.key, deviceId: 'device-known' });
    expect(known.status).toBe(200);
    const payload = await verifyLicenseToken(known.json.token as string, await importPublicKey(s.publicJwk));
    expect(payload?.exp).toBe(end);
  });

  it('refuses a new device on a cancelled license past its end', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'yearly', expiresAt: s.clock.now + 300 * DAY });
    const [license] = [...s.store.licenses.values()];
    await s.store.update(license.id, { status: 'cancelled', expires_at: s.clock.now - 1 }, s.clock.now);
    expect((await s.call('activate', { key: issued.key, deviceId: 'device-new1' })).json.error).toBe('expired');
  });

  it('never passes the device limit with activations sent at the same time', async () => {
    const s = await testServer();
    const { json: issued } = await s.issue({ plan: 'lifetime', maxDevices: 2 });
    // Hold every request at the license lookup until all six have reached it, so they reach the limit check together.
    const lookup = s.store.findByKeyHash.bind(s.store);
    let waiting = 0;
    let release!: () => void;
    const allArrived = new Promise<void>(resolve => { release = resolve; });
    s.store.findByKeyHash = async (hash: string) => {
      if (++waiting === 6) release();
      await allArrived;
      return lookup(hash);
    };
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => s.call('activate', { key: issued.key, deviceId: `device-par${i}` })),
    );
    expect(results.filter(r => r.status === 200)).toHaveLength(2);
    expect(results.filter(r => r.json.error === 'device_limit')).toHaveLength(4);
    const [license] = [...s.store.licenses.values()];
    expect(await s.store.activations(license.id)).toHaveLength(2);
  });

  it('answers deactivate the same way for keys that don\'t exist', async () => {
    const s = await testServer();
    expect(await s.call('deactivate', { key: 'TM-0000-0000-0000-0000', deviceId: DEVICE })).toEqual({ status: 200, json: { ok: true } });
  });

  it('accepts only POST, and only bodies up to 64 KB', async () => {
    const s = await testServer();
    expect((await s.call('activate', 'x'.repeat(70 * 1024))).status).toBe(413);
    expect((await s.call('activate', 'not json')).status).toBe(400);
  });
});

describe('admin routes', () => {
  it('issue district site licenses with their seats as the device cap, default to 5 devices, and refuse a school plan', async () => {
    const s = await testServer();
    expect((await s.issue({ plan: 'school', maxDevices: 12 })).json).toMatchObject({ error: 'bad_plan' });
    expect((await s.issue({ plan: 'site', maxDevices: 140 })).json).toMatchObject({ plan: 'site', maxDevices: 140 });
    expect((await s.issue({ plan: 'lifetime' })).json).toMatchObject({ plan: 'lifetime', maxDevices: 5 });
  });

  it('are hidden (404) without the admin token, or with a short one set', async () => {
    const s = await testServer();
    expect((await s.call('admin/issue', { plan: 'developer' })).status).toBe(404);
    expect((await s.call('admin/issue', { plan: 'developer' }, { Authorization: 'Bearer wrong' })).status).toBe(404);
    const weak = await testServer({ ADMIN_TOKEN: 'short' });
    expect((await weak.call('admin/issue', { plan: 'developer' }, { Authorization: 'Bearer short' })).status).toBe(404);
  });

  it('issue developer codes, keeping only the key\'s hash', async () => {
    const s = await testServer();
    const { status, json } = await s.issue({ plan: 'developer', maxDevices: 5, note: 'QA iPad' });
    expect(status).toBe(200);
    expect(json.key).toMatch(/^TM-/);
    const [record] = [...s.store.licenses.values()];
    expect(record).toMatchObject({ plan: 'developer', max_devices: 5, note: 'QA iPad', expires_at: null });
    expect(JSON.stringify(record)).not.toContain(json.key as string);
  });

  it('refuse bad plans, dates and device counts, and a subscription with no end', async () => {
    const s = await testServer();
    expect((await s.issue({ plan: 'free' })).json.error).toBe('bad_plan');
    expect((await s.issue({ plan: 'developer', expiresAt: 'soon' })).json.error).toBe('bad_expiry');
    expect((await s.issue({ plan: 'site', maxDevices: 0 })).json.error).toBe('bad_max_devices');
    expect((await s.issue({ plan: 'monthly' })).json.error).toBe('subscription_needs_expiry');
  });
});

async function stripeCall(s: Awaited<ReturnType<typeof testServer>>, event: Record<string, unknown>, opts: { secret?: string; at?: number } = {}) {
  const body = JSON.stringify(event);
  const t = Math.floor((opts.at ?? s.clock.now) / 1000);
  const sig = await hmacSha256Hex(opts.secret ?? s.env.STRIPE_WEBHOOK_SECRET!, `${t}.${body}`);
  return s.call('stripe-webhook', body, { 'Stripe-Signature': `t=${t},v1=${sig}` });
}

const checkout = (id: string, plan: string, extra: Record<string, unknown> = {}) => ({
  id: `evt_${id}`,
  type: 'checkout.session.completed',
  data: { object: { id: `cs_${id}`, payment_status: 'paid', metadata: { plan }, customer: 'cus_1', ...extra } },
});

describe('Stripe webhook', () => {
  it('refuses a bad, missing or stale signature', async () => {
    const s = await testServer();
    expect((await stripeCall(s, checkout('a', 'yearly'), { secret: 'whsec_wrong' })).status).toBe(400);
    expect((await stripeCall(s, checkout('a', 'yearly'), { at: s.clock.now - 10 * 60 * 1000 })).status).toBe(400);
    expect((await s.call('stripe-webhook', JSON.stringify(checkout('a', 'yearly')))).status).toBe(400);
    expect(s.store.licenses.size).toBe(0);
  });

  it('creates a license on checkout, whose key the buyer can fetch, once', async () => {
    const s = await testServer();
    expect((await s.call('checkout-key', { sessionId: 'cs_year' })).json.error).toBe('pending');
    await stripeCall(s, checkout('year', 'yearly', { subscription: 'sub_y' }));
    await stripeCall(s, checkout('year', 'yearly', { subscription: 'sub_y' }));
    expect(s.store.licenses.size).toBe(1);
    expect([...s.store.licenses.values()][0]).toMatchObject({ plan: 'yearly', max_devices: 5 });
    const { json } = await s.call('checkout-key', { sessionId: 'cs_year' });
    expect((await s.call('activate', { key: json.key, deviceId: DEVICE })).status).toBe(200);
  });

  it('gives the checkout\'s key for a day only, then only through the admin route', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('win', 'yearly', { subscription: 'sub_w' }));
    const created = s.clock.now;
    s.clock.now = created + CHECKOUT_KEY_WINDOW_MS;
    const within = await s.call('checkout-key', { sessionId: 'cs_win' });
    expect(within.status).toBe(200);
    s.clock.now = created + CHECKOUT_KEY_WINDOW_MS + 1;
    expect(await s.call('checkout-key', { sessionId: 'cs_win' })).toEqual({ status: 410, json: { error: 'expired' } });
    const admin = { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` };
    expect((await s.call('admin/checkout-key', { sessionId: 'cs_win' }, admin)).json).toEqual({ key: within.json.key });
    expect((await s.call('admin/checkout-key', { sessionId: 'cs_win' })).status).toBe(404);
    expect((await s.call('admin/checkout-key', { sessionId: 'cs_none' }, admin)).status).toBe(404);
  });

  it('never sells lifetime or district through checkout', async () => {
    const s = await testServer();
    for (const plan of ['lifetime', 'school', 'site', 'developer']) await stripeCall(s, checkout(`x${plan}`, plan));
    expect(s.store.licenses.size).toBe(0);
  });

  it('ignores an unpaid checkout or one with no plan', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('u', 'yearly', { payment_status: 'unpaid' }));
    await stripeCall(s, { ...checkout('n', 'yearly'), data: { object: { id: 'cs_n', payment_status: 'paid' } } });
    expect(s.store.licenses.size).toBe(0);
  });

  it('runs a subscription to the paid period, renews it, then ends it when cancelled', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('sub', 'monthly', { subscription: 'sub_1' }));
    const [license] = [...s.store.licenses.values()];
    expect(license.expires_at).toBe(s.clock.now + 35 * DAY);

    const periodEnd = Math.floor((s.clock.now + 30 * DAY) / 1000);
    // Newer Stripe API versions keep the period end on the subscription's items.
    await stripeCall(s, { id: 'evt_u1', type: 'customer.subscription.updated', data: { object: { id: 'sub_1', status: 'active', items: { data: [{ current_period_end: periodEnd }] } } } });
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(periodEnd * 1000);

    const { json } = await s.call('checkout-key', { sessionId: 'cs_sub' });
    const activated = await s.call('activate', { key: json.key, deviceId: DEVICE });
    const payload = await verifyLicenseToken(activated.json.token as string, await importPublicKey(s.publicJwk));
    expect(payload?.exp).toBe(periodEnd * 1000);

    const endedAt = Math.floor((s.clock.now + 5 * DAY) / 1000);
    await stripeCall(s, { id: 'evt_d1', type: 'customer.subscription.deleted', data: { object: { id: 'sub_1', status: 'canceled', ended_at: endedAt } } });
    expect(s.store.licenses.get(license.id)).toMatchObject({ status: 'cancelled', expires_at: endedAt * 1000 });
  });

  it('does not extend a paused subscription, and extends it again once resumed', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('pz', 'monthly', { subscription: 'sub_p' }));
    const [license] = [...s.store.licenses.values()];
    const paidEnd = Math.floor((s.clock.now + 30 * DAY) / 1000);
    const sub = (id: string, extra: Record<string, unknown>) =>
      ({ id, type: 'customer.subscription.updated', data: { object: { id: 'sub_p', status: 'active', ...extra } } });

    // Paused in the customer portal: the status stays "active" and Stripe moves the period on without charging.
    let r = await stripeCall(s, sub('evt_p1', { pause_collection: { behavior: 'void' }, current_period_end: paidEnd }));
    expect(r.json.note).toBe('paused');
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(paidEnd * 1000);
    await stripeCall(s, sub('evt_p2', { pause_collection: { behavior: 'void' }, current_period_end: paidEnd + 30 * 86400 }));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(paidEnd * 1000);
    // Stripe's own "paused" status (a trial that ended without a card) is not extended either.
    await stripeCall(s, sub('evt_p3', { status: 'paused', current_period_end: paidEnd + 60 * 86400 }));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(paidEnd * 1000);

    // Resumed and paid: the new period counts again.
    const resumedEnd = paidEnd + 90 * 86400;
    r = await stripeCall(s, sub('evt_p4', { pause_collection: null, current_period_end: resumedEnd }));
    expect(r.json.note).toBe('period updated');
    expect(s.store.licenses.get(license.id)).toMatchObject({ status: 'active', expires_at: resumedEnd * 1000 });
  });

  it('does not extend a subscription whose renewal failed (past_due), and extends it once paid', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('pd', 'yearly', { subscription: 'sub_pd' }));
    const [license] = [...s.store.licenses.values()];
    const paidEnd = Math.floor((s.clock.now + 10 * DAY) / 1000);
    const sub = (id: string, status: string, end: number) =>
      ({ id, type: 'customer.subscription.updated', data: { object: { id: 'sub_pd', status, current_period_end: end } } });
    await stripeCall(s, sub('evt_pd0', 'active', paidEnd));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(paidEnd * 1000);

    // The renewal charge failed: Stripe has already moved the period on a year.
    const nextEnd = paidEnd + 365 * 86400;
    const r = await stripeCall(s, sub('evt_pd1', 'past_due', nextEnd));
    expect(r.json.handled).toBe(true);
    expect(s.store.licenses.get(license.id)).toMatchObject({ status: 'active', expires_at: paidEnd * 1000 });
    await stripeCall(s, sub('evt_pd2', 'incomplete', nextEnd));
    await stripeCall(s, sub('evt_pd3', 'some_future_status', nextEnd));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(paidEnd * 1000);

    // The retry succeeded: the same period now counts.
    expect((await stripeCall(s, sub('evt_pd4', 'active', nextEnd))).json.note).toBe('period updated');
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(nextEnd * 1000);
    // A trialing subscription extends too.
    await stripeCall(s, sub('evt_pd5', 'trialing', nextEnd + 86400));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe((nextEnd + 86400) * 1000);
  });

  it('does not revive a cancelled license when an older event arrives after the deletion', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('oo', 'yearly', { subscription: 'sub_oo' }));
    const [license] = [...s.store.licenses.values()];
    const endedAt = Math.floor(Date.UTC(2027, 0, 1) / 1000);
    const deleted = (id: string, ended: number) =>
      ({ id, type: 'customer.subscription.deleted', data: { object: { id: 'sub_oo', status: 'canceled', ended_at: ended } } });
    await stripeCall(s, deleted('evt_oo1', endedAt));
    expect(s.store.licenses.get(license.id)).toMatchObject({ status: 'cancelled', expires_at: endedAt * 1000 });

    const late = await stripeCall(s, {
      id: 'evt_oo0', type: 'customer.subscription.updated',
      data: { object: { id: 'sub_oo', status: 'active', current_period_end: Math.floor(Date.UTC(2028, 0, 1) / 1000) } },
    });
    expect(late.json).toMatchObject({ handled: true, note: 'license is cancelled' });
    expect(s.store.licenses.get(license.id)).toMatchObject({ status: 'cancelled', expires_at: endedAt * 1000 });

    // A second deletion can shorten it, never lengthen it.
    await stripeCall(s, deleted('evt_oo2', endedAt + 30 * 86400));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(endedAt * 1000);
    await stripeCall(s, deleted('evt_oo3', endedAt - 86400));
    expect(s.store.licenses.get(license.id)?.expires_at).toBe((endedAt - 86400) * 1000);
  });

  it('revokes a bought license by its Stripe subscription or checkout ID, for a refund', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('r1', 'yearly', { subscription: 'sub_r1' }));
    await stripeCall(s, checkout('r2', 'monthly', { subscription: 'sub_r2' }));
    const admin = { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` };
    expect((await s.call('admin/revoke', { subscriptionId: 'sub_r1' }, admin)).json).toMatchObject({ ok: true });
    expect((await s.call('admin/revoke', { checkoutSessionId: 'cs_r2' }, admin)).json).toMatchObject({ ok: true });
    expect([...s.store.licenses.values()].map(l => l.status)).toEqual(['revoked', 'revoked']);
    expect((await s.call('admin/revoke', { subscriptionId: 'sub_nope' }, admin)).status).toBe(404);
    expect((await s.call('admin/revoke', { subscriptionId: 'not an id' }, admin)).status).toBe(400);
    // Not without the admin token.
    expect((await s.call('admin/revoke', { subscriptionId: 'sub_r1' })).status).toBe(404);
  });

  it('has Stripe retry a subscription event that arrives before its checkout, so a cancellation is not lost', async () => {
    const s = await testServer();
    const endedAt = Math.floor((s.clock.now + 60_000) / 1000);
    const deleted = {
      id: 'evt_early_del', type: 'customer.subscription.deleted', created: Math.floor(s.clock.now / 1000),
      data: { object: { id: 'sub_early', status: 'canceled', ended_at: endedAt } },
    };
    // Before the checkout: not acknowledged (Stripe redelivers anything but a 2xx) and not recorded as handled.
    const early = await stripeCall(s, deleted);
    expect(early.status).toBeGreaterThanOrEqual(400);
    expect(early.json).toMatchObject({ handled: false });
    expect(s.store.events.has('evt_early_del')).toBe(false);

    await stripeCall(s, checkout('early', 'yearly', { subscription: 'sub_early' }));
    expect([...s.store.licenses.values()][0]).toMatchObject({ status: 'active' });
    // Stripe's retry, once the checkout has made the license, cancels it.
    s.clock.now += 60 * 60 * 1000;
    const retried = await stripeCall(s, deleted);
    expect(retried).toMatchObject({ status: 200, json: { handled: true, note: 'cancelled' } });
    expect([...s.store.licenses.values()][0]).toMatchObject({ status: 'cancelled', expires_at: endedAt * 1000 });
  });

  it('stops asking Stripe to retry a subscription event once no checkout has come for a day', async () => {
    const s = await testServer();
    const event = {
      id: 'evt_stale', type: 'customer.subscription.deleted', created: Math.floor((s.clock.now - 2 * DAY) / 1000),
      data: { object: { id: 'sub_other', status: 'canceled' } },
    };
    const r = await stripeCall(s, event);
    expect(r).toMatchObject({ status: 200, json: { handled: false } });
  });

  it('records only the events it applied', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('unpaid', 'yearly', { payment_status: 'unpaid' }));
    expect(s.store.events.has('evt_unpaid')).toBe(false);
    await stripeCall(s, checkout('paid', 'yearly'));
    expect(s.store.events.has('evt_paid')).toBe(true);
  });

  it('answers a checkout delivered twice at the same moment once with a license, and once as already created', async () => {
    const s = await testServer();
    // Hold both deliveries at the checkout lookup until both have reached it, so both find no license yet.
    const lookup = s.store.findByStripe.bind(s.store);
    let waiting = 0;
    let release!: () => void;
    const bothArrived = new Promise<void>(resolve => { release = resolve; });
    s.store.findByStripe = async (field, value) => {
      if (field === 'stripe_checkout_session_id' && waiting < 2) {
        if (++waiting === 2) release();
        await bothArrived;
      }
      return lookup(field, value);
    };
    const event = checkout('twice', 'yearly', { subscription: 'sub_twice' });
    const results = await Promise.all([stripeCall(s, event), stripeCall(s, { ...event, id: 'evt_twice_2' })]);
    expect(results.map(r => r.status)).toEqual([200, 200]);
    expect(results.map(r => r.json.note).sort()).toEqual(['already created', 'created yearly license']);
    expect(s.store.licenses.size).toBe(1);
  });

  it('does not give a revoked license\'s key through the checkout ID, but still through the admin route', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('rv', 'yearly', { subscription: 'sub_rv' }));
    const admin = { Authorization: `Bearer ${s.env.ADMIN_TOKEN}` };
    await s.call('admin/revoke', { checkoutSessionId: 'cs_rv' }, admin);
    expect(await s.call('checkout-key', { sessionId: 'cs_rv' })).toEqual({ status: 410, json: { error: 'revoked' } });
    expect((await s.call('admin/checkout-key', { sessionId: 'cs_rv' }, admin)).json.key).toMatch(/^TM-/);
  });

  it('applies a retried event only once', async () => {
    const s = await testServer();
    await stripeCall(s, checkout('sub', 'yearly', { subscription: 'sub_2' }));
    const [license] = [...s.store.licenses.values()];
    const event = { id: 'evt_same', type: 'customer.subscription.updated', data: { object: { id: 'sub_2', status: 'active', current_period_end: 2_000_000_000 } } };
    expect((await stripeCall(s, event)).json.note).toBe('period updated');
    await s.store.update(license.id, { expires_at: 1 }, s.clock.now);
    expect((await stripeCall(s, event)).json.note).toBe('duplicate');
    expect(s.store.licenses.get(license.id)?.expires_at).toBe(1);
  });
});

describe('district organizations', () => {
  const ORG = 'org-test-1';
  /** Puts a district_member license (as the admin app would issue it) and its organization in the store. */
  async function member(s: Awaited<ReturnType<typeof testServer>>, org: { status?: 'active' | 'suspended' | 'closed'; term_end?: number | null } = {}, license: Record<string, unknown> = {}) {
    const { json: issued } = await s.issue({ plan: 'lifetime' });
    const row = [...s.store.licenses.values()].find(l => l.plan === 'lifetime')!;
    s.store.licenses.set(row.id, { ...row, plan: 'district_member', max_devices: 3, org_id: ORG, ...license });
    s.store.organizations.set(ORG, { id: ORG, status: org.status ?? 'active', term_end: org.term_end === undefined ? null : org.term_end });
    return { key: issued.key as string, id: row.id };
  }
  const revokeIndividually = (s: Awaited<ReturnType<typeof testServer>>, id: string) =>
    s.store.update(id, { status: 'revoked' }, s.clock.now);

  it('issues a token for a member of an active organization, with plan district_member', async () => {
    const s = await testServer();
    const { key } = await member(s);
    const { status, json } = await s.call('activate', { key, deviceId: DEVICE });
    expect(status).toBe(200);
    const payload = await verifyLicenseToken(json.token as string, await importPublicKey(s.publicJwk));
    expect(payload).toMatchObject({ plan: 'district_member', dev: DEVICE });
  });

  it('refuses the work route for district_member through admin/issue (admin app only)', async () => {
    const s = await testServer();
    expect((await s.issue({ plan: 'district_member' })).json.error).toBe('bad_plan');
  });

  it('suspending or closing the organization fails verify and refresh like a revoked license', async () => {
    for (const status of ['suspended', 'closed'] as const) {
      const s = await testServer();
      const { key } = await member(s);
      expect((await s.call('activate', { key, deviceId: DEVICE })).status).toBe(200); // verify
      s.store.organizations.set(ORG, { id: ORG, status, term_end: null });
      const refresh = await s.call('activate', { key, deviceId: DEVICE }); // refresh is the same route
      expect(refresh).toMatchObject({ status: 403, json: { error: 'revoked' } });
      const other = await s.call('activate', { key, deviceId: 'device-bbbb-2222' });
      expect(other).toMatchObject({ status: 403, json: { error: 'revoked' } });
    }
  });

  it('fails the same way when the organization is missing', async () => {
    const s = await testServer();
    const { key } = await member(s);
    s.store.organizations.delete(ORG);
    expect(await s.call('activate', { key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'revoked' } });
  });

  it('reactivating the organization restores a member that is not individually revoked', async () => {
    const s = await testServer();
    const { key } = await member(s);
    s.store.organizations.set(ORG, { id: ORG, status: 'suspended', term_end: null });
    expect((await s.call('activate', { key, deviceId: DEVICE })).status).toBe(403);
    s.store.organizations.set(ORG, { id: ORG, status: 'active', term_end: null });
    expect((await s.call('activate', { key, deviceId: DEVICE })).status).toBe(200);
  });

  it('reactivating the organization does not revive an individually revoked member', async () => {
    const s = await testServer();
    const { key, id } = await member(s);
    await revokeIndividually(s, id);
    expect(await s.call('activate', { key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'revoked' } });
    s.store.organizations.set(ORG, { id: ORG, status: 'suspended', term_end: null });
    s.store.organizations.set(ORG, { id: ORG, status: 'active', term_end: null });
    expect(await s.call('activate', { key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'revoked' } });
  });

  it('a term_end earlier than the license expiry cuts access, even for a token already issued', async () => {
    const s = await testServer();
    const { key } = await member(s, { term_end: s.clock.now + 30 * DAY }, { expires_at: s.clock.now + 365 * DAY });
    const first = await s.call('activate', { key, deviceId: DEVICE });
    expect(first.status).toBe(200);
    const payload = await verifyLicenseToken(first.json.token as string, await importPublicKey(s.publicJwk));
    expect(payload?.exp).toBe(s.clock.now + 30 * DAY); // the token never outlives the term
    s.clock.now += 31 * DAY; // past term_end, long before the license's own expiry
    expect(await s.call('activate', { key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'expired' } });
  });

  it('shortening the term below now cuts access at the next check-in', async () => {
    const s = await testServer();
    const { key } = await member(s, { term_end: s.clock.now + 200 * DAY }, { expires_at: s.clock.now + 365 * DAY });
    expect((await s.call('activate', { key, deviceId: DEVICE })).status).toBe(200);
    s.store.organizations.set(ORG, { id: ORG, status: 'active', term_end: s.clock.now - 1 });
    expect(await s.call('activate', { key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'expired' } });
  });

  it('a term_end later than the license expiry leaves access until the license expiry', async () => {
    const s = await testServer();
    const licenseEnd = s.clock.now + 30 * DAY;
    const { key } = await member(s, { term_end: s.clock.now + 365 * DAY }, { expires_at: licenseEnd });
    const ok = await s.call('activate', { key, deviceId: DEVICE });
    expect(ok.status).toBe(200);
    expect((await verifyLicenseToken(ok.json.token as string, await importPublicKey(s.publicJwk)))?.exp).toBe(licenseEnd);
    s.clock.now += 29 * DAY;
    expect((await s.call('activate', { key, deviceId: DEVICE })).status).toBe(200);
    s.clock.now += 2 * DAY; // past the license expiry, still inside the term
    expect(await s.call('activate', { key, deviceId: DEVICE })).toMatchObject({ status: 403, json: { error: 'expired' } });
  });

  it('a member with no license expiry follows the organization term_end', async () => {
    const s = await testServer();
    const { key } = await member(s, { term_end: s.clock.now + 10 * DAY });
    const { json } = await s.call('activate', { key, deviceId: DEVICE });
    expect((await verifyLicenseToken(json.token as string, await importPublicKey(s.publicJwk)))?.exp).toBe(s.clock.now + 10 * DAY);
  });

  it('leaves a license with org_id NULL exactly as before, whatever organizations exist', async () => {
    const s = await testServer();
    s.store.organizations.set(ORG, { id: ORG, status: 'suspended', term_end: 1 });
    const { json: issued } = await s.issue({ plan: 'lifetime' });
    const { status, json } = await s.call('activate', { key: issued.key, deviceId: DEVICE });
    expect(status).toBe(200);
    expect((await verifyLicenseToken(json.token as string, await importPublicKey(s.publicJwk)))?.exp).toBe(s.clock.now + OFFLINE_TOKEN_LIFETIME_MS);
  });

  it('enforces the row\'s max_devices: 3 for a district_member row, 5 for a solo row', async () => {
    const s = await testServer();
    const { key } = await member(s); // max_devices 3 on the row
    for (const d of ['device-0001', 'device-0002', 'device-0003']) expect((await s.call('activate', { key, deviceId: d })).status).toBe(200);
    expect((await s.call('activate', { key, deviceId: 'device-0004' })).json.error).toBe('device_limit');
    expect((await s.call('activate', { key, deviceId: 'device-0001' })).status).toBe(200); // already counted

    const { json: solo } = await s.issue({ plan: 'yearly', expiresAt: s.clock.now + 365 * DAY }); // default 5
    for (const d of ['device-1001', 'device-1002', 'device-1003', 'device-1004', 'device-1005']) {
      expect((await s.call('activate', { key: solo.key, deviceId: d })).status).toBe(200);
    }
    expect((await s.call('activate', { key: solo.key, deviceId: 'device-1006' })).json.error).toBe('device_limit');
  });
});
