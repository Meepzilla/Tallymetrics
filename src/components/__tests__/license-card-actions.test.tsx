// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// Settings → License and the after-purchase page with licensing on (mocked here), with the license client and the
// entitlement store mocked so each test controls what the server says. They check that activating or refreshing a
// license also updates what the app enforces (refreshEntitlement), and the card's busy and error handling.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('@/lib/licensing/config', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/config')>()),
  licensingEnabled: () => true,
}));

const client = vi.hoisted(() => ({
  activateLicense: vi.fn(),
  refreshLicenseIfDue: vi.fn(),
  removeLicense: vi.fn(),
  storedLicenseKey: vi.fn(),
  waitForCheckoutKey: vi.fn(),
  getDeviceId: vi.fn(() => 'device-1'),
  currentLicenseStatus: vi.fn(),
}));
vi.mock('@/lib/licensing/client', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/client')>()),
  ...client,
}));

const held = vi.hoisted(() => ({ entitlement: {} as unknown }));
const store = vi.hoisted(() => ({ refreshEntitlement: vi.fn() }));
vi.mock('@/lib/licensing/entitlement-store', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/entitlement-store')>()),
  refreshEntitlement: store.refreshEntitlement,
  useEntitlement: () => held.entitlement,
}));

import LicenseCard from '@/components/settings/LicenseCard';
import LicensePurchasedPage from '@/app/(app)/license-purchased/page';
import { LICENSE_ERROR_MESSAGES, LICENSE_KEY_KEY, LICENSE_SUSPENDED_KEY, LICENSE_TOKEN_KEY } from '@/lib/licensing/client';
import { UNRESTRICTED, entitlementFor } from '@/lib/licensing/entitlement';
import { storageKey } from '@/lib/storage-names';

const KEY = 'TM-ABCD-EFGH-JKLM-NPQR';
let root: Root | null = null;
let container: HTMLDivElement;

async function render(element: React.ReactElement) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root!.render(element); });
}

const button = (name: RegExp) => [...container.querySelectorAll('button')].find(b => name.test(b.textContent ?? ''))!;

async function click(element: HTMLElement) {
  await act(async () => { element.click(); });
}

