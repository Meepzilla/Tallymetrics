// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// Settings → License: the switch for sharing a trial's device ID.

vi.mock('@/lib/licensing/config', async importOriginal => ({ ...await importOriginal<object>(), licensingEnabled: () => true }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
const toggle = () => host.querySelector<HTMLButtonElement>('#trial-sharing');
const calls: string[] = [];
let online = true;
beforeEach(() => {
  localStorage.clear();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  calls.length = 0;
  online = true;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (!online) throw new Error('offline');
    calls.push(String(url).split('/').at(-1)!);
    return new Response('{"ok":true}');
  }));
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.resetModules(); });

async function open(start: string | null) {
  const client = await import('@/lib/licensing/client');
  const store = await import('@/lib/licensing/entitlement-store');
  const { default: LicenseCard } = await import('@/components/settings/LicenseCard');
  if (start) localStorage.setItem(client.TRIAL_START_KEY, start);
  await store.refreshEntitlement({ earliestRecordAt: () => null });
  await vi.waitFor(() => expect(client.trialSharing()).not.toBe('due'));
  await act(async () => { root.render(<LicenseCard />); });
  await vi.waitFor(() => expect(host.textContent).toContain('No license on this device'));
  return client;
}

describe('the trial sharing switch', () => {
  it('is on for a new trial, and turning it off deletes the record', async () => {
    const client = await open(null);
    expect(host.querySelector('label[for="trial-sharing"]')?.textContent).toBe('Share this trial\'s device ID');
    expect(toggle()?.getAttribute('aria-checked')).toBe('true');
    await act(async () => { toggle()!.click(); });
    await vi.waitFor(() => expect(client.trialSharing()).toBe('off'));
    expect(calls.at(-1)).toBe('trial-forget');
    expect(toggle()?.getAttribute('aria-checked')).toBe('false');
  });

  it('says so when it couldn\'t reach the server to delete it', async () => {
    await open(null);
    online = false;
    await act(async () => { toggle()!.click(); });
    await vi.waitFor(() => expect(host.textContent).toContain('will be deleted when this device next reaches'));
  });

  it('is off for a trial that was already running', async () => {
    const day = new Date(Date.now() - 5 * 86400000).toLocaleDateString('en-CA');
    await open(day);
    expect(toggle()?.getAttribute('aria-checked')).toBe('false');
    expect(calls).not.toContain('trial-device');
  });

  it('follows a change made elsewhere, such as a district key or another tab', async () => {
    const client = await open(null);
    localStorage.setItem(client.TRIAL_DEVICE_KEY, 'off');
    await act(async () => { window.dispatchEvent(new StorageEvent('storage')); });
    expect(toggle()?.getAttribute('aria-checked')).toBe('false');
  });

  it('isn\'t shown until it is known whether the trial is a new one', async () => {
    const client = await open(null);
    await act(async () => { root.unmount(); });
    localStorage.removeItem(client.TRIAL_START_KEY);
    localStorage.removeItem(client.TRIAL_DEVICE_KEY);
    root = createRoot(host);
    const { default: LicenseCard } = await import('@/components/settings/LicenseCard');
    await act(async () => { root.render(<LicenseCard />); });
    await vi.waitFor(() => expect(host.textContent).toContain('No license on this device'));
    expect(toggle()).toBeNull();
  });

  it('isn\'t shown once a trial that shared nothing has ended', async () => {
    await open('2020-01-01');
    expect(toggle()).toBeNull();
  });
});
