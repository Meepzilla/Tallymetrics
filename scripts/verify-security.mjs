// Fails the build if the static export has lost any of its security controls, so a change that weakens them
// can't be merged unnoticed (it runs last in build:static, which CI runs on every pull request). It checks:
// - every page has a Content Security Policy, in <head> before any script, that loads only the app's own files
//   (default-src 'self', no plugins, forms sent only to this site) and allows only the app's own scripts ('self'
//   plus the hash of each inline script on that page), with no 'unsafe-inline' or 'unsafe-eval' and no other
//   directive (such as script-src-elem) that could allow more, and that every inline script on the page is
//   covered by one of its hashes;
// - the hosting headers (public/_headers for Cloudflare, netlify.toml for Netlify) still send the same set of
//   security headers for every path, and no other block in either file sets or removes any of them;
// - the Cloudflare Worker that redirects plain HTTP to HTTPS (308, keeping the method) still runs first
//   (wrangler.jsonc);
// - the Android app still keeps student data out of Android's backup and phone-to-phone transfer.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'out';
const problems = [];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

// 1. The Content Security Policy on every page: these directives exactly, and a script-src checked below.
const PAGE_POLICY = {
  'default-src': "'self'",
  'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data: blob:",
  'font-src': "'self' data:",
  'connect-src': "'self'",
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'self'",
};
const EXPECTED_DIRECTIVES = new Set([...Object.keys(PAGE_POLICY), 'script-src']);
const CSP_META = /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/;

// A tag's attributes as the browser reads them: a name, then an optional value in double quotes, single quotes or
// none, so text inside a quoted value (data-note=" src=x") is never taken for an attribute of its own. The first
// copy of a repeated attribute counts, as in browsers.
function attributes(attrs) {
  const found = new Map();
  for (const [, name, double, single, bare] of attrs.matchAll(/([^\s/>][^\s/>=]*)(?:\s*=\s*(?:"([^"]*)"?|'([^']*)'?|([^\s>]*)))?/g)) {
    if (!found.has(name.toLowerCase())) found.set(name.toLowerCase(), double ?? single ?? bare ?? '');
  }
  return found;
}

let pages = 0;
for (const path of files(OUT)) {
  if (!path.endsWith('.html')) continue;
  pages++;
  const html = readFileSync(path, 'utf8');
  // A policy <meta> tag counts only inside <head>, and only for the scripts after it, so it must be in <head> before
  // the first <script>, and not inside a comment.
  const firstScript = html.search(/<script\b/i);
  const beforeScripts = (firstScript === -1 ? html : html.slice(0, firstScript)).replace(/<!--[\s\S]*?(?:-->|$)/g, '');
  const head = /<head(\s[^>]*)?>/i.exec(beforeScripts);
  const meta = head && beforeScripts.slice(head.index + head[0].length).split(/<\/head\b|<body\b/i)[0].match(CSP_META);
  if (!meta) {
    problems.push(CSP_META.test(html) ? `${path}: the Content-Security-Policy meta tag isn't in <head> before every script` : `${path}: no Content-Security-Policy meta tag`);
    continue;
  }
  const policy = meta[1];
  // Directive names in any letter case, as browsers read them. Browsers use the first copy of a repeated directive,
  // and apply ones this check doesn't know (script-src-elem, script-src-attr, ...) on top of script-src, so both are
  // refused rather than read differently here.
  const directives = new Map();
  for (const [rawName, ...values] of policy.split(';').map(d => d.trim().split(/\s+/)).filter(d => d[0])) {
    const name = rawName.toLowerCase();
    if (!EXPECTED_DIRECTIVES.has(name)) problems.push(`${path}: the policy has an unexpected directive ${rawName}`);
    if (directives.has(name)) problems.push(`${path}: the policy has ${name} more than once`);
    else directives.set(name, values);
  }
  for (const [name, expected] of Object.entries(PAGE_POLICY)) {
    const values = directives.get(name);
    if (!values) problems.push(`${path}: the policy has no ${name}`);
    else if (values.join(' ') !== expected) problems.push(`${path}: ${name} is "${values.join(' ')}", expected "${expected}"`);
  }
  const sources = directives.get('script-src');
  if (!sources) { problems.push(`${path}: the policy has no script-src`); continue; }
  for (const source of sources) {
    if (source !== "'self'" && !/^'sha256-[A-Za-z0-9+/=]+'$/.test(source)) problems.push(`${path}: script-src allows ${source}`);
  }
  const hashes = new Set(sources.filter(s => s.startsWith("'sha256-")).map(s => s.slice(8, -1)));
  // Any letter case, any attributes, and an end tag with spaces or attributes before its ">" (browsers accept
  // all of these), so no inline script escapes the check by how its tags are written.
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)) {
    const found = attributes(attrs);
    if (found.has('src') || body === '') continue;
    // Data blocks (JSON and other non-JavaScript types) don't run, so they need no hash.
    const type = found.get('type')?.trim().toLowerCase();
    if (type && type !== 'module' && !type.includes('javascript')) continue;
    const hash = createHash('sha256').update(body, 'utf8').digest('base64');
    if (!hashes.has(hash)) problems.push(`${path}: an inline script isn't covered by the policy (sha256-${hash})`);
  }
}
if (pages === 0) problems.push(`no pages found in ${OUT}/`);

