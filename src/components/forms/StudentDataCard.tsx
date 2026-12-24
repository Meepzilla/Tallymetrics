
'use client';

import React from 'react';
import type { GoalDataUpdater, ServiceType, Student, StudentSessionState, Goal } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { NotesTextarea } from '@/components/ui/notes-textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Users, XCircle, Eye, EyeOff, Timer } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { freshGoalData } from '@/lib/data-entry-session';
import SessionStudentLink from '@/components/sessions/SessionStudentLink';
import SessionNotePreview from '@/components/sessions/SessionNotePreview';
import MissedSessionDialog from '@/components/data-entry/MissedSessionDialog';
import ServiceMinutesField from '@/components/ServiceMinutesField';
import type { MissedReason } from '@/lib/attendance';
import GoalDataInputComponent from '@/components/forms/goal-data-input';
import AccessBarriersField from '@/components/AccessBarriersField';
import type { AccessBarrier } from '@/lib/communication-trials';

interface StudentDataCardProps {
  student: Student;
  state: StudentSessionState;
  slotIndex: number;
  isStudentFocused: boolean;
  availableStudentsForDropdown: Student[];
  dataEntrySelectedStudentIds: string[];
  dataEntryShowArchivedByStudentId: Record<string, boolean>;
  dataEntryVisibleGoalCountByStudentId: Record<string, number>;
  dataEntryFocusedGoalIndexByStudentId: Record<string, number>;
  setDataEntryFocusedGoalIndexByStudentId: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setDataEntryFocusedStudentSlotIndex: (index: number) => void;
  openEditStudentModal: (student: Student) => void;
  handleStudentSelect: (studentId: string, index: number) => void;
  removeStudentSlot: (index: number) => void;
  handleInputChange: (studentId: string, field: 'activity' | 'notes', value: string) => void;
  /** The session's length from the shared start and end times; null while either is unset. */
  sessionDuration: number | null;
  /** The shared start and end times, for the whole-session note preview. */
  sessionTimes?: { time: string; endTime: string };
  handleServiceMinutesChange: (studentId: string, next: Partial<Record<ServiceType, number>> | undefined) => void;
  handleAccessBarriersChange: (studentId: string, next: AccessBarrier[] | undefined) => void;
  setDataEntryShowArchivedByStudentId: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setDataEntryVisibleGoalCountByStudentId: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  handleGoalDataChange: (studentId: string, goalId: string, updatedField: string, newData: GoalDataUpdater) => void;
  handleMoveGoal: (studentId: string, goalId: string, direction: 'up' | 'down') => void;
  isStudentAccessLocked: boolean;
  recordMissedSession: (studentId: string, reason: MissedReason, note: string) => Promise<boolean>;
  hasUnsaved?: boolean;
}

