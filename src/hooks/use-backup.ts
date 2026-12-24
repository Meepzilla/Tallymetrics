'use client';

import { useCallback, useEffect, useState } from 'react';
import { useStudentData } from './use-student-data';
import { useAuth } from './use-auth';
import { useToast } from './use-toast';
import { useErrorLog } from './use-error-log';
import { LAST_BACKUP_KEY } from '@/lib/backup-constants';
import { saveFile } from '@/lib/save-file';
import type { PasswordFileKey } from '@/lib/secure-crypto';
import { plural } from '@/lib/helpers';

const BACKUP_SAVED_EVENT = 'tallymetrics-backup-saved';

const readLastBackup = (): Date | null => {
  try {
    const value = window.localStorage.getItem(LAST_BACKUP_KEY);
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
};

/** A backup file that has been made, until it is known to be saved. */
interface PreparedBackup { fileName: string; text: string; exportedAt: string; students: number; sessions: number; isProtected: boolean; incomplete: boolean }

/** A made backup waiting for a new tap to save it, or for the user to say the file is there (see SaveFileOutcome). */
type PendingBackup = PreparedBackup & { stage: 'needs-tap' | 'unconfirmed' };

/**
 * 'pending': made but not known to be saved; `pending` says what is needed. 'not-saved': cancelled or failed.
 */
export type BackUpResult = 'saved' | 'pending' | 'not-saved';

/**
 * Backs up all data on this device to a file, and tracks when the last backup was made.
 */
export function useBackup() {
  const { exportBackup, error: dataError } = useStudentData();
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const { addErrorLog } = useErrorLog();
  const [lastBackupAt, setLastBackupAt] = useState<Date | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);

  // Every place showing the last backup (Settings, the dashboard reminder) updates when one is saved.
  useEffect(() => {
    const read = () => setLastBackupAt(readLastBackup());
    read();
    window.addEventListener(BACKUP_SAVED_EVENT, read);
    return () => window.removeEventListener(BACKUP_SAVED_EVENT, read);
  }, []);

  const [pending, setPending] = useState<PendingBackup | null>(null);

  /** Records a backup that is known to be saved, and says so. */
  const finish = useCallback((made: PreparedBackup) => {
    setPending(null);
    if (made.incomplete) {
      // Part of the stored data couldn't be read, so this backup is incomplete: the reminder stays on, and an
      // older full backup should be kept rather than replaced by this one.
      toast({
        title: 'Backup is incomplete',
        description: "Some of this device's data couldn't be read, so it isn't in this backup. Keep your earlier backup files.",
        variant: 'destructive',
      });
      return;
    }
    // The file is saved; failing to record its date (storage full) must not report the backup as failed.
    try {
      window.localStorage.setItem(LAST_BACKUP_KEY, made.exportedAt);
    } catch {
      /* the reminder stays on */
    }
    window.dispatchEvent(new Event(BACKUP_SAVED_EVENT));
    toast({ title: 'Backup saved', description: `${plural(made.students, 'student')} and ${plural(made.sessions, 'session')} backed up${made.isProtected ? ', protected with your password' : ''}.` });
  }, [toast]);

  /** Hands the file to the device. Only a save the app knows about is recorded; anything else stays pending. */
  const saveMade = useCallback(async (made: PreparedBackup, askForTap = true): Promise<BackUpResult> => {
    const outcome = await saveFile(made.fileName, made.text, 'application/json', { askForTap });
    if (outcome === 'saved') { finish(made); return 'saved'; }
    // A pending backup stays pending when its share sheet is cancelled, on purpose: the dialog stays open so the same
    // file can be tried again. Closing the dialog discards it (discardPending).
    if (outcome === 'cancelled') return 'not-saved';
    setPending({ ...made, stage: outcome });
    return 'pending';
  }, [finish]);

  const run = useCallback(async (action: () => Promise<BackUpResult>): Promise<BackUpResult> => {
    setIsBackingUp(true);
    try {
      return await action();
    } catch (error: any) {
      addErrorLog({ message: 'Backup failed.', source: 'useBackup.backUpNow', details: error?.message, type: 'error' });
      toast({ title: 'Backup failed', description: error?.message || 'The backup file could not be saved.', variant: 'destructive' });
      return 'not-saved';
    } finally {
      setIsBackingUp(false);
    }
  }, [toast, addErrorLog]);

  /** Makes and saves a backup file, encrypted with a password (or Quick Backup's stored key) when given. */
  const backUpNow = useCallback((protection?: string | PasswordFileKey) => run(async () => {
    const [{ backupFileName, backupFileText, withoutUnreadableSettings }, exported] = await Promise.all([
      import('@/lib/backup'),
      exportBackup(),
    ]);
    // Settings that couldn't be read are left out (not saved as "none"), and make the backup incomplete.
    const { backup, unreadable } = withoutUnreadableSettings(exported, currentUser?.uid);
    return saveMade({
      fileName: backupFileName(),
      text: await backupFileText(backup, protection),
      exportedAt: backup.exportedAt,
      students: backup.data.students.length,
      sessions: backup.data.sessions.length,
      isProtected: !!protection,
      incomplete: !!dataError || unreadable.length > 0,
    });
  }), [run, saveMade, exportBackup, dataError, currentUser]);

  /** Saves the pending file. Call straight from a tap: it isn't asked for again, so a refused share downloads instead. */
  const savePending = useCallback(
    () => (pending ? run(() => saveMade(pending, false)) : Promise.resolve<BackUpResult>('not-saved')),
    [pending, run, saveMade],
  );
  /** The user found the file. */
  const confirmPending = useCallback(() => { if (pending) finish(pending); }, [pending, finish]);
  /** Drops the pending file: nothing is recorded, so the reminder stays on. */
  const discardPending = useCallback(() => setPending(null), []);

  return { lastBackupAt, backUpNow, isBackingUp, pendingStage: pending?.stage ?? null, savePending, confirmPending, discardPending };
}
