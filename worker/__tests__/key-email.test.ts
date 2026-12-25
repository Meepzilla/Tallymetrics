// The email that gives a buyer their key after an online purchase (worker/licensing/key-email.ts, stripe.ts).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REPLY_TO, keyEmailText } from '../licensing/key-email';
import { KEY_EMAIL_WINDOW_MS } from '../licensing/stripe';
import { D1LicenseStore } from '../licensing/store';
import { testServer } from './test-server';

const MAIL = { RESEND_API_KEY: 're_test', LICENSE_EMAIL_FROM: 'Tallymetrics <licenses@example.com>' };
const checkout = (delivery = '1', extra: Record<string, unknown> = {}) => ({
  id: `evt_${delivery}`,
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_a', payment_status: 'paid', metadata: { plan: 'yearly' }, customer: 'cus_1', subscription: 'sub_1', customer_details: { email: 'buyer@example.com' }, ...extra } },
});

function resend(...answers: (number | Error)[]) {
  const sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: { headers: Record<string, string>; body: string }) => {
    sent.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    const answer = answers[sent.length - 1] ?? 200;
    if (answer instanceof Error) throw answer;
    return new Response('{"message":"about buyer@example.com"}', { status: answer });
  });
  return sent;
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the key email', () => {
  it('goes to the buyer once, with the key that activates and how to use and cancel it', async () => {
    const s = await testServer(MAIL);
    const sent = resend();
    expect((await s.stripe(checkout())).json).toMatchObject({ received: true, note: 'created yearly license, key emailed' });
    const { json } = await s.call('checkout-key', { sessionId: 'cs_a' });
    expect(json.emailing).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe('https://api.resend.com/emails');
    expect(sent[0].headers).toMatchObject({ Authorization: 'Bearer re_test', 'Idempotency-Key': 'license-key/cs_a' });
    expect(sent[0].body).toMatchObject({ from: MAIL.LICENSE_EMAIL_FROM, to: ['buyer@example.com'], reply_to: REPLY_TO });
    for (const part of [json.key as string, 'Solo yearly', 'https://app.tallymetrics.app', 'renews automatically', '$219 every year', 'within 30 days', 'https://billing.stripe.com/']) expect(sent[0].body.text).toContain(part);
    expect([...s.store.licenses.values()][0].key_emailed_at).toBe(s.clock.now);
    // The same checkout in another event.
    await s.stripe(checkout('2'));
    expect(sent).toHaveLength(1);
  });

  it('is sent on Stripe\'s next delivery when it fails, and the license works meanwhile', async () => {
    const s = await testServer(MAIL);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sent = resend(new Error('offline'), 500, 429, 403, 200);
    for (let i = 0; i < 4; i++) {
      const reply = await s.stripe(checkout());
      expect(reply.status).toBe(409);
      expect((await s.call('checkout-key', { sessionId: 'cs_a' })).status).toBe(200);
    }
    expect((await s.stripe(checkout())).json).toMatchObject({ received: true, note: 'already created, key emailed' });
    expect(s.store.licenses.size).toBe(1);
    expect(sent).toHaveLength(5);
    expect(new Set(sent.map(m => JSON.stringify([m.headers, m.body]))).size).toBe(1);
    // Neither the address nor the key is logged or sent back to Stripe.
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/buyer@|TM-/);
  });

  it('is still sent later when two deliveries arrive at once and the email fails', async () => {
    const s = await testServer(MAIL);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const sent = resend(429, 409);
    // Both look for the license before either has made it.
    const find = s.store.findByStripe.bind(s.store);
    let early = 2;
    s.store.findByStripe = async (...args) => (early-- > 0 ? null : find(...args));
    expect((await Promise.all([s.stripe(checkout()), s.stripe(checkout())])).map(r => r.status)).toEqual([409, 409]);
    expect((await s.stripe(checkout())).json).toMatchObject({ received: true, note: 'already created, key emailed' });
    expect(s.store.licenses.size).toBe(1);
    expect(sent).toHaveLength(3);
  });

  it('isn\'t tried again for an address Resend finds invalid', async () => {
    const s = await testServer(MAIL);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const sent = resend(422);
    expect((await s.stripe(checkout())).status).toBe(200);
    expect((await s.stripe(checkout())).status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it('stops being tried after a day, and isn\'t sent for a license that has ended', async () => {
    const s = await testServer(MAIL);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const sent = resend(500, 500);
    await s.stripe(checkout());
    s.clock.now += KEY_EMAIL_WINDOW_MS + 1;
    expect((await s.stripe(checkout())).status).toBe(200);
    expect(sent).toHaveLength(1);

    const other = await testServer(MAIL);
    const again = resend(500);
    await other.stripe(checkout());
    await other.call('admin/revoke', { checkoutSessionId: 'cs_a' }, { Authorization: `Bearer ${other.env.ADMIN_TOKEN}` });
    expect((await other.stripe(checkout())).status).toBe(200);
    expect(again).toHaveLength(1);
  });

  it('is off without the secret or an address, and the purchase works as before', async () => {
    const sent = resend();
    const off = await testServer({ LICENSE_EMAIL_FROM: MAIL.LICENSE_EMAIL_FROM });
    expect((await off.stripe(checkout())).json.note).toBe('created yearly license');
    expect((await off.call('checkout-key', { sessionId: 'cs_a' })).json.emailing).toBe(false);
    const none = await testServer(MAIL);
    expect((await none.stripe(checkout('1', { customer_details: null }))).json.note).toBe('created yearly license');
    expect((await none.call('checkout-key', { sessionId: 'cs_a' })).json.emailing).toBe(false);
    expect(sent).toHaveLength(0);
  });

  it('still counts as sent when the database can\'t note it yet', async () => {
    const s = await testServer(MAIL);
    s.store.markKeyEmailed = async () => { throw new Error('no such column: key_emailed_at'); };
    const sent = resend();
    expect((await s.stripe(checkout())).status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it('names the monthly period for a monthly plan', () => {
    const text = keyEmailText({ key: 'TM-X', plan: 'monthly' });
    expect(text).toContain('$24 every month');
    expect(text).toContain('a month already started is not refunded');
  });

  it('0006-key-emailed.sql gives the column of schema.sql, which the store writes', async () => {
    const read = (f: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../licensing', f), 'utf8');
    const db = new DatabaseSync(':memory:');
    db.exec(read('schema.sql').replace(/,\n  -- When the key was last emailed[^\n]*\n  key_emailed_at INTEGER/, ''));
    const store = new D1LicenseStore({ prepare: (sql: string) => ({ bind: (...args: never[]) => ({ run: async () => { db.prepare(sql).run(...args); return {}; } }) }) } as never);
    await expect(store.markKeyEmailed('l', 5)).rejects.toThrow(/no such column/);
    db.exec(read('migrations/0006-key-emailed.sql'));
    const fresh = new DatabaseSync(':memory:');
    fresh.exec(read('schema.sql'));
    const columns = (d: DatabaseSync) => d.prepare("SELECT name, type FROM pragma_table_info('licenses')").all();
    expect(columns(db)).toEqual(columns(fresh));
    db.exec("INSERT INTO licenses (id, key_hash, plan, created_at, updated_at) VALUES ('l', 'h', 'yearly', 1, 1)");
    await store.markKeyEmailed('l', 5);
    expect(db.prepare('SELECT key_emailed_at FROM licenses').get()).toEqual({ key_emailed_at: 5 });
  });
});
