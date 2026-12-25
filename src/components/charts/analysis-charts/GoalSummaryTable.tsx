'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import type { Goal, SessionData, Student } from '@/lib/types';
import { buildProgressReport, type GoalProgress } from '@/lib/report-narrative';
import { AIM_STATUS_LABELS } from '@/lib/aim-line';
import { captureTypeOf, goalDirection } from '@/lib/goal-constants';
import { goalMeasureInfo } from '@/lib/goal-measures';
import { formatDateOnly, plural } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { fillNameBlanks } from '@/lib/goal-blanks';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatusPill } from '@/components/reports/ProgressReportDocument';
import { goalCardId } from '@/lib/report-filters';
import { buildGoalOutcomeComparison, type GoalOutcomeRow } from '@/lib/report-chart-views';
import { isGasGoal } from '@/lib/gas';
import ViewModeToggle from './ViewModeToggle';

// Reports → "At a glance": one row per goal in view, with the same progress status, latest value, average and
// target as the Progress Report, so the whole caseload of goals for a student can be read before the charts.
// Can be viewed as a table or as visual comparison bars; each goal's name jumps to its card under "Goal by Goal".
// In the bars, a goal scored by trials or prompt level shows how its responses split (correct, approximate, incorrect,
// or independent, prompted); any other goal shows its period average. Both carry the latest session and the target on the same scale.

const TREND_LABELS = { improving: 'Improving', declining: 'Declining', stable: 'Steady', 'too few': '—' } as const;

type SummaryMode = 'table' | 'bars';

interface Props {
  student: Student;
  goals: Goal[];
  /** The sessions held in the date range, oldest first. */
  sessions: SessionData[];
  /** Every session of the student, any date (aim line start, vocabulary totals). */
  history?: SessionData[];
}

/**
 * Normalizes a goal's numeric average, latest value, and target onto a 0..100 visual bar scale. A vocabulary
 * growth goal's values are a running total, so it has no average bar (as in the table and narrative): just the latest.
 */
export function goalVisualScale(g: GoalProgress) {
  const info = goalMeasureInfo(g.goal);
  const isGas = isGasGoal(g.goal);
  const min = isGas ? -2 : (info.min ?? 0);
  const values = g.points.map(p => p.value);
  const runningTotal = captureTypeOf(g.goal) === 'VOCABULARY_GROWTH';
  const avgNum = values.length && !runningTotal ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const latestNum = values.length ? values[values.length - 1] : null;
  const maxCandidate = Math.max(
    info.max ?? 0,
    ...values,
    g.target ?? 0,
    1,
  );
  const max = isGas ? 2 : (info.max ?? Math.ceil(maxCandidate * 1.15));
  const span = Math.max(max - min, 1);
  const toPct = (v: number | null | undefined) =>
    v === null || v === undefined || !Number.isFinite(v)
      ? null
      : Math.min(100, Math.max(0, ((v - min) / span) * 100));

  const avgBarPct = toPct(avgNum);
  const latestBarPct = toPct(latestNum);
  const targetMarkerPct = toPct(g.target);
  const metSharePct = g.target !== undefined && g.sessionCount > 0
    ? Math.round((g.metCount / g.sessionCount) * 100)
    : null;
  const isDecrease = goalDirection(g.goal) === 'decrease';

  return { hasData: values.length > 0, avgBarPct, latestBarPct, targetMarkerPct, metSharePct, isDecrease };
}

const OUTCOME_PARTS = [
  { key: 'correct', label: 'Correct', promptLabel: 'Independent', color: 'bg-[hsl(var(--chart-2))]' },
  { key: 'approximate', label: 'Approximate', promptLabel: 'Approximate', color: 'bg-[hsl(var(--chart-4))]' },
  { key: 'incorrect', label: 'Incorrect', promptLabel: 'Prompted', color: 'bg-[hsl(var(--chart-5))]' },
] as const;