// 2. Hosting security headers, for every path ("/*"), on both hosts.
const REQUIRED = {
  'Content-Security-Policy': ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "connect-src 'self'"],
  'X-Frame-Options': ['DENY'],
  'X-Content-Type-Options': ['nosniff'],
  'Referrer-Policy': ['no-referrer'],
  'Strict-Transport-Security': ['max-age=31536000'],
  'Permissions-Policy': ['camera=()', 'microphone=()', 'geolocation=()'],
  'X-Robots-Tag': ['noindex'],
};
function checkHeaders(label, headers) {
  for (const [name, parts] of Object.entries(REQUIRED)) {
    const value = headers.get(name.toLowerCase());
    if (!value) { problems.push(`${label}: no ${name} header for every path`); continue; }
    for (const part of parts) if (!value.includes(part)) problems.push(`${label}: ${name} is missing "${part}"`);
  }
}
// Every block in each file is read, not just the "/*" one: the required headers must be set exactly once, in a
// single "/*" block. Another block (a second "/*", or a path such as /app/*) that sets one again, or removes it
// ("! Name" on Cloudflare), would change what those pages get: Cloudflare sends both values (a doubled
// X-Frame-Options is ignored by browsers), and on Netlify one replaces the other.
const REQUIRED_NAMES = new Set(Object.keys(REQUIRED).map(name => name.toLowerCase()));
/** blocks: [{ path, entries: [[name, value]] }], value null for a header the block removes. */
function checkBlocks(label, blocks) {
  const all = blocks.filter(block => block.path === '/*');
  if (all.length !== 1) problems.push(`${label}: ${all.length} "/*" blocks, expected exactly one`);
  const headers = new Map();
  for (const block of blocks) {
    for (const [name, value] of block.entries) {
      const key = name.toLowerCase();
      if (!REQUIRED_NAMES.has(key)) continue;
      if (block !== all[0] || value === null || headers.has(key)) problems.push(`${label}: ${name} is set again or removed for "${block.path}"; set it only once, in the "/*" block`);
      else headers.set(key, value);
    }
  }
  checkHeaders(label, headers);
}
// public/_headers: a path line at the start of a line, then "Name: value" (or "! Name") lines indented below it.
{
  const blocks = [];
  for (const line of readFileSync('public/_headers', 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\S/.test(line)) { blocks.push({ path: line.trim(), entries: [] }); continue; }
    const removed = line.match(/^\s+!\s*([^\s:]+)\s*$/);
    const set = line.match(/^\s+([^\s:!]+)\s*:\s*(.*)$/);
    if (removed) blocks.at(-1)?.entries.push([removed[1], null]);
    else if (set) blocks.at(-1)?.entries.push([set[1], set[2].trim()]);
  }
  checkBlocks('public/_headers', blocks);
}
// netlify.toml: each [[headers]] table (up to the next other table), its for = path and every Name = "value" in it,
// with either kind of quotes, as a dotted values.Name key, and also in an inline values = { ... } table. Comments are
// removed first, so a header left only in a comment doesn't count, and table names may have spaces ([[ headers ]]).
/** One line of TOML without its # comment; a # inside a "..." or '...' string is kept. */
function stripTomlComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quote === '"' && char === '\\') i++;
    else if (quote) { if (char === quote) quote = null; }
    else if (char === '"' || char === "'") quote = char;
    else if (char === '#') return line.slice(0, i);
  }
  return line;
}
{
  const toml = readFileSync('netlify.toml', 'utf8').split('\n').map(stripTomlComment).join('\n');
  const blocks = toml.split(/^\s*\[\[\s*headers\s*\]\]/m).slice(1).map((table) => {
    const body = table.split(/^\s*\[(?!\s*headers\s*\.\s*values\s*\])/m)[0];
    const path = /^\s*for\s*=\s*(?:"([^"]*)"|'([^']*)')/m.exec(body);
    const entries = [...body.matchAll(/(?:^|[\s{,])(?:values\s*\.\s*)?(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+))\s*=\s*(?:"([^"]*)"|'([^']*)')/gm)]
      .map(([, k1, k2, k3, v1, v2]) => [k1 ?? k2 ?? k3, v1 ?? v2])
      .filter(([name]) => name !== 'for');
    return { path: path?.[1] ?? path?.[2] ?? '(no path)', entries };
  });
  checkBlocks('netlify.toml', blocks);
}

