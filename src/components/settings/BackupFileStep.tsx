'use client';

import React from 'react';
import { Button } from '@/components/ui/button';

/** A backup that is made but not known to be saved: waiting for a new tap, or for the user to say it is there. */
export type BackupFileStage = 'needs-tap' | 'unconfirmed';

/** The step after a backup is made when the app can't finish, or can't tell whether the file was saved. */
export default function BackupFileStep({ stage, busy, onSave, onConfirm }: {
  stage: BackupFileStage;
  busy: boolean;
  /** Must open the share sheet straight away: the browser allows it only just after a tap. */
  onSave: () => void;
  onConfirm: () => void;
}) {
  if (stage === 'needs-tap') {
    return (
      <div className="space-y-3">
        <p className="text-sm">Your backup is ready but <strong>not saved yet</strong>. Tap the button, then choose Save to Files or another place to keep it.</p>
        <Button type="button" className="w-full" onClick={onSave} disabled={busy}>Save Backup File</Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm">
        This device started a download, but the app can&apos;t tell whether the file was saved. Open Files (or your
        downloads) and look for a file starting with <strong>Tallymetrics-backup</strong>.
      </p>
      <Button type="button" className="w-full" onClick={onConfirm} disabled={busy}>I Found the File</Button>
      <Button type="button" variant="outline" className="w-full" onClick={onSave} disabled={busy}>It Isn&apos;t There, Try Again</Button>
    </div>
  );
}
