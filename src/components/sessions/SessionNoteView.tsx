'use client';

import React from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { NO_SESSION_NOTE, wholeSessionNoteText, type GoalNoteLine, type WholeSessionNote } from '@/lib/session-result';

// The generated session note on screen: one goal's lines, or the whole session's note with a Copy button. The note is
// written from the data each time (lib/session-result.ts); nothing here is stored.

/** One goal's note lines, label beside text. */
export function GoalNoteLines({ lines, compact = false, testId }: { lines: GoalNoteLine[]; compact?: boolean; testId?: string }) {
  return (
    <dl className={compact ? 'space-y-0.5 text-xs' : 'space-y-1 text-sm'} data-testid={testId}>
      {lines.map(l => (
        <div key={l.part} className={compact ? 'flex gap-1.5' : 'grid grid-cols-[9rem_1fr] gap-2'}>
          <dt className={compact ? 'w-24 shrink-0 font-medium' : 'text-muted-foreground'}>{l.label}</dt>
          <dd className={compact ? 'min-w-0 flex-1' : 'font-medium text-foreground'}>{l.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Copies the note as plain text, after the same reminder Reports give before notes leave the app. */
export function CopySessionNoteButton({ note, studentName }: { note: WholeSessionNote | null; studentName?: string }) {
  const { toast } = useToast();
  const copy = async () => {
    if (!note) return;
    const ok = window.confirm(
      `This note is about ${studentName || 'this student'} and is plain text once it leaves the app. ` +
        'Paste it only somewhere your district approves for student records. Continue?',
    );
    if (!ok) return;
    try {
      await navigator.clipboard.writeText(wholeSessionNoteText(note));
      toast({ title: 'Session note copied', description: 'Paste it into your notes or a report.' });
    } catch {
      toast({ title: "Couldn't copy", description: 'Select the text and copy it instead.', variant: 'destructive' });
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={copy} disabled={!note}>
      <Copy className="mr-1.5 h-4 w-4" aria-hidden />
      Copy
    </Button>
  );
}

/** The whole session's note: header, a block per goal in session order, then the General Notes. */
export function WholeSessionNoteView({ note, compact = false }: { note: WholeSessionNote | null; compact?: boolean }) {
  if (!note) return <p className="text-sm text-muted-foreground">{NO_SESSION_NOTE}</p>;
  return (
    <div className={compact ? 'space-y-2 text-xs' : 'space-y-3 text-sm'} data-testid="whole-session-note">
      <div className="font-medium">
        {note.header.map(h => <p key={h}>{h}</p>)}
      </div>
      {note.attendance && <p><span className="font-medium">Attendance:</span> {note.attendance}</p>}
      {note.goals.map(block => (
        <section key={block.goalId} className="space-y-1">
          <h4 className="font-semibold text-primary">{block.goalName}</h4>
          <GoalNoteLines lines={block.lines} compact={compact} />
        </section>
      ))}
      {note.general && (
        <div>
          <p className="font-medium">{note.attendance ? 'Note' : 'General notes'}</p>
          <p className="whitespace-pre-wrap break-words">{note.general}</p>
        </div>
      )}
    </div>
  );
}
