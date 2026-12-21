import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LICENSE_PUBLIC_KEY, LICENSING_ENABLED, licensingEnabled } from '../licensing/config';
import { UNRESTRICTED, entitlementFor } from '../licensing/entitlement';
import type { LicenseState } from '../licensing/status';

const STATES: LicenseState[] = ['none', 'invalid', 'active', 'grace', 'expired'];

describe('licensing switch', () => {
  // Turning licensing on is a deliberate change: update this test in the same pull request.
  it('is on in the shipped app, with the production public key', () => {
    expect(LICENSING_ENABLED).toBe(true);
    expect(LICENSE_PUBLIC_KEY).not.toBeNull();
    expect(licensingEnabled()).toBe(true);
  });

  it('has no other way in: no environment variable, URL parameter or storage override in the licensing code', () => {
    const files = [
      ...readdirSync('src/lib/licensing').map(f => join('src/lib/licensing', f)),
      'src/components/settings/LicenseCard.tsx',
    ];
    for (const file of files) {
      const source = readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '');
      expect(source, file).not.toMatch(/process\.env\.(?!NEXT_PUBLIC_APP_VERSION\b)/);
      expect(source, file).not.toMatch(/location\.|searchParams|URLSearchParams|useSearchParams/);
      // The switch is set in one place only, to a plain constant.
      const assignments = source.match(/LICENSING_ENABLED\b[^=\n;]*=(?!=)[^;\n]*/g) ?? [];
      expect(assignments, file).toEqual(file.endsWith('config.ts') ? ['LICENSING_ENABLED: boolean = true'] : []);
    }
  });
});

describe('purchase page', () => {
  it('reads only the checkout ID from the address, and only after checking licensing is on', () => {
    const source = readFileSync('src/app/(app)/license-purchased/page.tsx', 'utf8').replace(/^\s*\/\/.*$/gm, '');
    expect(source.match(/URLSearchParams|searchParams|location\.(search|hash)/g)).toEqual(['URLSearchParams', 'location.search']);
    expect(source).toContain("new URLSearchParams(window.location.search).get('session_id')");
    expect(source.indexOf('if (!licensingEnabled()) return;')).toBeGreaterThan(-1);
    expect(source.indexOf('if (!licensingEnabled()) return;')).toBeLessThan(source.indexOf('URLSearchParams'));
    expect(source).not.toMatch(/process\.env/);
  });
});

describe('entitlement with licensing off', () => {
  it('is full access whatever the license says', () => {
    for (const state of STATES) expect(entitlementFor({ state }, false)).toEqual(UNRESTRICTED);
    expect(entitlementFor(null, false)).toEqual(UNRESTRICTED);
  });
});

describe('entitlement with licensing on', () => {
  it('allows everything with an active license, and reminds during grace', () => {
    expect(entitlementFor({ state: 'active' }, true)).toMatchObject({ level: 'licensed', canEdit: true, showReminder: false });
    expect(entitlementFor({ state: 'grace' }, true)).toMatchObject({ level: 'grace', canEdit: true, showReminder: true });
  });

  it('is read-only with no license, an invalid one or an expired one', () => {
    for (const state of ['none', 'invalid', 'expired'] as const) {
      expect(entitlementFor({ state }, true)).toMatchObject({ level: 'limited', canEdit: false, showReminder: true });
    }
    expect(entitlementFor(null, true).level).toBe('limited');
  });

  it('always allows viewing, exporting and deleting one\'s own data', () => {
    for (const state of STATES) {
      expect(entitlementFor({ state }, true)).toMatchObject({ canView: true, canExport: true, canDelete: true });
    }
  });
});
