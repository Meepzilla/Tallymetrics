// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// The first screen says that continuing means agreeing to the Terms, and the legal pages open before the passcode
// choice, on their own: never with the app (and so the student data and the free trial) behind them.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const nav = vi.hoisted(() => ({ pathname: '/dashboard/' }));
vi.mock('next/navigation', async importOriginal => ({
  ...(await importOriginal<typeof import('next/navigation')>()), usePathname: () => nav.pathname,
}));
const secure = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/secure-store', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/secure-store')>()),
  isPasscodeEnabled: () => secure.on, isUnlocked: () => false, removeStoredStudentLinkedPrefs: () => {},
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ currentUser: { id: 'user' }, loading: false }) }));

import PasscodeGate from '@/components/PasscodeGate';
import { recordPasscodeDecision } from '@/lib/passcode-onboarding';
import { storageKey } from '@/lib/storage-names';

const LINE = "By continuing, you agree to the Terms of Service and confirm you've read the Privacy Notice.";
let root: Root;
let container: HTMLDivElement;
const appLoaded = vi.fn();
function App() { appLoaded(); return <p>The app</p>; }
const open = async (pathname: string) => {
  nav.pathname = pathname;
  window.history.replaceState(null, '', pathname);
  nav.pathname = window.location.pathname;
  await act(async () => { root.render(<PasscodeGate key="gate"><App /></PasscodeGate>); });
};
const link = (text: string) => [...container.querySelectorAll('a')].find(a => a.textContent === text && !a.closest('.hidden'));
const shown = () => [...container.children].filter(el => !el.classList.contains('hidden')).map(el => el.textContent).join(' ');

beforeEach(() => {
  localStorage.clear();
  secure.on = false;
  appLoaded.mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });

describe('the agreement line', () => {
  it('is on the first screen, above the passcode choices, with both links', async () => {
    await open('/dashboard/');
    const text = shown();
    expect(text).toContain(LINE);
    expect(text.indexOf(LINE)).toBeLessThan(text.indexOf('Passcode (at least'));
    expect(link('Terms of Service')?.getAttribute('href')).toBe('/terms');
    expect(link('Privacy Notice')?.getAttribute('href')).toBe('/privacy');
    expect(container.querySelector(`#${container.querySelector('#setup-passcode')!.getAttribute('aria-describedby')}`)?.textContent).toBe(LINE);
    expect(appLoaded).not.toHaveBeenCalled();
  });

  it('is on the one-time offer for a device that already has student data', async () => {
    localStorage.setItem(storageKey('students_v2_user'), JSON.stringify([{ id: 's1' }]));
    await open('/dashboard/');
    expect(shown()).toContain('Passcode protection is now the default');
    expect(shown()).toContain(LINE);
  });
});

describe('legal pages before the passcode choice', () => {
  it.each([
    ['/terms/', 'Terms of Service'], ['/privacy/', 'Privacy Notice'], ['/refund/', 'Refund and Cancellation Policy'],
  ])('%s opens without the app, the trial or a passcode', async (path, title) => {
    await open(path);
    expect(container.querySelector('main h1')?.textContent).toBe(title);
    expect(shown()).not.toContain('Protect student data');
    expect(link('Open Tallymetrics')?.getAttribute('href')).toBe('/');
    expect(appLoaded).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('goes back to the same address, with a passcode already typed still there', async () => {
    await open('/license-purchased/?session_id=cs_test_1#key');
    const input = container.querySelector<HTMLInputElement>('#setup-passcode')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'typed123');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await open('/terms/');
    document.title = 'The route sets this';
    await open('/privacy/');
    expect(document.title).toBe('The route sets this');
    expect(document.activeElement).toBe(container.querySelector('main'));
    expect(link('Back')?.getAttribute('href')?.replace('/?', '?')).toBe('/license-purchased?session_id=cs_test_1#key');
    await open('/license-purchased/?session_id=cs_test_1#key');
    expect(container.querySelector('main')).toBeNull();
    expect(container.querySelector<HTMLInputElement>('#setup-passcode')!.value).toBe('typed123');
    expect(document.activeElement?.textContent).toBe('Protect student data on this device');
  });
});

describe('once the choice is made', () => {
  it('a locked device shows the lock screen on a legal address too', async () => {
    secure.on = true;
    await open('/terms/');
    expect(shown()).toContain('is locked');
    expect(shown()).not.toContain('Effective December');
    expect(appLoaded).not.toHaveBeenCalled();
  });

  it('an open app shows the page inside the app, as before', async () => {
    recordPasscodeDecision('opted-out');
    await open('/terms/');
    expect(shown()).toBe('The app');
  });
});
