// District member licenses (plan district_member): one clinician's key in an organization's seat pool. The license server
// checks the organization on every activation and refresh. Also the per-address request limit.
import { describe, expect, it, vi } from 'vitest';
import { handleLicenseRequest, OFFLINE_TOKEN_LIFETIME_MS, type LicenseEnv } from '../licensing/api';
import { sha256Hex } from '../licensing/crypto';
import type { D1Database, OrganizationRecord } from '../licensing/store';
import { importPublicKey, verifyLicenseToken } from '../../src/lib/licensing/token';
import { testServer } from './test-server';

const DAY = 24 * 60 * 60 * 1000;
const KEY = 'TM-ABCD-EFGH-JKMN-PQRS';
const ORG = 'org-1';

async function districtServer(org: Partial<OrganizationRecord> = {}, orgId: string | null = ORG) {
  const s = await testServer();
  const now = s.clock.now;
  s.store.organizations.set(ORG, { status: 'active', term_end: now + 100 * DAY, ...org });
  await s.store.insert({
    id: 'member-1', key_hash: await sha256Hex(KEY), plan: 'district_member', status: 'active', expires_at: now + 365 * DAY,
    max_devices: 3, note: null, stripe_customer_id: null, stripe_subscription_id: null, stripe_checkout_session_id: null,
    created_at: now, updated_at: now, org_id: orgId,
  });
  const activate = (deviceId = 'device-0001') => s.call('activate', { key: KEY, deviceId });
  const payload = async (token: unknown) => verifyLicenseToken(token as string, await importPublicKey(s.publicJwk));
  return { ...s, activate, payload };
}

describe('district member licenses', () => {
  it('activate on 3 devices, with a token that ends no later than the term', async () => {
    const s = await districtServer();
    const first = await s.activate();
    expect(first.status).toBe(200);
    expect(await s.payload(first.json.token)).toMatchObject({ plan: 'district_member', exp: s.clock.now + 100 * DAY });
    expect((await s.activate('device-0002')).status).toBe(200);
    expect((await s.activate('device-0003')).status).toBe(200);
    expect(await s.activate('device-0004')).toMatchObject({ status: 409, json: { error: 'device_limit' } });
  });

  it('check in again within the offline limit when the term is further off or has no end', async () => {
    for (const term_end of [Date.UTC(2030, 0, 1), null]) {
      const s = await districtServer({ term_end });
      expect((await s.payload((await s.activate()).json.token))?.exp).toBe(s.clock.now + OFFLINE_TOKEN_LIFETIME_MS);
    }
  });

  it('are refused while the organization is suspended or closed, and work again once it is active', async () => {
    const s = await districtServer();
    expect((await s.activate()).status).toBe(200);
    for (const status of ['suspended', 'closed'] as const) {
      s.store.organizations.set(ORG, { status, term_end: null });
      expect(await s.activate()).toMatchObject({ status: 403, json: { error: 'org_inactive' } });
      expect((await s.activate('device-0002')).json.error).toBe('org_inactive');
    }
    expect(await s.store.activations('member-1')).toEqual(['device-0001']);
    s.store.organizations.set(ORG, { status: 'active', term_end: null });
    expect((await s.activate()).status).toBe(200);
  });

  it('shorten to a term end moved earlier, and take no new device once it has passed', async () => {
    const s = await districtServer();
    await s.activate();
    const ended = s.clock.now - DAY;
    s.store.organizations.set(ORG, { status: 'active', term_end: ended });
    expect((await s.payload((await s.activate()).json.token))?.exp).toBe(ended);
    expect((await s.activate('device-0002')).json.error).toBe('expired');
  });

  it('are refused as revoked first, whatever the organization says', async () => {
    const s = await districtServer({ status: 'closed' });
    await s.store.update('member-1', { status: 'revoked' }, s.clock.now);
    expect((await s.activate()).json.error).toBe('revoked');
  });

  it('are refused when their organization is missing', async () => {
    for (const orgId of [null, 'org-gone']) {
      expect((await (await districtServer({}, orgId)).activate()).json.error).toBe('org_inactive');
    }
  });

  it('are not issued by admin/issue, and other plans never look an organization up', async () => {
    const s = await testServer();
    expect(await s.issue({ plan: 'district_member' })).toMatchObject({ status: 400, json: { error: 'bad_plan' } });
    s.store.findOrganization = async () => { throw new Error('no such table: organizations'); };
    const { json } = await s.issue({ plan: 'site' });
    expect((await s.call('activate', { key: json.key, deviceId: 'device-0001' })).status).toBe(200);
  });
});

describe('request limit', () => {
  const request = (path: string) => new Request(`https://app.test/api/license/${path}`, {
    method: 'POST', body: '{}', headers: { 'cf-connecting-ip': '203.0.113.7' },
  });
  const env = (limit: (o: { key: string }) => Promise<{ success: boolean }>): LicenseEnv => ({
    LICENSING_ENABLED: 'true', LICENSE_DB: {} as D1Database, LICENSE_SIGNING_KEY: '{}', LICENSE_LIMITER: { limit },
  });

  it('answers 429 over the limit, counted per address', async () => {
    const limit = vi.fn(async () => ({ success: false }));
    for (const path of ['activate', 'checkout-key']) {
      const response = await handleLicenseRequest(request(path), env(limit));
      expect(response.status).toBe(429);
      expect(response.headers.get('Retry-After')).toBe('60');
    }
    expect(limit).toHaveBeenCalledWith({ key: '203.0.113.7' });
  });

  it('never limits the Stripe webhook', async () => {
    const limit = vi.fn(async () => ({ success: false }));
    expect((await handleLicenseRequest(request('stripe-webhook'), env(limit))).status).not.toBe(429);
    expect(limit).not.toHaveBeenCalled();
  });

  it('lets requests through under the limit, and when the limiter fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const limit of [async () => ({ success: true }), async () => { throw new Error('down'); }]) {
      expect((await handleLicenseRequest(request('activate'), env(limit))).status).toBe(400); // the empty body
    }
    log.mockRestore();
  });
});
