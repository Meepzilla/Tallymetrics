// Adds a Content Security Policy to every exported page so the browser loads only the app's own files and runs
// only the app's own scripts:
// script files from this site, plus the exact scripts written into each page (Next.js's page data and the
// display-size script), allowed by their SHA-256 hash. Any other script (injected into the page, or loaded from
// another site) is blocked. Runs after `next build` for the static export, before the service worker is
// generated (so its version reflects these pages).
//
// The hashes differ per page, so this is a <meta> tag in each page rather than a header (the header in
// public/_headers keeps the rules a <meta> tag can't set, such as frame-ancestors; the browser applies both).
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = 'out';

async function listHtml(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return listHtml(fullPath);
    return fullPath.endsWith('.html') ? [fullPath] : [];
  }));
  return files.flat();
}

// Inline scripts the browser runs: no src, and no type, or a JavaScript type (JSON data blocks don't run).
// Any letter case and attributes, and an end tag with spaces or attributes before its ">", as browsers accept.
const INLINE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;
// The attributes as the browser reads them (a name, then an optional double-quoted, single-quoted or bare value),
// so text inside another attribute's quoted value (data-note=" src=x") is never taken for src or type. The first
// copy of a repeated attribute counts, as in browsers. scripts/verify-security.mjs reads them the same way.
function attributes(attrs) {
  const found = new Map();
  for (const [, name, double, single, bare] of attrs.matchAll(/([^\s/>][^\s/>=]*)(?:\s*=\s*(?:"([^"]*)"?|'([^']*)'?|([^\s>]*)))?/g)) {
    if (!found.has(name.toLowerCase())) found.set(name.toLowerCase(), double ?? single ?? bare ?? '');
  }
  return found;
}
const runs = (attrs = '') => {
  const found = attributes(attrs);
  if (found.has('src')) return false;
  const type = found.get('type')?.trim().toLowerCase();
  return !type || type === 'module' || type.includes('javascript');
};

let pages = 0;
for (const file of await listHtml(OUT_DIR)) {
  let html = await readFile(file, 'utf8');
  if (html.includes('http-equiv="Content-Security-Policy"')) continue;
  const hashes = new Set();
  for (const [, attrs, body] of html.matchAll(INLINE_SCRIPT)) {
    if (runs(attrs)) hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
  }
  const policy = [
    // Anything not named below may only come from this site.
    "default-src 'self'",
    ["script-src 'self'", ...hashes].join(' '),
    // React and the dialog library set style attributes and add <style> tags while the app runs; styles can't
    // run code, so inline styles stay allowed.
    "style-src 'self' 'unsafe-inline'",
    // Charts and the PDF reader draw with data: and blob: images and fonts made on the device.
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // A form can only be sent to this site (the app's forms are all handled on the page and send nothing).
    "form-action 'self'",
  ].join('; ');
  // First in <head>, so it applies to every script after it.
  const updated = html.replace(/<head(\s[^>]*)?>/i, (head) => `${head}<meta http-equiv="Content-Security-Policy" content="${policy}"/>`);
  if (updated === html) throw new Error(`No <head> in ${file}`);
  await writeFile(file, updated);
  pages++;
}
console.log(`Added a Content Security Policy to ${pages} pages`);