async function typeKey(value: string) {
  const input = container.querySelector<HTMLInputElement>('#license-key')!;
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function submit() {
  await act(async () => {
    container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

beforeEach(() => {
  localStorage.clear();
  held.entitlement = UNRESTRICTED;
  for (const fn of [...Object.values(client), ...Object.values(store)]) fn.mockReset();
  client.getDeviceId.mockReturnValue('device-1');
  client.refreshLicenseIfDue.mockResolvedValue({ state: 'none' });
  client.removeLicense.mockResolvedValue(undefined);
  client.currentLicenseStatus.mockResolvedValue({ state: 'none' });
  sessionStorage.clear();
  client.storedLicenseKey.mockReturnValue(null);
  store.refreshEntitlement.mockResolvedValue(undefined);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
  window.history.replaceState(null, '', '/');
});

describe('Settings → License', () => {
  it('sells both solo plans, with the renewal terms above the buttons', async () => {
    await render(<LicenseCard />);
    const buy = [...container.querySelectorAll('a')].filter(link => link.textContent?.startsWith('Buy '));
    expect(buy.map(link => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Buy Solo monthly', 'https://buy.stripe.com/14A5kD7Vkb90fstgz92Nq04?client_reference_id=device-1'],
      ['Buy Solo yearly', 'https://buy.stripe.com/cNicN52B0gtk1BD2Ij2Nq05?client_reference_id=device-1'],
    ]);
    const text = container.textContent ?? '';
    expect(text).not.toContain('Not available yet');
    expect(text.indexOf('Solo plans renew automatically')).toBeGreaterThan(-1);
    expect(text.indexOf('Solo plans renew automatically')).toBeLessThan(text.indexOf('Buy Solo monthly'));
    const terms = container.querySelector('[aria-labelledby="renewal-terms"]')?.textContent ?? '';
    for (const part of ['$24 every month', '$219 every year', 'until you cancel', 'keeps working until the end', 'within 30 days']) expect(terms).toContain(part);
    for (const href of ['/terms', '/refund', 'https://billing.stripe.com/p/login/14A28r2B090Sbcd5Uv2Nq00']) expect(container.querySelector(`a[href="${href}"]`)).not.toBeNull();
  });

  it('doesn\'t offer to sell a second license while one is active', async () => {
    client.refreshLicenseIfDue.mockResolvedValue({ state: 'active', plan: 'yearly', expiresAt: Date.now() + 1000 });
    client.storedLicenseKey.mockReturnValue(KEY);
    await render(<LicenseCard />);
    expect(container.textContent).not.toContain('Buy a license');
  });

  it('tells a solo subscriber how to stop the renewal, and that removing the license doesn\'t', async () => {
    client.refreshLicenseIfDue.mockResolvedValue({ state: 'active', plan: 'yearly', expiresAt: Date.now() + 1000 });
    client.storedLicenseKey.mockReturnValue(KEY);
    await render(<LicenseCard />);
    const section = container.querySelector('section[aria-labelledby="license-renewal"]');
    expect(section?.textContent).toContain('Stop automatic renewal');
    expect(section?.textContent).toContain('doesn\'t stop the payments');
    expect(section?.querySelector('a')?.getAttribute('href')).toBe('https://billing.stripe.com/p/login/14A28r2B090Sbcd5Uv2Nq00');
  });

  it('doesn\'t promise an end to charges when the last payment may have failed', async () => {
    client.refreshLicenseIfDue.mockResolvedValue({ state: 'grace', plan: 'monthly', expiresAt: Date.now() - 1000, graceEndsAt: Date.now() + 1000 });
    client.storedLicenseKey.mockReturnValue(KEY);
    await render(<LicenseCard />);
    const text = container.querySelector('section[aria-labelledby="license-renewal"]')?.textContent ?? '';
    expect(text).toContain('Stripe may still try to collect it');
    expect(text).toContain('devinllewis+tallymetrics@pm.me');
    expect(text).not.toContain('won\'t be charged');
  });

  it('reminds someone on a district license that their own solo plan keeps renewing', async () => {
    client.refreshLicenseIfDue.mockResolvedValue({ state: 'active', plan: 'district_member', expiresAt: Date.now() + 1000 });
    client.storedLicenseKey.mockReturnValue(KEY);
    await render(<LicenseCard />);
    expect(container.textContent).toContain('Also bought a solo plan yourself?');
    expect(container.textContent).not.toContain('Stop automatic renewal');
    expect(container.querySelector('a[href^="https://billing.stripe.com/"]')).not.toBeNull();
  });

  it('stops offering to sell once a license is activated in another tab', async () => {
    await render(<LicenseCard />);
    expect(container.textContent).toContain('Buy a license');
    client.currentLicenseStatus.mockResolvedValue({ state: 'active', plan: 'yearly', expiresAt: Date.now() + 1000 });
    client.storedLicenseKey.mockReturnValue(KEY);
    await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: LICENSE_TOKEN_KEY })); });
    expect(container.textContent).not.toContain('Buy a license');
    expect(container.textContent).toContain('Manage subscription');
    expect(client.refreshLicenseIfDue).toHaveBeenCalledTimes(1);
  });

  it('catches up when the app rechecks the license, without asking the server again', async () => {
    await render(<LicenseCard />);
    client.currentLicenseStatus.mockResolvedValue({ state: 'active', plan: 'monthly', expiresAt: Date.now() + 1000 });
    held.entitlement = entitlementFor({ state: 'active' }, true);
    await act(async () => { root!.render(<LicenseCard />); });
    expect(container.textContent).not.toContain('Buy a license');
    expect(client.refreshLicenseIfDue).toHaveBeenCalledTimes(1);
    expect(store.refreshEntitlement).not.toHaveBeenCalled();
  });

  it('updates the app\'s entitlement when the check on opening gets a new token', async () => {
    localStorage.setItem(LICENSE_TOKEN_KEY, 'old-token');
    client.refreshLicenseIfDue.mockImplementation(async () => {
      localStorage.setItem(LICENSE_TOKEN_KEY, 'new-token');
      return { state: 'active', plan: 'yearly', expiresAt: Date.now() + 1000 };
    });
    await render(<LicenseCard />);
    expect(client.refreshLicenseIfDue).toHaveBeenCalledTimes(1);
    expect(store.refreshEntitlement).toHaveBeenCalledTimes(1);
  });

  it('updates the app\'s entitlement when the check on opening removes a revoked key', async () => {
    localStorage.setItem(LICENSE_TOKEN_KEY, 'old-token');
    client.refreshLicenseIfDue.mockImplementation(async () => {
      localStorage.removeItem(LICENSE_TOKEN_KEY);
      return { state: 'none' };
    });
    await render(<LicenseCard />);
    expect(store.refreshEntitlement).toHaveBeenCalledTimes(1);
  });

  it('asks nothing more when the check on opening changed nothing', async () => {
    localStorage.setItem(LICENSE_TOKEN_KEY, 'same-token');
    await render(<LicenseCard />);
    expect(client.refreshLicenseIfDue).toHaveBeenCalledTimes(1);
    expect(store.refreshEntitlement).not.toHaveBeenCalled();
  });

  it('sends one activation when the form is submitted again while the first is running', async () => {
    let finish: (value: unknown) => void = () => {};
    client.activateLicense.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await render(<LicenseCard />);
    await typeKey(KEY);
    await submit();
    await submit();
    expect(client.activateLicense).toHaveBeenCalledTimes(1);
    await act(async () => { finish({ ok: false, error: 'offline' }); });
  });

  it('doesn\'t offer the trial while the district is paused, which makes the app read-only', async () => {
    const trial = { state: 'active' as const, startedOn: '2026-12-01', endsOn: '2027-01-29', daysLeft: 30 };
    held.entitlement = entitlementFor({ state: 'none' }, true, trial);
    await render(<LicenseCard />);
    expect(container.textContent).toContain('30 days left');
    await act(async () => { root!.unmount(); });
    container.remove();
    localStorage.setItem(LICENSE_KEY_KEY, KEY);
    localStorage.setItem(LICENSE_SUSPENDED_KEY, '1');
    client.storedLicenseKey.mockReturnValue(KEY);
    held.entitlement = entitlementFor({ state: 'none' }, true, trial, true);
    expect(held.entitlement).toMatchObject({ canEdit: false });
    await render(<LicenseCard />);
    expect(container.textContent).toContain('currently paused');
    expect(container.textContent).not.toContain('days left');
  });

  it('clears an earlier activation error when the license is removed', async () => {
    client.storedLicenseKey.mockReturnValue(KEY);
    client.activateLicense.mockResolvedValue({ ok: false, error: 'device_limit' });
    await render(<LicenseCard />);
    await typeKey('TM-0000-0000-0000-0000');
    await submit();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(LICENSE_ERROR_MESSAGES.device_limit);
    await click(button(/Remove license/));
    expect(client.removeLicense).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});

describe('after buying (/license-purchased/)', () => {
  it('updates the app\'s entitlement once the bought key is activated here', async () => {
    window.history.replaceState(null, '', '/license-purchased/?session_id=cs_test_123');
    client.waitForCheckoutKey.mockResolvedValue({ ok: true, key: KEY });
    client.activateLicense.mockResolvedValue({ ok: true, status: { state: 'active', plan: 'yearly' } });
    await render(<LicensePurchasedPage />);
    expect(container.textContent).toContain(KEY);
    await click(button(/Activate on this device/));
    expect(client.activateLicense).toHaveBeenCalledWith(KEY);
    expect(container.textContent).toContain('Activated on this device');
    expect(store.refreshEntitlement).toHaveBeenCalledTimes(1);
  });

  it('does not update the entitlement when activating fails', async () => {
    window.history.replaceState(null, '', '/license-purchased/?session_id=cs_test_123');
    client.waitForCheckoutKey.mockResolvedValue({ ok: true, key: KEY });
    client.activateLicense.mockResolvedValue({ ok: false, error: 'offline' });
    await render(<LicensePurchasedPage />);
    await click(button(/Activate on this device/));
    expect(container.textContent).toContain(LICENSE_ERROR_MESSAGES.offline);
    expect(store.refreshEntitlement).not.toHaveBeenCalled();
  });

  it('shows the key again after a reload, and says to enter it in a Home Screen app too', async () => {
    window.history.replaceState(null, '', '/license-purchased/?session_id=cs_test_123');
    client.waitForCheckoutKey.mockResolvedValue({ ok: true, key: KEY });
    await render(<LicensePurchasedPage />);
    expect(container.textContent).toContain('Home Screen icon');
    expect(window.location.search).toBe('');
    act(() => root!.unmount());
    container.remove();
    await render(<LicensePurchasedPage />);
    expect(client.waitForCheckoutKey).toHaveBeenLastCalledWith('cs_test_123');
    expect(container.textContent).toContain(KEY);
  });

  it('says the key is also emailed only when the server emails it, and still does after activating', async () => {
    for (const emailing of [true, false]) {
      window.history.replaceState(null, '', '/license-purchased/?session_id=cs_test_123');
      client.waitForCheckoutKey.mockResolvedValue({ ok: true, key: KEY, emailing });
      client.activateLicense.mockResolvedValue({ ok: true, status: { state: 'active', plan: 'yearly' } });
      await render(<LicensePurchasedPage />);
      await click(button(/Activate on this device/));
      expect(/also arrive by email/.test(container.textContent!)).toBe(emailing);
      expect(/isn.t in your receipt email/.test(container.textContent!)).toBe(!emailing);
      act(() => root!.unmount());
      container.remove();
    }
  });

  it('forgets the checkout once its day has passed', async () => {
    sessionStorage.setItem(storageKey('checkout_session'), 'cs_test_123');
    window.history.replaceState(null, '', '/license-purchased/');
    client.waitForCheckoutKey.mockResolvedValue({ ok: false, error: 'expired' });
    await render(<LicensePurchasedPage />);
    expect(container.textContent).toContain('only shows the key for a day');
    expect(sessionStorage.length).toBe(0);
  });

  it('links straight to the License card when there is no checkout to show', async () => {
    window.history.replaceState(null, '', '/license-purchased/');
    await render(<LicensePurchasedPage />);
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/settings/#license');
  });
});

describe('removing the license', () => {
  const remove = async (placeFreed: boolean) => {
    client.storedLicenseKey.mockReturnValue(KEY);
    client.removeLicense.mockResolvedValue(placeFreed);
    await render(<LicenseCard />);
    await click(button(/Remove/));
    const confirm = [...document.querySelectorAll('[role="alertdialog"] button')].find(b => /Remove/.test(b.textContent ?? '')) as HTMLElement | undefined;
    if (confirm) await click(confirm);
    expect(client.removeLicense).toHaveBeenCalledTimes(1);
  };

  it('says the device still counts when the server could not be told', async () => {
    await remove(false);
    expect(container.textContent).toMatch(/still counts toward the key's limit/);
  });

  it('says nothing more when its place was freed', async () => {
    await remove(true);
    expect(container.textContent).not.toMatch(/still counts toward/);
  });
});
