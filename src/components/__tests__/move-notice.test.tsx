// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// The app's old web address tells people how to take their data to the new one; no other address shows anything.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const at = vi.hoisted(() => ({ old: true, pathname: '/dashboard/' }));
vi.mock('next/navigation', async importOriginal => ({
  ...(await importOriginal<typeof import('next/navigation')>()), usePathname: () => at.pathname,
}));
vi.mock('@/lib/app-address', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/app-address')>()), atOldAddress: () => at.old,
}));

import MoveNotice, { StartAtNewAddress } from '@/components/MoveNotice';

let root: Root;
let container: HTMLDivElement;
const show = async (element: React.ReactElement) => { await act(async () => { root.render(element); }); return container.textContent ?? ''; };

beforeEach(() => {
  at.old = true;
  at.pathname = '/dashboard/';
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe('the move notice', () => {
  it('says the data stays here, and to back up before going to the new address', async () => {
    const text = await show(<MoveNotice />);
    expect(text).toContain("Your students and sessions don't move by themselves");
    expect(text.indexOf('save a backup')).toBeLessThan(text.indexOf('restore the backup'));
    expect(text).toContain('choose Replace All Data');
    expect(text).toContain("they aren't in the backup");
    expect(text.indexOf('Check your students')).toBeLessThan(text.indexOf('Once the new address shows your license as active, remove it here'));
    expect(text).toContain('If it says the key has ended, renew before removing it here');
    expect(container.querySelector('a[href="/settings#data"]')).not.toBeNull();
    expect(container.querySelector('a[target="_blank"]')?.getAttribute('href')).toBe('https://app.tallymetrics.app');
  });

  it('sends a new device to the new address, but not a buyer on the way to their key', async () => {
    expect(await show(<StartAtNewAddress />)).toContain('app.tallymetrics.app instead');
    at.pathname = '/license-purchased/';
    expect(await show(<StartAtNewAddress />)).toBe('');
  });

  it('shows nothing at any other address', async () => {
    at.old = false;
    expect(await show(<><MoveNotice /><StartAtNewAddress /></>)).toBe('');
  });
});

describe('the old address', () => {
  it('is only the first web address, not the new one, previews or the Android app', async () => {
    const { atOldAddress } = await vi.importActual<typeof import('@/lib/app-address')>('@/lib/app-address');
    expect(atOldAddress('tallymetrics.devinllewis-git.workers.dev')).toBe(true);
    for (const host of ['app.tallymetrics.app', 'tallymetrics.app', 'a1b2c3d4-tallymetrics.devinllewis-git.workers.dev', 'localhost', '']) {
      expect(atOldAddress(host)).toBe(false);
    }
  });
});
