'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { Loader2, Zap } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useBackup } from '@/hooks/use-backup';
import { useToast } from '@/hooks/use-toast';
import {
  MIN_QUICK_BACKUP_PASSWORD_LENGTH, getQuickBackupKey, isQuickBackupSetUp, setQuickBackupPassword, subscribeQuickBackup, turnOffQuickBackup,
} from '@/lib/quick-backup';
import BackupFileStep from './BackupFileStep';

// "Quick Backup": one press makes a protected backup and opens the share sheet (or downloads it on a computer), with
// the password chosen once (quick-backup.ts). A web app can't write to iPad Files without the share sheet.

/** Chooses the Quick Backup password. Since it isn't typed again, forgetting it is the main risk, so it asks. */
function QuickBackupPasswordForm({ submitLabel, busy, onSubmit, onCancel }: {
  submitLabel: string;
  busy: boolean;
  onSubmit: (password: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [written, setWritten] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < MIN_QUICK_BACKUP_PASSWORD_LENGTH) { setError(`Use at least ${MIN_QUICK_BACKUP_PASSWORD_LENGTH} characters.`); return; }
    if (password !== confirm) { setError("The passwords don't match."); return; }
    if (!written) { setError('Tick the box once the password is saved somewhere safe.'); return; }
    try {
      await onSubmit(password);
    } catch {
      setError("The password couldn't be set up on this device, which may be out of storage space.");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Choose a Quick Backup password</DialogTitle>
        <DialogDescription>
          You choose it once. Every Quick Backup is then encrypted with it, without asking again. You need it to restore
          those backups, and it can&apos;t be recovered.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <div className="space-y-1">
          <Label htmlFor="quick-backup-password">Password (at least {MIN_QUICK_BACKUP_PASSWORD_LENGTH} characters)</Label>
          <Input id="quick-backup-password" type="password" autoComplete="new-password" autoFocus value={password}
            onChange={e => { setPassword(e.target.value); setError(''); }} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="quick-backup-confirm">Enter it again</Label>
          <Input id="quick-backup-confirm" type="password" autoComplete="new-password" value={confirm}
            onChange={e => { setConfirm(e.target.value); setError(''); }} />
        </div>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox id="quick-backup-written" checked={written} onCheckedChange={v => { setWritten(v === true); setError(''); }} />
        <Label htmlFor="quick-backup-written" className="text-sm font-normal leading-snug">
          I&apos;ve saved this password somewhere other than this device.
        </Label>
      </div>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function QuickBackupButton({ size }: Pick<ButtonProps, 'size'>) {
  const { backUpNow, isBackingUp, pendingStage, savePending, confirmPending, discardPending } = useBackup();
  const [settingUp, setSettingUp] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const busy = isBackingUp || isPreparing;

  const start = () => {
    const key = getQuickBackupKey();
    if (key) void backUpNow(key);
    else setSettingUp(true);
  };
  const close = () => { discardPending(); setSettingUp(false); };

  return (
    <>
      <Button size={size} onClick={start} disabled={busy}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />}
        Quick Backup
      </Button>
      <Dialog open={settingUp || pendingStage !== null} onOpenChange={o => { if (!o) close(); }}>
        <DialogContent className="sm:max-w-md">
          {pendingStage ? (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>Finish saving the backup</DialogTitle>
                <DialogDescription>The backup isn&apos;t counted as saved until this is done.</DialogDescription>
              </DialogHeader>
              <BackupFileStep stage={pendingStage} busy={busy} onSave={() => void savePending()} onConfirm={confirmPending} />
            </div>
          ) : (
            <QuickBackupPasswordForm submitLabel="Save and Back Up" busy={busy} onCancel={close}
              onSubmit={async password => {
                setIsPreparing(true);
                try {
                  const key = await setQuickBackupPassword(password);
                  await backUpNow(key);
                  setSettingUp(false);
                } finally {
                  setIsPreparing(false);
                }
              }} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Settings: change the Quick Backup password or turn it off. Nothing until it is set up. */
export function QuickBackupOptions() {
  const isSetUp = useSyncExternalStore(subscribeQuickBackup, isQuickBackupSetUp, () => false);
  const { toast } = useToast();
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!isSetUp) return null;

  const turnOff = async () => {
    try {
      await turnOffQuickBackup();
      toast({ title: 'Quick Backup turned off', description: 'Backups you already saved still open with their password.' });
    } catch {
      toast({ title: "Couldn't turn off Quick Backup", description: "This device's storage couldn't be changed. Try again.", variant: 'destructive' });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">Quick Backup is set up.</span>
      <Button type="button" variant="outline" size="sm" onClick={() => setChanging(true)}>Change Password</Button>
      <Button type="button" variant="outline" size="sm" onClick={() => void turnOff()}>Turn Off</Button>
      <Dialog open={changing} onOpenChange={setChanging}>
        <DialogContent className="sm:max-w-md">
          <QuickBackupPasswordForm submitLabel="Change Password" busy={busy} onCancel={() => setChanging(false)}
            onSubmit={async password => {
              setBusy(true);
              try {
                await setQuickBackupPassword(password);
                setChanging(false);
                toast({ title: 'Quick Backup password changed', description: 'Backups you saved before still need the old password.' });
              } finally {
                setBusy(false);
              }
            }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
