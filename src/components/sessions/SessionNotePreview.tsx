'use client';

import React, { useState } from 'react';
import type { Student, StudentSessionState } from '@/lib/types';
import { sessionFromState } from '@/lib/data-entry-session';
import { wholeSessionNote } from '@/lib/session-result';
import { useSessionDate } from '@/components/forms/session-date-context';
import { CopySessionNoteButton, WholeSessionNoteView } from './SessionNoteView';
import SoapNoteForm from './SoapNoteForm';

/**
 * Data Entry: the whole-session note for the student and session in progress. It is built from the session exactly
 * as Save would build it (sessionFromState), so it reads word for word as Session Details will after saving. Only
 * worked out while open.
 */
export default function SessionNotePreview({ student, state, sessionTimes }: {
  student: Student;
  state: StudentSessionState;
  sessionTimes?: { time: string; endTime: string };
}) {
  const [open, setOpen] = useState(false);
  const date = useSessionDate() ?? new Date();
  const note = open
    ? wholeSessionNote(sessionFromState(state, { date, time: sessionTimes?.time ?? '', endTime: sessionTimes?.endTime ?? '' }), student)
    : null;
  return (
    <details className="rounded-md border px-3 py-1" data-testid="session-note-preview" onToggle={e => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium">Session note preview</summary>
      {open && (
        <div className="space-y-2 pb-2">
          <div className="flex flex-wrap justify-end gap-2">
            <SoapNoteForm note={note} studentName={student.name} compact />
            <CopySessionNoteButton note={note} studentName={student.name} />
          </div>
          <WholeSessionNoteView note={note} compact />
        </div>
      )}
    </details>
  );
}