/** One bar per goal: the response split for goals scored by trials or prompt level, the period average for the rest. */
function ComparisonBars({ rows, outcomes }: { rows: GoalProgress[]; outcomes: Map<string, GoalOutcomeRow> }) {
  const shown = rows.map(g => ({ g, outcome: outcomes.get(g.goal.id), scale: goalVisualScale(g) }));
  const legendParts = OUTCOME_PARTS.filter(part =>
    part.key === 'approximate' ? shown.some(r => (r.outcome?.approximate ?? 0) > 0) : outcomes.size > 0);
  const kinds = new Set([...outcomes.values()].map(o => o.scoredBy));
  // One color means correct and independent alike (and incorrect and prompted): the key names whichever are in view.
  const legendLabel = (part: (typeof OUTCOME_PARTS)[number]) =>
    part.key === 'approximate' || !kinds.has('prompts') ? part.label
      : kinds.has('trials') ? `${part.label} / ${part.promptLabel.toLowerCase()}` : part.promptLabel;
  const hasAverageBar = shown.some(r => !r.outcome && r.scale.avgBarPct !== null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {legendParts.map(part => (
          <span key={part.key} className="inline-flex items-center gap-1.5">
            <span className={cn('h-3 w-3 rounded-sm', part.color)} aria-hidden /> {legendLabel(part)}
          </span>
        ))}
        {hasAverageBar && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-sm bg-primary/80" aria-hidden /> Average (other goals)
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border-2 border-background bg-foreground ring-1 ring-foreground" aria-hidden /> Latest session
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-0.5 bg-foreground" aria-hidden /> Target
        </span>
      </div>
      <div className="divide-y divide-border">
        {shown.map(({ g, outcome, scale }) => {
          const { hasData, avgBarPct, latestBarPct, targetMarkerPct, metSharePct, isDecrease } = scale;
          const name = fillNameBlanks(g.goal);
          const parts = outcome
            ? OUTCOME_PARTS.filter(part => outcome[part.key] > 0)
                .map(part => ({ ...part, label: outcome.scoredBy === 'prompts' ? part.promptLabel : part.label }))
            : [];
          const barLabel = [
            ...(outcome ? parts.map(part => `${outcome[part.key]} ${part.label.toLowerCase()} (${outcome[`${part.key}Pct`]}%)`) : []),
            g.average && `average ${g.average}`,
            g.latest && `latest ${g.latest}`,
            g.targetLabel && `target ${g.targetLabel}`,
          ].filter(Boolean).join(', ');
          return (
            <div key={g.goal.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <a
                    href={`#${goalCardId(g.goal.id)}`}
                    className="font-medium text-sm underline-offset-2 hover:underline focus-visible:underline"
                  >
                    {name}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {g.typeLabel} · {g.measureLabel}
                    {isDecrease ? ' (lower is better)' : ''}
                    {outcome ? ` · ${plural(outcome.opportunities, outcome.scoredBy === 'prompts' ? 'response' : 'trial')} in ${plural(outcome.sessionCount, 'session')}` : ''}
                  </p>
                </div>
                <StatusPill status={g.status} />
              </div>

              {!hasData ? (
                <p className="text-xs text-muted-foreground">
                  {g.status === 'not-addressed' ? 'No sessions recorded for this goal in the selected dates.' : 'No scorable responses for this goal in the selected dates.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  <div className="relative h-5 w-full" role="img" aria-label={`${name}: ${barLabel}`}>
                    <div className="flex h-full w-full overflow-hidden rounded-md bg-muted">
                      {outcome ? parts.map(part => (
                        <div
                          key={part.key}
                          className={cn('h-full transition-all', part.color)}
                          style={{ width: `${(outcome[part.key] / outcome.opportunities) * 100}%` }}
                          title={`${part.label}: ${outcome[part.key]} (${outcome[`${part.key}Pct`]}%)`}
                        />
                      )) : avgBarPct !== null && (
                        <div
                          className="h-full rounded-md bg-primary/80 transition-all"
                          style={{ width: `${Math.max(avgBarPct, 2)}%` }}
                          title={`Average: ${g.average ?? '—'}`}
                        />
                      )}
                    </div>
                    {targetMarkerPct !== null && (
                      <div
                        className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 bg-foreground ring-1 ring-background"
                        style={{ left: `${targetMarkerPct}%` }}
                        title={`Target: ${g.targetLabel ?? ''}`}
                      />
                    )}
                    {latestBarPct !== null && (
                      <div
                        className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow"
                        style={{ left: `${latestBarPct}%` }}
                        title={`Latest: ${g.latest ?? '—'}`}
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                      {outcome && parts.map(part => (
                        <span key={part.key}>{part.label}: <strong className="font-medium text-foreground">{outcome[part.key]}</strong> ({outcome[`${part.key}Pct`]}%)</span>
                      ))}
                      {g.average !== null && <span>{outcome ? 'Avg per session' : 'Avg'}: <strong className="font-medium text-foreground">{g.average}</strong></span>}
                      <span>Latest: <strong className="font-medium text-foreground">{g.latest ?? '—'}</strong></span>
                      {g.targetLabel && <span>Target: <strong className="font-medium text-foreground">{g.targetLabel}</strong></span>}
                    </div>
                    <div className="flex flex-wrap gap-x-3">
                      {metSharePct !== null && (
                        <span>Met target: <strong className="font-medium text-foreground">{g.metCount}/{g.sessionCount} ({metSharePct}%)</strong></span>
                      )}
                      <span>Trend: <strong className="font-medium text-foreground">{TREND_LABELS[g.trend]}</strong></span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function GoalSummaryTable({ student, goals, sessions, history }: Props) {
  const rows = useMemo(() => buildProgressReport({ student, goals, sessions, history }), [student, goals, sessions, history]);
  const outcomes = useMemo(
    () => new Map(buildGoalOutcomeComparison(sessions, goals).map(row => [row.goalId, row])),
    [sessions, goals],
  );
  const [mode, setMode] = useState<SummaryMode>('table');

  if (rows.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>At a glance</CardTitle>
            <CardDescription>
              {mode === 'table'
                ? 'Every goal in view for the selected dates. Tap a goal\'s name to jump to its chart below.'
                : 'How responses split for each goal in the selected dates (or the average, for goals such as counts and ratings), with the latest session and the target. Tap a goal\'s name to jump to its chart.'}
            </CardDescription>
          </div>
          <ViewModeToggle
            label="At a glance display mode"
            className="self-start sm:shrink-0"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'table', label: 'Summary Table', icon: <Table2 className="h-3.5 w-3.5" aria-hidden /> },
              { value: 'bars', label: 'Comparison Bars', icon: <BarChart3 className="h-3.5 w-3.5" aria-hidden /> },
            ]}
          />
        </div>
      </CardHeader>
      <CardContent>
        {mode === 'table' ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Goal</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Latest</TableHead>
                <TableHead>Average</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Target met</TableHead>
                <TableHead>Trend</TableHead>
                <TableHead>Aim line</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(g => (
                <TableRow key={g.goal.id}>
                  <TableCell className="font-medium">
                    <a href={`#${goalCardId(g.goal.id)}`} className="underline-offset-2 hover:underline focus-visible:underline">
                      {fillNameBlanks(g.goal)}
                    </a>
                    <span className="block text-xs font-normal text-muted-foreground">{g.typeLabel}</span>
                  </TableCell>
                  <TableCell><StatusPill status={g.status} /></TableCell>
                  <TableCell>
                    {g.latest ?? '—'}
                    {g.latest && g.latestDate && <span className="block text-xs text-muted-foreground">{formatDateOnly(g.latestDate)}</span>}
                  </TableCell>
                  <TableCell>{g.average ?? '—'}</TableCell>
                  <TableCell>{g.targetLabel ?? '—'}</TableCell>
                  <TableCell>{g.target !== undefined && g.sessionCount ? `${g.metCount} of ${g.sessionCount}` : '—'}</TableCell>
                  <TableCell>{TREND_LABELS[g.trend]}</TableCell>
                  <TableCell>{g.aimStatus ? AIM_STATUS_LABELS[g.aimStatus] : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <ComparisonBars rows={rows} outcomes={outcomes} />
        )}
      </CardContent>
    </Card>
  );
}
