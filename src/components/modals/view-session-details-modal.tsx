
'use client';

import { barrierLabel, cleanBarriers, studentModes } from '@/lib/communication-trials';
import { firstName, goalSessionLine, wholeSessionNote } from '@/lib/session-result';
import type { Goal } from '@/lib/types';
import { CopySessionNoteButton, GoalNoteLines, WholeSessionNoteView } from '@/components/sessions/SessionNoteView';
import SessionStudentLink from '@/components/sessions/SessionStudentLink';
import SoapNoteForm from '@/components/sessions/SoapNoteForm';
import { useStudentData } from '@/hooks/use-student-data';
import React from 'react';
import GenericModal from './generic-modal';
import { Button } from '@/components/ui/button';
import type { SessionData } from '@/lib/types';
import { formatDate, formatDataValue, goalStatement, goalTypeLabel } from '@/lib/helpers';
import { STORY_PARTS, STORY_PART_NOT_ASSESSED } from '@/lib/goal-constants';
import { PROMPT_TYPES } from '@/lib/promptConstants';

// Story parts marked not assessed are stored as STORY_PART_NOT_ASSESSED; shown in words rather than the number.
const STORY_PART_KEYS = new Set<string>(STORY_PARTS.map(p => p.key));
const showValue = (key: string, value: unknown) =>
  STORY_PART_KEYS.has(key) && Number(value) === STORY_PART_NOT_ASSESSED ? 'N/A (not assessed)' : formatDataValue(value);
import { Badge } from '@/components/ui/badge';
import { ServiceMinutesSummary } from '@/components/ServiceMinutesField';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Activity, CalendarDays, Clock, FileText, Target, Info } from 'lucide-react';

interface ViewSessionDetailsModalProps {
  session: SessionData | null;
  isOpen: boolean;
  onClose: () => void;
}

// Communication Trials: the rows, context and next step are read through the generated session note instead.
const NOTE_KEYS = new Set(['trials', 'context', 'nextStep', 'numberOfTrials']);
// Stored with the data but not data points: Data Entry's worked-on marker, and what converting a count to trials
// keeps (count-to-trials.ts).
const INTERNAL_KEYS = new Set(['recorded', 'countConverted', 'previousTrials']);
// A count converted to trials keeps its count fields so the goal can switch back (count-to-trials.ts); shown as
// trials, they aren't this session's data points.
const COUNT_KEYS = new Set(['count', 'occurrenceTimes', 'observationMinutes']);
const PROMPT_KEYS = new Set<string>(PROMPT_TYPES);

/** Whether a goal data field is shown for a goal recorded as `capture`. */
function shownField(key: string, capture: string, data: Record<string, unknown>): boolean {
  if (INTERNAL_KEYS.has(key)) return false;
  if (capture === 'COMMUNICATION_TRIALS' && (NOTE_KEYS.has(key) || PROMPT_KEYS.has(key))) return false;
  return !(data.countConverted !== undefined && COUNT_KEYS.has(key) && (capture === 'COMMUNICATION_TRIALS' || capture === 'COMMUNICATION_OPPORTUNITIES'));
}

