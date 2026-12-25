import { describe, expect, it } from 'vitest';
import worker from '../../../worker/index.js';

// The Cloudflare Worker in front of the static app (worker/index.js): plain HTTP is redirected to HTTPS, HTTPS
// requests are handed to the static files unchanged.
const assets = { fetch: async (request: Request) => new Response(`asset ${new URL(request.url).pathname}`) };

describe('HTTPS redirect worker', () => {
  it('redirects an HTTP request to the same address over HTTPS, keeping the path and query', async () => {
    const res = await worker.fetch(new Request('http://ascended.example/dashboard/?studentId=s1'), { ASSETS: assets });
    expect(res.status).toBe(308);
    expect(res.headers.get('Location')).toBe('https://ascended.example/dashboard/?studentId=s1');
  });

  it('redirects requests for files too, not only pages', async () => {
    const res = await worker.fetch(new Request('http://ascended.example/_next/static/chunks/app.js'), { ASSETS: assets });
    expect(res.status).toBe(308);
    expect(res.headers.get('Location')).toBe('https://ascended.example/_next/static/chunks/app.js');
  });

  it('keeps the method and body of a request sent over HTTP (308, not 301, which browsers turn into a GET)', async () => {
    const res = await worker.fetch(new Request('http://ascended.example/api/license/activate', { method: 'POST', body: '{}' }), { ASSETS: assets });
    expect(res.status).toBe(308);
    expect(res.headers.get('Location')).toBe('https://ascended.example/api/license/activate');
  });

  it('sends the baseline security headers with the redirect', async () => {
    const res = await worker.fetch(new Request('http://ascended.example/'), { ASSETS: assets });
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
  });

  it('sends the same security headers as the static files with the license server\'s answers', async () => {
    // Licensing isn't set up in this environment, so the route answers 404 through the license server's own helper.
    const res = await worker.fetch(new Request('https://ascended.example/api/license/activate', { method: 'POST', body: '{}' }), { ASSETS: assets });
    expect(res.status).toBe(404);
    expect(res.headers.get('Strict-Transport-Security')).toBe('max-age=31536000; includeSubDomains');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(res.headers.get('Content-Security-Policy')).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(res.headers.get('Permissions-Policy')).toMatch(/camera=\(\), microphone=\(\), geolocation=\(\)/);
  });

  it('finds files whose brackets were rewritten on the way, instead of redirecting for ever', async () => {
    for (const path of ['/_next/static/chunks/app/%28app%29/layout-1.js', '/_next/static/chunks/app/(app)/layout-1.js']) {
      const res = await worker.fetch(new Request(`https://ascended.example${path}`), { ASSETS: assets });
      expect(await res.text()).toBe('asset /_next/static/chunks/app/(app)/layout-1.js');
    }
  });

  it('serves HTTPS requests from the static files', async () => {
    const res = await worker.fetch(new Request('https://ascended.example/help/'), { ASSETS: assets });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('asset /help/');
  });
});
