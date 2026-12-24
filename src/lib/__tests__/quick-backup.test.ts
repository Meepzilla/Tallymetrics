import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './helpers';

// Quick Backup's stored key: files made with it open with the password, and it is kept like student data.
const PASSWORD = 'blue otter lamp';
let storage: ReturnType<typeof memoryStorage>;
let quick: typeof import('../quick-backup');
let store: typeof import('../secure-store');

beforeEach(async () => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', Object.assign(new EventTarget(), { localStorage: storage }));
  vi.resetModules();
  store = await import('../secure-store');
  quick = await import('../quick-backup');
});

describe('quick backup', () => {
  it('makes files the password opens, and a wrong password does not', async () => {
    const { encryptWithFileKey, decryptWithPassword } = await import('../secure-crypto');
    expect(quick.isQuickBackupSetUp()).toBe(false);
    await quick.setQuickBackupPassword(PASSWORD);
    const key = quick.getQuickBackupKey()!;
    const first = await encryptWithFileKey('student data', key);
    const second = await encryptWithFileKey('student data', key);
    expect(first.data).not.toBe(second.data);
    expect(first).not.toHaveProperty('key');
    expect(await decryptWithPassword(first, PASSWORD)).toBe('student data');
    await expect(decryptWithPassword(first, 'wrong password')).rejects.toThrow();
  });

  it('writes a backup file that restores with the password', async () => {
    const { backupFileText, decryptBackupText, isProtectedBackup } = await import('../backup').then(m => ({ ...m, isProtectedBackup: (t: string) => 'protected' in JSON.parse(t) }));
    const key = await quick.setQuickBackupPassword(PASSWORD);
    const backup = { app: 'x', exportedAt: '2026-12-24T00:00:00.000Z', data: { students: [], sessions: [] } } as never;
    const text = await backupFileText(backup, key);
    expect(isProtectedBackup(text)).toBe(true);
    expect(text).not.toContain(key.key);
    expect(await decryptBackupText(text, PASSWORD)).toContain('2026-12-24');
  });

  it('never stores the password, and encrypts the key when a passcode is on, both ways', async () => {
    const { key } = await quick.setQuickBackupPassword(PASSWORD);
    expect(storage.getItem(quick.QUICK_BACKUP_KEY)).not.toContain(PASSWORD);
    await store.enablePasscode('passcode1');
    expect(storage.getItem(quick.QUICK_BACKUP_KEY)!.startsWith('enc2:')).toBe(true);
    expect(quick.getQuickBackupKey()!.key).toBe(key);
    await store.disablePasscode('passcode1');
    expect(quick.getQuickBackupKey()!.key).toBe(key);
  });

  it('treats a damaged value as not set up, and turning it off removes it', async () => {
    storage.setItem(quick.QUICK_BACKUP_KEY, '{"v":1}');
    expect(quick.isQuickBackupSetUp()).toBe(false);
    await quick.setQuickBackupPassword(PASSWORD);
    await quick.turnOffQuickBackup();
    expect(quick.isQuickBackupSetUp()).toBe(false);
    expect(storage.getItem(quick.QUICK_BACKUP_KEY)).toBeNull();
  });
});
