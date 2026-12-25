// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// The automatic lock after sleep, the restore window while a restore is running, and the order Delete All Data works in.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const secure = vi.hoisted(() => ({ lockNow: vi.fn(async () => {}) }));
vi.mock('@/lib/secure-store', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/secure-store')>()),
  isPasscodeEnabled: () => true, isUnlocked: () => true, getAutoLockMinutes: () => 10, lockNow: secure.lockNow,
  removeStoredStudentLinkedPrefs: () => {}, flushWrites: async () => {}, deleteAllListData: async () => {},
}));
const removeLicense = vi.hoisted(() => vi.fn());
vi.mock('@/lib/licensing/client', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/client')>()), removeLicense,
}));
const erased = vi.hoisted(() => vi.fn());
vi.mock('@/lib/data-transaction', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/data-transaction')>()), postDataErased: erased,
}));
const restoreBackup = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-student-data', () => ({ useStudentData: () => ({ students: [], sessions: [], goalTemplates: [], restoreBackup }) }));
vi.mock('@/hooks/use-backup', () => ({ useBackup: () => ({ lastBackupAt: null }) }));
vi.mock('@/hooks/use-storage-size', () => ({ useStorageSize: () => ({ estimate: null }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/settings/BackUpNowButton', () => ({ default: () => null }));
vi.mock('@/components/settings/QuickBackupButton', () => ({ default: () => null, QuickBackupOptions: () => null }));
vi.mock('@/components/settings/StorageUsage', () => ({ StorageFullWarning: () => null, StorageUsageLine: () => null }));
vi.mock('@/lib/backup', () => ({
  isProtectedBackup: () => false,
  parseBackup: () => ({ exportedAt: '2026-12-01T10:00:00Z', data: { students: [], sessions: [], goalTemplates: [] } }),
}));

import PasscodeGate from '@/components/PasscodeGate';
import DeleteDataCard from '@/components/settings/DeleteDataCard';
import {
  LICENSE_DEVICE_KEY, LICENSE_KEY_KEY, LICENSE_TOKEN_KEY, TRIAL_COUNTED_KEY, TRIAL_DEVICE_KEY, TRIAL_START_KEY, currentTrial, trialSharing,
} from '@/lib/licensing/client';
import { NAMES_FLAG_KEY, storageKey } from '@/lib/storage-names';
import BackupRestoreCard from '@/components/settings/BackupRestoreCard';

async function deleteEverything() {
  const button = (name: RegExp) => [...document.querySelectorAll('button')].find(b => name.test(b.textContent ?? ''))!;
  await act(async () => { button(/Delete all data/i).click(); });
  const input = document.getElementById('delete-all-confirm') as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'DELETE');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => { button(/Delete Everything/).click(); });
}

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  secure.lockNow.mockClear();
  restoreBackup.mockReset();
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.restoreAllMocks(); });

describe('automatic lock', () => {
  it('locks at the first tap after the limit passed, and not before', async () => {
    const start = Date.now();
    const now = vi.spyOn(Date, 'now').mockReturnValue(start);
    await act(async () => { root.render(<PasscodeGate><p>Student data</p></PasscodeGate>); });
    expect(container.textContent).toContain('Student data');
    now.mockReturnValue(start + 9 * 60_000);
    await act(async () => { window.dispatchEvent(new Event('pointerdown')); });
    now.mockReturnValue(start + 18 * 60_000); // 9 minutes after that tap
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); });
    expect(secure.lockNow).not.toHaveBeenCalled();
    now.mockReturnValue(start + 60 * 60_000); // asleep, so the timer didn't run
    await act(async () => { window.dispatchEvent(new Event('pointerdown')); });
    expect(secure.lockNow).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain('Student data');
  });
});

describe('Restore Backup', () => {
  const button = (name: RegExp) => [...document.querySelectorAll('button')].find(b => name.test(b.textContent ?? ''));
  const dialog = () => document.querySelector('[role="alertdialog"], [role="dialog"]');
  const escape = () => act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
  const chooseFile = async () => {
    await act(async () => { root.render(<BackupRestoreCard />); });
    const input = document.querySelector('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [{ size: 10, text: async () => '{}' }] });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await vi.waitFor(async () => { await act(async () => {}); expect(button(/Add to This Device/)).toBeTruthy(); });
  };

  it('Replace stays open, showing Restoring, until the restore has finished', async () => {
    let finish = (_: unknown) => {};
    restoreBackup.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    await chooseFile();
    await act(async () => { button(/Replace All Data/)!.click(); });
    await act(async () => { button(/Replace All Data/)!.click(); });
    expect(restoreBackup).toHaveBeenCalledTimes(1);
    expect(button(/Restoring/)?.disabled).toBe(true);
    await escape();
    expect(dialog()).toBeTruthy();
    await act(async () => { finish({ students: 0, sessions: 0, goalTemplates: 0, goals: 0 }); });
    expect(dialog()).toBeNull();
  });

  it('Add stays open while restoring, and can be tried again after a failure', async () => {
    let fail = (_: unknown) => {};
    restoreBackup.mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    await chooseFile();
    await act(async () => { button(/Add to This Device/)!.click(); });
    await escape();
    expect(button(/Restoring/)?.disabled).toBe(true);
    await act(async () => { fail(new Error('Storage full')); });
    expect(button(/Add to This Device/)?.disabled).toBe(false);
  });
});

describe('Delete all data on this device', () => {
  it('deletes everything here before contacting the license server, and a failure there changes nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // jsdom can't follow the restart
    const groups = storageKey('student_groups_v1');
    for (const key of [groups, LICENSE_KEY_KEY, LICENSE_DEVICE_KEY, LICENSE_TOKEN_KEY]) localStorage.setItem(key, 'x');
    const atRequest: Record<string, unknown> = {};
    removeLicense.mockImplementation(async () => {
      Object.assign(atRequest, {
        groups: localStorage.getItem(groups), key: localStorage.getItem(LICENSE_KEY_KEY), device: localStorage.getItem(LICENSE_DEVICE_KEY),
        otherTabsTold: erased.mock.calls.length,
      });
      throw new Error('offline');
    });
    await act(async () => { root.render(<DeleteDataCard />); });
    await deleteEverything();
    expect(atRequest).toEqual({ groups: null, key: 'x', device: 'x', otherTabsTold: 1 });
    for (const key of [LICENSE_KEY_KEY, LICENSE_DEVICE_KEY, LICENSE_TOKEN_KEY]) expect(localStorage.getItem(key)).toBeNull();
  });

  it.each(['off', 'sent'])('keeps the free trial\'s start day, so re-entered students get no new trial (sharing was %s)', async sharing => {
    localStorage.clear();
    localStorage.setItem(TRIAL_START_KEY, '2026-10-01');
    localStorage.setItem(TRIAL_COUNTED_KEY, '1');
    localStorage.setItem(TRIAL_DEVICE_KEY, sharing);
    localStorage.setItem(storageKey('student_groups'), 'x');
    removeLicense.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    await act(async () => { root.render(<DeleteDataCard />); });
    await deleteEverything();
    vi.unstubAllGlobals();
    expect(Object.keys(localStorage).filter(k => k !== NAMES_FLAG_KEY).sort()).toEqual([TRIAL_COUNTED_KEY, TRIAL_START_KEY].sort());
    // What the app then finds: the same students entered again today, 61 days after the trial began.
    const now = () => new Date(2026, 11, 1, 12).getTime();
    expect(currentTrial({ enabled: true, now, earliestRecordAt: now })).toMatchObject({ state: 'ended', startedOn: '2026-10-01' });
    expect(trialSharing()).toBeNull();
  });
});