const StudentDataCard: React.FC<StudentDataCardProps> = ({
  student,
  state,
  slotIndex,
  isStudentFocused,
  availableStudentsForDropdown,
  dataEntrySelectedStudentIds,
  dataEntryShowArchivedByStudentId,
  dataEntryVisibleGoalCountByStudentId,
  dataEntryFocusedGoalIndexByStudentId,
  setDataEntryFocusedGoalIndexByStudentId,
  setDataEntryFocusedStudentSlotIndex,
  openEditStudentModal,
  handleStudentSelect,
  removeStudentSlot,
  handleInputChange,
  sessionDuration,
  sessionTimes,
  handleServiceMinutesChange,
  handleAccessBarriersChange,
  setDataEntryShowArchivedByStudentId,
  setDataEntryVisibleGoalCountByStudentId,
  handleGoalDataChange,
  handleMoveGoal,
  isStudentAccessLocked,
  recordMissedSession,
  hasUnsaved,
}) => {
  const showArchived = dataEntryShowArchivedByStudentId[student.id] || false;
  const allStudentGoals = state.originalGoalHeaders;
  const archivedGoalCount = allStudentGoals.filter(g => g.isArchived).length;
  const filteredStudentGoals = allStudentGoals.filter(g => !g.isArchived || showArchived);
  const visibleGoalCount = dataEntryVisibleGoalCountByStudentId[student.id] ?? 10;
  const displayedGoals = filteredStudentGoals.slice(0, visibleGoalCount);
  const hasRunningTimer = Object.values(state.goalData ?? {}).some(
    d => Boolean(d?.runningSince || d?.timerStartedAt || d?.cueGivenAt),
  );

  const handleSetGoalFocus = (goal: Goal) => {
    const visibleGoals = allStudentGoals.filter(g => !g.isArchived || dataEntryShowArchivedByStudentId[student.id]);
    const newIndex = visibleGoals.findIndex(g => g.id === goal.id);
    if (newIndex !== -1) {
      setDataEntryFocusedStudentSlotIndex(slotIndex);
      setDataEntryFocusedGoalIndexByStudentId(prev => ({...prev, [student.id]: newIndex}));
    }
  };

  return (
    <Card
      id={`student-card-slot-${slotIndex}`}
      className={cn(
        'relative flex flex-col transition-all duration-300 ease-in-out shadow-md flex-shrink-0 h-[var(--student-card-height,800px)] w-[350px] sm:w-[450px]',
        isStudentFocused && 'ring-2 ring-primary ring-offset-2 shadow-xl'
      )}
      onClick={() => setDataEntryFocusedStudentSlotIndex(slotIndex)}
    >
      <CardHeader className="bg-muted/50 p-3 space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 w-full">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 min-h-11 min-w-11 p-0 flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                openEditStudentModal(student);
              }}
              title={`Manage ${student.name}'s goals and info (Alt+E)`}
              aria-label={`Manage ${student.name}'s goals and info`}
            >
              <Users className="h-5 w-5 text-primary" />
            </Button>
            {/* One box, as before: the name opens the student's profile, the arrow changes the student in the slot.
                While access is locked the name is plain text, as the arrow is disabled. */}
            <div className="flex min-w-0 flex-grow items-center rounded-md border border-input bg-background">
              {isStudentAccessLocked ? (
                <span className="min-w-0 flex-grow truncate px-3 py-2 text-sm opacity-50">{student.name}</span>
              ) : (
                <SessionStudentLink studentId={student.id} name={student.name} className="min-w-0 flex-grow truncate px-3 py-2 text-sm" />
              )}
              <Select value={student.id} disabled={isStudentAccessLocked} onValueChange={(newStudentId) => handleStudentSelect(newStudentId, slotIndex)}>
                <SelectTrigger className="w-11 flex-shrink-0 justify-center border-0 bg-transparent" aria-label={`Student in slot ${slotIndex + 1}`}>
                  <div className="sr-only"><SelectValue placeholder="Select Student" /></div>
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value={student.id} key={student.id} disabled={dataEntrySelectedStudentIds.includes(student.id) && student.id !== student.id}>
                    {student.name}
                  </SelectItem>
                  {availableStudentsForDropdown.map(s => (
                    <SelectItem value={s.id} key={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center">
            <MissedSessionDialog
              studentName={student.name}
              disabled={isStudentAccessLocked}
              onRecord={(reason, note) => recordMissedSession(student.id, reason, note)}
            />
            {dataEntrySelectedStudentIds.length > 0 && (
              <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); removeStudentSlot(slotIndex); }} className="h-8 w-8 min-h-11 min-w-11" title="Remove Student Slot" aria-label="Remove Student Slot">
                <XCircle className="h-5 w-5 text-red-500" />
              </Button>
            )}
          </div>
        </div>
        {(hasUnsaved || hasRunningTimer) && (
          <div className="flex flex-wrap items-center gap-1.5 pl-1" aria-live="polite">
            {hasUnsaved && (
              <Badge variant="outline" className="border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] px-1.5 py-0 font-medium inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden />
                Unsaved
              </Badge>
            )}
            {hasRunningTimer && (
              <Badge variant="destructive" className="text-[11px] px-1.5 py-0 font-medium inline-flex items-center gap-1 animate-pulse">
                <Timer className="h-3 w-3" aria-hidden />
                Timer running
              </Badge>
            )}
          </div>
        )}
      </CardHeader>
      {/* The scroll area's content wrapper is display: table by default, which lets wide content (e.g. with larger
          text on iPad) stretch past the card and get cut off; display: block keeps it to the card's width. */}
      <ScrollArea className="flex-1 min-h-0 [&_[data-radix-scroll-area-viewport]>div]:!block">
        <CardContent className="p-3 space-y-3">
          <div>
            <Label htmlFor={`activity-${student.id}`}>Activity</Label>
            <Input
              id={`activity-${student.id}`}
              placeholder="Describe the session activity"
              value={state.activity}
              onChange={(e) => handleInputChange(student.id, 'activity', e.target.value)}
              disabled={isStudentAccessLocked}
            />
          </div>

          {allStudentGoals.length === 0 ? (
            <p className="text-sm text-muted-foreground p-4 text-center border rounded-md">No goals assigned. Assign goals in Student Profile.</p>
          ) : displayedGoals.length === 0 && !showArchived ? (
            <p className="text-sm text-muted-foreground p-4 text-center border rounded-md">No active goals. Toggle &ldquo;Show Archived Goals&rdquo; below to view them.</p>
          ) : displayedGoals.length === 0 && showArchived ? (
            <p className="text-sm text-muted-foreground p-4 text-center border rounded-md">No goals (active or archived) for this student.</p>
          ) : (
            <div className="space-y-3">
                {displayedGoals.map((goal, index) => {
                  const isGoalFocused = isStudentFocused && (dataEntryFocusedGoalIndexByStudentId[student.id] ?? 0) === index;

                  return (
                    <GoalDataInputComponent
                      key={goal.id}
                      id={`goal-input-${student.id}-${goal.id}`}
                      goal={goal}
                      data={state.goalData[goal.id] || freshGoalData(goal)}
                      onChange={(updatedField, newData) => handleGoalDataChange(student.id, goal.id, updatedField, newData)}
                      isFocused={isGoalFocused}
                      onSetFocus={() => handleSetGoalFocus(goal)}
                      onMoveUp={() => handleMoveGoal(student.id, goal.id, 'up')}
                      onMoveDown={() => handleMoveGoal(student.id, goal.id, 'down')}
                      canMoveUp={index > 0}
                      canMoveDown={index < filteredStudentGoals.length - 1}
                      isArchived={goal.isArchived}
                      isLocked={isStudentAccessLocked}
                      studentName={student.name}
                      studentId={student.id}
                      studentIep={student.iep}
                    />
                  );
                })}
                {filteredStudentGoals.length > 10 && (
                  <div className="flex justify-center mt-2">
                    {visibleGoalCount < filteredStudentGoals.length ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDataEntryVisibleGoalCountByStudentId(prev => ({ ...prev, [student.id]: filteredStudentGoals.length }))}
                        className="text-xs min-h-11"
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5" />
                        Show More ({filteredStudentGoals.length - visibleGoalCount} more)
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDataEntryVisibleGoalCountByStudentId(prev => ({ ...prev, [student.id]: 10 }))}
                        className="text-xs min-h-11"
                      >
                        <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                        Show Less
                      </Button>
                    )}
                  </div>
                )}
            </div>
          )}

          <div>
            <Label htmlFor={`notes-${student.id}`}>General Session Notes</Label>
            <NotesTextarea
              id={`notes-${student.id}`}
              placeholder="Whole-session observations, participation, or carryover notes"
              value={state.notes}
              onValueChange={v => handleInputChange(student.id, 'notes', v)}
              rows={3}
              disabled={isStudentAccessLocked}
            />
          </div>
          <SessionNotePreview student={student} state={state} sessionTimes={sessionTimes} />
          <div role="group" aria-labelledby={`service-minutes-label-${student.id}`}>
            <p id={`service-minutes-label-${student.id}`} className="text-sm font-medium leading-none mb-1.5">Service Minutes</p>
            <ServiceMinutesField
              duration={sessionDuration}
              value={state.serviceMinutes}
              onChange={(next) => handleServiceMinutesChange(student.id, next)}
              idSuffix={student.id}
              disabled={isStudentAccessLocked}
            />
          </div>
          {state.originalGoalHeaders.some(g => !g.isArchived && (g.dataCaptureType || g.type) === 'COMMUNICATION_TRIALS') || state.accessBarriers?.length ? (
            <AccessBarriersField
              value={state.accessBarriers}
              onChange={next => handleAccessBarriersChange(student.id, next)}
              idSuffix={student.id}
              disabled={isStudentAccessLocked}
            />
          ) : null}
          {(archivedGoalCount > 0 || showArchived) && (
            <div className="flex items-center space-x-2 pt-2 border-t">
              <Switch
                id={`show-archived-${student.id}`}
                checked={showArchived}
                onCheckedChange={(checked) => setDataEntryShowArchivedByStudentId(prev => ({ ...prev, [student.id]: checked }))}
                disabled={isStudentAccessLocked}
              />
              <Label htmlFor={`show-archived-${student.id}`} className="text-xs text-muted-foreground">
                {showArchived ? `Showing Archived Goals (${archivedGoalCount})` : `Show Archived Goals (${archivedGoalCount})`}
              </Label>
            </div>
          )}
        </CardContent>
      </ScrollArea>
    </Card>
  );
};

export default StudentDataCard;

    