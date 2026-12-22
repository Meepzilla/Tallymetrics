
'use client';

import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ChevronDown, ChevronUp, Edit2, Lock, LockOpen } from 'lucide-react';
import { format } from 'date-fns';
import { formatTime12 } from '@/components/ui/time-picker';
import { sessionMinutes } from '@/lib/helpers';
import SessionDateTimePickers from './SessionDateTimePickers';

interface DataEntryHeaderCardProps {
  isHeaderCardCollapsed: boolean;
  setIsHeaderCardCollapsed: (collapsed: boolean) => void;
  dataEntrySessionDate: Date | undefined;
  setDataEntrySessionDate: (date: Date | undefined) => void;
  dataEntrySessionTime: string;
  setDataEntrySessionTime: (time: string) => void;
  dataEntrySessionEndTime: string;
  setDataEntrySessionEndTime: (time: string) => void;
  /** Reset Time to Now (today, now, and the date and times follow "now" again). */
  onResetToNow?: () => void;
  /** Reset Time to Before (today, the 30-minute chunk that just ended). */
  onResetToBefore?: () => void;
  isStudentAccessLocked: boolean;
  setIsStudentAccessLocked: (locked: boolean) => void;
}

function buildCollapsedSummary(date: Date | undefined, start: string, end: string): string {
  const parts: string[] = [];
  if (date && !Number.isNaN(date.getTime())) parts.push(format(date, 'MMM d'));
  const startLabel = start ? formatTime12(start) : '';
  const endLabel = end ? formatTime12(end) : '';
  const duration = sessionMinutes({ time: start, endTime: end });
  if (startLabel && endLabel) {
    const timeRange = `${startLabel}–${endLabel}`;
    parts.push(duration !== null ? `${timeRange} (${duration}m)` : timeRange);
  } else if (startLabel) {
    parts.push(startLabel);
  }
  return parts.join(' · ');
}

const DataEntryHeaderCard: React.FC<DataEntryHeaderCardProps> = ({
  isHeaderCardCollapsed,
  setIsHeaderCardCollapsed,
  dataEntrySessionDate,
  setDataEntrySessionDate,
  dataEntrySessionTime,
  setDataEntrySessionTime,
  dataEntrySessionEndTime,
  setDataEntrySessionEndTime,
  onResetToNow,
  onResetToBefore,
  isStudentAccessLocked,
  setIsStudentAccessLocked,
}) => {
  const collapsedSummary = isHeaderCardCollapsed
    ? buildCollapsedSummary(dataEntrySessionDate, dataEntrySessionTime, dataEntrySessionEndTime)
    : '';

  return (
    <Card className="shadow-lg flex-shrink-0">
      <CardHeader>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <Edit2 className="h-7 w-7 text-primary shrink-0" />
              <CardTitle role="heading" aria-level={1} className="text-2xl font-bold">Data Entry</CardTitle>
            </div>
            {isHeaderCardCollapsed && collapsedSummary && (
              <span className="text-sm text-muted-foreground tabular-nums" data-testid="collapsed-session-summary">
                {collapsedSummary}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isHeaderCardCollapsed && isStudentAccessLocked && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 border-destructive/50 text-destructive hover:bg-destructive/10"
                onClick={() => setIsStudentAccessLocked(false)}
                aria-label="Student Access Locked. Tap to unlock."
                title="Student Access Lock is on — click to unlock"
              >
                <Lock className="h-4 w-4 sm:mr-1.5" aria-hidden />
                <span className="hidden sm:inline">Locked — Unlock</span>
                <span className="sr-only sm:hidden">Locked</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="coarse:min-h-11 coarse:min-w-11"
              onClick={() => setIsHeaderCardCollapsed(!isHeaderCardCollapsed)}
              title={isHeaderCardCollapsed ? "Expand Header" : "Collapse Header"}
            >
              {isHeaderCardCollapsed ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
              <span className="sr-only">{isHeaderCardCollapsed ? "Expand Header" : "Collapse Header"}</span>
            </Button>
          </div>
        </div>
        {!isHeaderCardCollapsed && (
          <CardDescription>Record session data for students. Use hotkeys for speed.</CardDescription>
        )}
      </CardHeader>
      {!isHeaderCardCollapsed && (
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
             <SessionDateTimePickers
              dataEntrySessionDate={dataEntrySessionDate}
              setDataEntrySessionDate={setDataEntrySessionDate}
              dataEntrySessionTime={dataEntrySessionTime}
              setDataEntrySessionTime={setDataEntrySessionTime}
              dataEntrySessionEndTime={dataEntrySessionEndTime}
              setDataEntrySessionEndTime={setDataEntrySessionEndTime}
              onResetToNow={onResetToNow}
              onResetToBefore={onResetToBefore}
              locked={isStudentAccessLocked}
            />
            <div className="flex items-center space-x-2 border p-2 rounded-md bg-muted/50">
              {isStudentAccessLocked ? <Lock className="h-5 w-5 text-destructive" /> : <LockOpen className="h-5 w-5 text-green-500" />}
              <Label htmlFor="student-access-lock" className="text-sm font-medium">
                Student Access Lock
              </Label>
              <Switch
                id="student-access-lock"
                checked={isStudentAccessLocked}
                onCheckedChange={setIsStudentAccessLocked}
                aria-label="Toggle Student Access Lock"
              />
            </div>
          </div>

          {/* Hidden on touch screens without a keyboard (iPad, phone), where hotkeys can't be used. */}
          <p className="text-sm text-muted-foreground touch:hidden">
            Hotkeys: 1-4 Focus slots | A/Alt+A Cycle Students | S/Alt+S Cycle Goals | C/N/B for counts | D/V/G/P/I for prompts | Ctrl+Enter Save Student | Ctrl+Shift+Enter Save All. See Help.
          </p>
        </CardContent>
      )}
    </Card>
  );
};

export default DataEntryHeaderCard;