export default function ViewSessionDetailsModal({ session, isOpen, onClose }: ViewSessionDetailsModalProps) {
  const { students } = useStudentData();
  if (!session) return null;
  const student = students.find(s => s.id === session.studentId);
  const modes = studentModes(student);
  // The whole-session note, written from the data on view (never stored).
  const note = wholeSessionNote(session, { name: session.studentName, commModes: student?.commModes }, student?.goals ?? []);
  const lineContext = { name: firstName(session.studentName), modes };

  return (
    <GenericModal
      isOpen={isOpen}
      onClose={onClose}
      title={<>Session Details: {student ? <SessionStudentLink studentId={student.id} name={session.studentName} /> : session.studentName}</>}
      description={`Review the recorded data for the session on ${formatDate(session.date)} at ${session.time}. `}
      size="xl"
      initialFocus="window"
    >
      <div>
        {/* The outer ScrollArea was removed. The GenericModal itself provides scrolling for its content. */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-xl flex items-center gap-2"><FileText className="h-6 w-6 text-primary"/>Session Note</CardTitle>
                <CopySessionNoteButton note={note} studentName={session.studentName} />
              </div>
              <CardDescription>Written from the data recorded in this session. Typed notes are quoted as entered.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap justify-end gap-2"><SoapNoteForm note={note} studentName={session.studentName} /></div>
              <WholeSessionNoteView note={note} />
            </CardContent>
          </Card>

          <Card className="bg-muted/30">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2"><Activity className="h-6 w-6 text-primary"/>Session Overview</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-muted-foreground"/>
                <strong>Date:</strong> {formatDate(session.date)}
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-muted-foreground"/>
                <strong>Time:</strong> {session.time} {session.endTime ? `- ${session.endTime}`: ''}
              </div>
              {session.serviceMinutes && (
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-muted-foreground"/>
                  <strong>Service minutes:</strong> <ServiceMinutesSummary session={session} />
                </div>
              )}
              {session.accessBarriers?.length ? (
                <div className="md:col-span-2 flex items-start gap-2">
                  <Info className="h-5 w-5 text-muted-foreground mt-0.5"/>
                  <div>
                    <strong>Access barriers:</strong> {cleanBarriers(session.accessBarriers).map(barrierLabel).join(', ')}
                    <p className="text-xs text-muted-foreground">Recorded with the session; not part of any score.</p>
                  </div>
                </div>
              ) : null}
              <div className="md:col-span-2 flex items-start gap-2">
                <FileText className="h-5 w-5 text-muted-foreground mt-0.5"/>
                <div>
                    <strong>Activity:</strong>
                    <p className="text-foreground">{session.activity || "N/A"}</p>
                </div>
              </div>
              <div className="md:col-span-2 flex items-start gap-2">
                 <Info className="h-5 w-5 text-muted-foreground mt-0.5"/>
                 <div>
                    <strong>General Notes:</strong>
                    <p className="text-foreground whitespace-pre-wrap">{session.notes || "No general notes."}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2"><Target className="h-5 w-5 text-primary"/>Goal Data</h3>
            {(session.goals ?? []).length === 0 ? (
              <p className="text-muted-foreground">No goal-specific data recorded for this session.</p>
            ) : (
              <div className="space-y-4">
                {(session.goals ?? []).map((goalData) => {
                  const originalGoal = session.originalGoalHeaders?.find(og => og.id === goalData.goalId);
                  return (
                    <Card key={goalData.goalId} className="overflow-hidden">
                      <CardHeader className="bg-card p-3">
                        <div className="flex justify-between items-center">
                           <h4 className="font-semibold text-md text-primary">{goalData.goalName}</h4>
                           {/* The type the data was recorded as (the goal's data capture type when it was saved). */}
                           <Badge variant="secondary">{goalTypeLabel(originalGoal || goalData.goalType)}</Badge>
                        </div>
                        {originalGoal?.smartGoal && <CardDescription className="text-xs mt-1 line-clamp-2">{goalStatement(originalGoal, student?.name, student?.iep)}</CardDescription>}
                      </CardHeader>
                      <CardContent className="p-3 text-sm space-y-1">
                        {(() => {
                          // The goal as recorded (its header saved with the session), else the student's goal, else its saved name.
                          const recordedAs = originalGoal ?? student?.goals?.find(g => g.id === goalData.goalId)
                            ?? ({ id: goalData.goalId, name: goalData.goalName, type: goalData.goalType, smartGoal: '' } as Goal);
                          const lines = goalSessionLine(recordedAs, goalData.data, lineContext);
                          if (!lines) return <p className="text-xs text-muted-foreground">Nothing recorded for this goal.</p>;
                          return <GoalNoteLines lines={lines} testId="session-note-details" />;
                        })()}
                        {/* "recorded" (the goal was worked on) and the count-to-trials markers are internal, not data points. */}
                        {Object.entries(goalData.data || {}).filter(([key]) => shownField(key, originalGoal?.dataCaptureType || originalGoal?.type || goalData.goalType, goalData.data || {})).map(([key, value]) => (
                          <div key={key} className="flex justify-between items-center">
                            <span className="text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span>
                            <span className="font-medium text-foreground text-right">
                                {showValue(key, value)}
                            </span>
                          </div>
                        ))}
                         {Object.keys(goalData.data || {}).length === 0 && <p className="text-xs text-muted-foreground">No specific data points recorded for this goal.</p>}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-4 mt-4 border-t">
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </GenericModal>
  );
}
