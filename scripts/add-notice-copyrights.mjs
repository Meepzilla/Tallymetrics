// Fills in the copyright line under each npm package in public/THIRD_PARTY_NOTICES.txt, copied from the license
// file the installed package came with (or, failing that, from its README or the top of its main file). MIT, ISC and BSD licenses ask for it to be included. Run `npm ci` first,
// then `node scripts/add-notice-copyrights.mjs`. It replaces the lines it wrote before, so it can be run again.
// It doesn't add or remove packages: it stops if a listed one isn't installed at the listed version.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = 'public/THIRD_PARTY_NOTICES.txt';
const NONE = '  (No copyright line found in the published package.)';
// Packages whose license is in another folder: Next.js's own parts, and the D3 modules victory-vendor contains.
const LICENSE_DIRS = {
  '@next/env': ['node_modules/next'],
  'victory-vendor': readdirSync('node_modules/victory-vendor/lib-vendor').map(d => `node_modules/victory-vendor/lib-vendor/${d}`),
};

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;

function noticesIn(text) {
  const lines = text.split('\n').map(l => l.trim().replace(/^(\/?\*+|\/\/)\s*/, ''));
  return lines
    // A notice that ends in a comma continues on the next line.
    .map((l, i) => (l.endsWith(',') && lines[i + 1] ? `${l} ${lines[i + 1]}` : l))
    .filter(l => /copyright\s*(\(c\)|©|\d{4}|[A-Z])|^(\(c\)|©)\s*\d{4}/i.test(l))
    // The licenses' own wording about copyright, not a notice.
    .filter(l => !/copyright (notice|holder|owner|license|statement|and related)|yyyy/i.test(l));
}

function copyrightLines(dir) {
  const read = f => readFileSync(join(dir, f), 'utf8');
  const files = readdirSync(dir).filter(f => statSync(join(dir, f)).isFile());
  const fromLicense = files.filter(f => /^(licen[cs]e|copying|notice)/i.test(f)).flatMap(f => noticesIn(read(f)));
  if (fromLicense.length || !files.includes('package.json')) return fromLicense;
  const main = JSON.parse(read('package.json')).main;
  return [
    ...files.filter(f => /^readme/i.test(f)).flatMap(f => noticesIn(read(f))),
    ...(main && existsSync(join(dir, main)) ? noticesIn(read(main).slice(0, 2000)) : []),
  ];
}

const text = readFileSync(FILE, 'utf8');
const start = text.indexOf('1. Direct & Runtime Web Dependencies');
const end = text.indexOf('2. Android Runtime Dependencies');
if (start < 0 || end < 0) throw new Error(`${FILE} doesn't have the expected sections`);

let count = 0;
const without = [];
const out = [];
for (const line of text.slice(start, end).split('\n')) {
  // Under a package, everything but its link was written by this script.
  if (/^ {2}(?!https?:)/.test(line)) continue;
  out.push(line);
  const entry = /^- (@?[^@\s]+)(?:@(\S+))? \(/.exec(line);
  if (!entry) continue;
  const [, name, version] = entry;
  const path = Object.keys(lock).find(p => p.endsWith(`node_modules/${name}`) && (!version || lock[p].version === version));
  if (!path || !existsSync(path)) throw new Error(`${name}@${version ?? '(any)'} is listed but not installed`);
  const lines = [...new Set((LICENSE_DIRS[name] ?? [path]).flatMap(copyrightLines))];
  count++;
  if (lines.length) out.push(...lines.map(l => `  ${l}`));
  else { without.push(name); out.push(NONE); }
}
writeFileSync(FILE, text.slice(0, start) + out.join('\n') + text.slice(end));
console.log(`Wrote the copyright lines of ${count} packages. No line published by: ${without.join(', ') || 'none'}`);
