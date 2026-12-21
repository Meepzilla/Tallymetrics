import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// The build's own security checks (scripts/add-csp.mjs and scripts/verify-security.mjs), run against a copy of the
// repository's hosting files and a small exported page, each test changing one thing to weaken it. verify-security
// must fail every weakened copy, and pass the unchanged one, so a change that loosens a control can't slip through.

const root = path.resolve(__dirname, '../../../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const COPIED = [
  'public/_headers',
  'netlify.toml',
  'wrangler.jsonc',
  'worker/index.js',
  'android/app/src/main/AndroidManifest.xml',
  'android/app/src/main/res/xml/data_extraction_rules.xml',
];

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

/** A copy of the hosting files with out/index.html, with any of them replaced. */
function fixture(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'verify-security-'));
  dirs.push(dir);
  for (const file of COPIED) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    cpSync(path.join(root, file), path.join(dir, file));
  }
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  return dir;
}
function run(script: string, dir: string) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', script)], { cwd: dir, encoding: 'utf8' });
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}` };
}
const verify = (dir: string) => run('verify-security.mjs', dir);
const hash = (body: string) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;

const INLINE = 'self.__next_f=[]';
const REST = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const meta = (policy: string) => `<meta http-equiv="Content-Security-Policy" content="${policy}"/>`;
const GOOD_POLICY = `script-src 'self' ${hash(INLINE)}; ${REST}`;
const page = (head: string, body = `<script>${INLINE}</script>`) => `<!DOCTYPE html><html><head>${head}<script src="/_next/a.js"></script></head><body>${body}</body></html>`;

describe('verify-security.mjs', () => {
  it('passes the repository\'s own hosting files and a page as add-csp.mjs writes it', () => {
    const dir = fixture({ 'out/index.html': page('<meta charset="utf-8"/>') });
    expect(run('add-csp.mjs', dir).ok).toBe(true);
    const result = verify(dir);
    expect(result.output).toContain('Security check passed');
    expect(result.ok).toBe(true);
  });

  describe('page policy: only the expected directives (S1-M10)', () => {
    it.each([
      ['a CSP Level 3 script-src-elem after script-src', `${GOOD_POLICY}; script-src-elem 'unsafe-inline'`],
      ['a script-src-attr', `${GOOD_POLICY}; script-src-attr 'unsafe-inline'`],
      ['a directive name in capitals (browsers ignore case)', `${GOOD_POLICY}; SCRIPT-SRC-ELEM 'unsafe-inline'`],
      ['a directive written twice (browsers use the first)', `default-src *; ${GOOD_POLICY}`],
      ['script-src written twice', `script-src 'self' 'unsafe-inline'; ${GOOD_POLICY}`],
    ])('fails a policy with %s', (_, policy) => {
      const result = verify(fixture({ 'out/index.html': page(meta(policy)) }));
      expect(result.ok, result.output).toBe(false);
    });
  });

  describe('hosting headers: no later or path-specific block weakens them (S1-M11)', () => {
    const headers = read('public/_headers');
    const toml = read('netlify.toml');
    const html = { 'out/index.html': page(meta(GOOD_POLICY)) };
    it.each([
      ['public/_headers', 'a path block that sets X-Frame-Options again', `${headers}\n/app/*\n  X-Frame-Options: SAMEORIGIN\n`],
      ['public/_headers', 'a path block that removes the policy header', `${headers}\n/app/*\n  ! Content-Security-Policy\n`],
      ['public/_headers', 'a second "/*" block', `${headers}\n/*\n  Referrer-Policy: unsafe-url\n`],
      ['public/_headers', 'the same header twice in the "/*" block', headers.replace('  X-Frame-Options: DENY', '  X-Frame-Options: DENY\n  X-Frame-Options: ALLOWALL')],
      ['netlify.toml', 'a later path block that sets X-Frame-Options again', `${toml}\n[[headers]]\n  for = "/app/*"\n  [headers.values]\n    X-Frame-Options = "SAMEORIGIN"\n`],
      ['netlify.toml', 'a later "/*" block with a weaker policy', `${toml}\n[[headers]]\n  for = "/*"\n  [headers.values]\n    Content-Security-Policy = "frame-ancestors *"\n`],
      ['netlify.toml', 'a header in a single-quoted string', `${toml}\n[[headers]]\n  for = '/app/*'\n  [headers.values]\n    X-Frame-Options = 'SAMEORIGIN'\n`],
      ['netlify.toml', 'a required header only in a comment', toml.replace('    X-Frame-Options = "DENY"', '    # X-Frame-Options = "DENY"')],
      ['netlify.toml', 'a required header after a comment mark on its line', toml.replace('    X-Frame-Options = "DENY"', '    Cache-Control = "no-store" # X-Frame-Options = "DENY"')],
      ['netlify.toml', 'a later [[ headers ]] table written with spaces', `${toml}\n[[ headers ]]\n  for = "/app/*"\n  [headers.values]\n    X-Frame-Options = "SAMEORIGIN"\n`],
      ['netlify.toml', 'a [ headers.values ] table written with spaces', `${toml}\n[[headers]]\n  for = "/app/*"\n  [ headers . values ]\n    X-Frame-Options = "SAMEORIGIN"\n`],
      ['netlify.toml', 'a dotted values.Name key', `${toml}\n[[headers]]\n  for = "/app/*"\n  values.X-Frame-Options = "SAMEORIGIN"\n`],
      ['netlify.toml', 'a dotted values."Name" key', `${toml}\n[[headers]]\n  for = "/app/*"\n  values . "X-Frame-Options" = "SAMEORIGIN"\n`],
    ])('fails %s with %s', (file, _, text) => {
      const result = verify(fixture({ ...html, [file]: text }));
      expect(result.ok, result.output).toBe(false);
    });
  });

  describe('page policy: the <meta> tag is in <head>, before every script (S1-M12)', () => {
    it.each([
      ['in <body>', `<!DOCTYPE html><html><head><script src="/_next/a.js"></script></head><body>${meta(GOOD_POLICY)}<script>${INLINE}</script></body></html>`],
      ['in <head> but after a script', `<!DOCTYPE html><html><head><script>${INLINE}</script>${meta(GOOD_POLICY)}</head><body></body></html>`],
      ['inside a comment', `<!DOCTYPE html><html><head><!--${meta(GOOD_POLICY)}--><script>${INLINE}</script></head><body></body></html>`],
    ])('fails a page whose policy is %s', (_, html) => {
      const result = verify(fixture({ 'out/index.html': html }));
      expect(result.ok, result.output).toBe(false);
    });
  });

  describe('inline scripts are told apart by their real attributes (S1-L8)', () => {
    it.each([
      ['" src=" inside another attribute\'s value', '<script data-note=" src=x">alert(1)</script>'],
      ['" type=application/json" inside another attribute\'s value', '<script data-note=" type=application/json">alert(1)</script>'],
    ])('checks an inline script with %s', (_, script) => {
      const result = verify(fixture({ 'out/index.html': page(meta(GOOD_POLICY), `<script>${INLINE}</script>${script}`) }));
      expect(result.ok, result.output).toBe(false);
      expect(result.output).toContain(hash('alert(1)').slice(1, -1));
    });

    it('add-csp.mjs hashes such a script, and leaves a real data block and external script unhashed', () => {
      const dir = fixture({
        'out/index.html': page('', `<script data-note=" src=x">alert(1)</script><script type='application/json' data-x="a">{"b":1}</script><script async src=/x.js>ignored()</script>`),
      });
      expect(run('add-csp.mjs', dir).ok).toBe(true);
      const html = readFileSync(path.join(dir, 'out/index.html'), 'utf8');
      expect(html).toContain(hash('alert(1)'));
      expect(html).not.toContain(hash('{"b":1}'));
      expect(html).not.toContain(hash('ignored()'));
      expect(verify(dir).ok).toBe(true);
    });
  });

  describe('the HTTPS redirect Worker (S1-L10)', () => {
    const worker = read('worker/index.js');
    const html = { 'out/index.html': page(meta(GOOD_POLICY)) };
    it.each([
      ['the http: check only in a comment', worker.replace("if (url.protocol === 'http:') {", "// url.protocol === 'http:'\n    if (false) {")],
      ['a 301 (turns a POST into a GET)', worker.replace('status: 308', 'status: 301')],
      ['no switch to https:', worker.replace("url.protocol = 'https:';", "url.hostname = 'example.com';")],
    ])('fails a Worker with %s', (_, text) => {
      expect(text).not.toBe(worker);
      const result = verify(fixture({ ...html, 'worker/index.js': text }));
      expect(result.ok, result.output).toBe(false);
    });
  });
});
