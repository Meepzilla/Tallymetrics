import * as secureStore from './secure-store';
import { createPasswordFileKey, type PasswordFileKey } from './secure-crypto';
import { KEY_PREFIX } from './storage-names';

// Quick Backup: one press makes a password-protected backup without typing the password each time. The password is
// chosen once and never stored: what is kept is the key made from it (secure-crypto.ts), which is encrypted with the
// student data when passcode protection is on. It is never in a backup, and Delete All Data removes it.

export const QUICK_BACKUP_KEY = `${KEY_PREFIX}quick_backup_v1`;
const QUICK_BACKUP_EVENT = 'tallymetrics-quick-backup';

/** Longer than the passcode's minimum: a backup file can be guessed at away from the device, with no lockout. */
export const MIN_QUICK_BACKUP_PASSWORD_LENGTH = 10;

/** The stored key, or null when Quick Backup isn't set up (or its key can't be read: it is then set up again). */
export function getQuickBackupKey(): PasswordFileKey | null {
  try {
    const stored = secureStore.getItem(QUICK_BACKUP_KEY);
    if (!stored) return null;
    const value = JSON.parse(stored) as Partial<PasswordFileKey> | null;
    return value && value.v === 1 && typeof value.salt === 'string' && typeof value.key === 'string' && Number.isInteger(value.iterations)
      ? value as PasswordFileKey
      : null;
  } catch {
    return null;
  }
}

export const isQuickBackupSetUp = () => getQuickBackupKey() !== null;

const changed = () => window.dispatchEvent(new Event(QUICK_BACKUP_EVENT));

/** Sets or changes the Quick Backup password. Earlier files still open with the password they were made with. */
export async function setQuickBackupPassword(password: string): Promise<PasswordFileKey> {
  const fileKey = await createPasswordFileKey(password);
  secureStore.clearUndecryptable(QUICK_BACKUP_KEY);
  await secureStore.setItemAsync(QUICK_BACKUP_KEY, JSON.stringify(fileKey));
  changed();
  return fileKey;
}

export async function turnOffQuickBackup(): Promise<void> {
  secureStore.clearUndecryptable(QUICK_BACKUP_KEY);
  await secureStore.removeItemAsync(QUICK_BACKUP_KEY);
  changed();
}

/** For useSyncExternalStore: called when Quick Backup is set up, changed or turned off. */
export function subscribeQuickBackup(listener: () => void): () => void {
  window.addEventListener(QUICK_BACKUP_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(QUICK_BACKUP_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
