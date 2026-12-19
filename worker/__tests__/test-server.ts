// A license server for tests: an in-memory store, a fresh signing key and a clock the test controls.
import { handleLicenseRoute, type LicenseEnv } from '../licensing/api';
import { MemoryLicenseStore } from './memory-store';
import { hmacSha256Hex } from '../licensing/crypto';

export const ADMIN_TOKEN = 'admin-token-for-tests-0123456789abcdef';

export async function testServer(env: Partial<LicenseEnv> = {}) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const store = new MemoryLicenseStore();
  const clock = { now: Date.UTC(2027, 0, 15) };
  const fullEnv: LicenseEnv = {
    LICENSING_ENABLED: 'true',
    LICENSE_SIGNING_KEY: JSON.stringify(privateJwk),
    LICENSE_KEY_SECRET: 'key-secret-for-tests',
    STRIPE_WEBHOOK_SECRET: 'whsec_test_secret',
    ADMIN_TOKEN,
    ...env,
  };
  const server = { store, env: fullEnv, now: () => clock.now };
  const call = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
    const response = await handleLicenseRoute(
      new Request(`https://app.test/api/license/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
      server,
    );
    return { status: response.status, json: (await response.json()) as Record<string, unknown> };
  };
  const issue = async (body: Record<string, unknown>) => call('admin/issue', body, { Authorization: `Bearer ${ADMIN_TOKEN}` });
  /** A fetch that sends the app's requests to this server, recording each request body. */
  const requests: { url: string; body: unknown }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body ?? '{}'));
    requests.push({ url, body });
    const response = await call(url.replace(/^\/api\/license\//, ''), body);
    return new Response(JSON.stringify(response.json), { status: response.status });
  }) as typeof fetch;
  /** Delivers a Stripe event, signed as Stripe would sign it. */
  const stripe = async (event: Record<string, unknown>) => {
    const body = JSON.stringify(event);
    const t = Math.floor(clock.now / 1000);
    const sig = await hmacSha256Hex(fullEnv.STRIPE_WEBHOOK_SECRET!, `${t}.${body}`);
    return call('stripe-webhook', body, { 'Stripe-Signature': `t=${t},v1=${sig}` });
  };
  return { store, clock, env: fullEnv, publicJwk, call, issue, stripe, fetchImpl, requests };
}