// 3. The HTTPS redirect Worker runs before the static files on Cloudflare.
// Every Worker config in the repository (wrangler*.jsonc), so one added later is checked too.
{
  for (const file of readdirSync('.').filter(name => /^wrangler.*\.jsonc$/.test(name)).sort()) {
    const config = readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const wrangler = JSON.parse(config);
    if (wrangler.main !== 'worker/index.js') problems.push(`${file}: the HTTPS redirect Worker (worker/index.js) is not the main script`);
    if (wrangler.assets?.run_worker_first !== true) problems.push(`${file}: assets.run_worker_first must be true, or files are served over HTTP without the redirect`);
  }
  // Read without comments, so a check left only in a comment doesn't count. The redirect must switch the address to
  // https: and answer 308, which keeps a POST a POST (a 301 turns it into a GET; worker tests check the rest).
  const workerSource = readFileSync('worker/index.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
  if (!/if\s*\(\s*url\.protocol === 'http:'\s*\)/.test(workerSource)) problems.push('worker/index.js: no longer redirects http: requests');
  if (!/url\.protocol = 'https:'/.test(workerSource)) problems.push('worker/index.js: the redirect no longer switches the address to https:');
  if (!/status:\s*308\b/.test(workerSource)) problems.push('worker/index.js: the redirect must answer 308 (a 301 turns a POST into a GET)');
}

// 4. The Android app keeps student data out of Android's cloud backup and phone-to-phone transfer.
{
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  if (!/android:allowBackup="false"/.test(manifest)) problems.push('AndroidManifest.xml: allowBackup must be "false"');
  if (!/android:dataExtractionRules="@xml\/data_extraction_rules"/.test(manifest)) problems.push('AndroidManifest.xml: dataExtractionRules must point to @xml/data_extraction_rules');
  const rules = readFileSync('android/app/src/main/res/xml/data_extraction_rules.xml', 'utf8');
  for (const section of ['cloud-backup', 'device-transfer']) {
    const body = new RegExp(`<${section}>([\\s\\S]*?)</${section}>`).exec(rules)?.[1] ?? '';
    for (const domain of ['root', 'file', 'database', 'sharedpref', 'external']) {
      if (!new RegExp(`<exclude domain="${domain}" path="\\." />`).test(body)) problems.push(`data_extraction_rules.xml: ${section} doesn't exclude the ${domain} domain`);
    }
  }
}

if (problems.length) {
  console.error(`Security check failed:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`Security check passed: ${pages} pages with a strict script policy, hosting headers and the HTTPS redirect in place`);
