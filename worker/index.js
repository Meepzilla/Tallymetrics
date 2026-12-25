// Cloudflare Worker in front of the static app: sends any plain-HTTP request to the same address over HTTPS
// (308), so the app and its data never load over an unencrypted connection. Everything else is served from the
// static build unchanged. With "run_worker_first" in wrangler.jsonc the Worker sees every request, including ones
// for files that exist; without it, Cloudflare would serve those over HTTP before the Worker ran.
//
// It also hosts the license server under /api/license/ (worker/licensing/api.ts). That is off unless the Worker is
// set up for it (docs/licensing.md); while off, those routes answer 404 and nothing else changes.
import { handleLicenseRequest } from './licensing/api';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      return new Response(null, {
        // 308, not 301: browsers turn a 301 answer to a POST (such as /api/license/activate) into a GET, dropping
        // its body. 308 keeps the method and body, and is just as permanent for pages and files.
        status: 308,
        headers: {
          Location: url.toString(),
          // Browsers remember to use HTTPS from the first secure response (HSTS in public/_headers); this covers
          // the very first visit.
          'Cache-Control': 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
        },
      });
    }
    if (url.pathname.startsWith('/api/license/')) return handleLicenseRequest(request, env);
    // Next.js names some files after a folder in brackets, "(app)". The static files answer "%28app%29" with a redirect to
    // "(app)", so when something between the browser and here rewrites the brackets (some proxies and web filters do) the
    // browser is redirected for ever and the app doesn't load. Asking for the file by its own name avoids the redirect.
    const pathname = url.pathname.replace(/%28/g, '(').replace(/%29/g, ')');
    if (pathname !== url.pathname) {
      url.pathname = pathname;
      request = new Request(url, request);
    }
    return env.ASSETS.fetch(request);
  },
};
