// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import GoalCharts from '@/components/charts/analysis-charts/GoalCharts';
import DataSummary from '@/components/charts/analysis-charts/DataSummary';
import GasSummaryTable from '@/components/charts/analysis-charts/GasSummaryTable';
import GasTScoreLineChart from '@/components/charts/analysis-charts/GasTScoreLineChart';
import { VocabularyGrowthCharts } from '@/components/charts/analysis-charts/VocabularyGrowthCharts';
import ProgressReportDocument from '@/components/reports/ProgressReportDocument';
import ProgressReportChart from '@/components/reports/ProgressReportChart';
import { buildProgressReport } from '@/lib/report-narrative';
import { defaultCustomGoalType } from '@/lib/goal-types/custom';
import { commFunctionsFor, isUnknownCommFunction } from '@/lib/goal-constants';
import { session } from '@/lib/__tests__/helpers';
import type { Goal, SessionData, Student } from '@/lib/types';

vi.mock('@/hooks/use-student-data', () => ({ useStudentData: () => ({ students: [] }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!('ResizeObserver' in globalThis)) {
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  if (root) act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
});
function render(node: React.ReactNode) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(node));
  return container;
}

const student = { id: 'st1', name: 'Ava Smith', goals: [] } as unknown as Student;

describe('report accuracy UI fixes', () => {
  it('Item 3 & 18: GasSummaryTable uses custom GAS descriptions and GasTScoreLineChart notes per-session display when grouped', () => {
    const ct = {
      ...defaultCustomGoalType('ct-gas'),
      name: 'Custom GAS',
      kind: 'gas' as const,
      gas: { levelDescriptions: ['T-2', 'T-1', 'Type expected', 'T+1', 'T+2'] },
    };
    const g: Goal = {
      id: 'cg-1', name: 'Custom attainment', type: 'CUSTOM', dataCaptureType: 'CUSTOM',
      customTypeId: ct.id, customType: ct, smartGoal: '', sessionTargetValue: 0, baseline: 0,
    } as unknown as Goal;
    const s = [session({ date: '2026-10-01', goals: [{ goalId: 'cg-1', goalName: 'Custom attainment', goalType: 'CUSTOM', data: { gasLevel: 0 } }] })];
    const tbl = render(<GasSummaryTable sessions={s} goals={[g]} />);
    expect(tbl.textContent).toContain('Type expected');
    act(() => root?.unmount());
    root = null;
    container?.remove();
    const chart = render(<GasTScoreLineChart sessions={s} goals={[g]} grouping="week" />);
    expect(chart.textContent).toContain('Always shown per session date (not grouped by week).');
  });

  it('Item 6: ProgressReportChart scales Y-axis to include emerging communication functions above spontaneous values and max', () => {
    const commGoal: Goal = { id: 'g-cf', name: 'Comm uses', type: 'COMMUNICATION_FUNCTIONS', commMeasure: 'uses', smartGoal: '', sessionTargetValue: 4 } as Goal;
    const s = [session({
      date: '2026-10-01',
      goals: [{ goalId: 'g-cf', goalName: 'Comm uses', goalType: 'COMMUNICATION_FUNCTIONS', data: { commentingSpontaneous: 1, commentingEmerging: 12 } }],
    })];
    const [p] = buildProgressReport({ student, goals: [commGoal], sessions: s });
    const el = render(<ProgressReportChart progress={p} />);
    const numericTicks = [...el.querySelectorAll('text')]
      .map(t => Number(t.textContent))
      .filter(n => Number.isFinite(n));
    expect(Math.max(...numericTicks)).toBeGreaterThanOrEqual(12);
  });

  it('Item 8: DataSummary counts unanswered latency sessions for a selected latency goal', () => {
    const lat: Goal = { id: 'g-lat', name: 'Respond', type: 'BEHAVIOR_LATENCY', smartGoal: '', sessionTargetValue: 5, targetDirection: 'decrease' } as Goal;
    const s: SessionData[] = [
      session({ date: '2026-10-01', goals: [{ goalId: 'g-lat', goalName: 'Respond', goalType: 'BEHAVIOR_LATENCY', data: { latencies: [3, 4] } }] }),
      session({ date: '2026-10-08', goals: [{ goalId: 'g-lat', goalName: 'Respond', goalType: 'BEHAVIOR_LATENCY', data: { latencies: [null, null] } }] }),
    ];
    const el = render(<DataSummary studentSessions={s} selectedStudent={{ ...student, goals: [lat] }} selectedGoalId="g-lat" chartData={[]} />);
    const tile = (label: string) => [...el.querySelectorAll('span')].find(sp => sp.textContent === label)?.previousElementSibling?.textContent;
    expect(tile('Total Sessions')).toBe('2');
  });

  it('Item 9: ProgressReportDocument respects goal.plan.window and omits mastery rule for 1-session VOCABULARY_GROWTH', () => {
    const windowed: Goal = {
      id: 'g-w', name: 'Artic', type: 'ARTICULATION', smartGoal: 'Produce /s/', sessionTargetValue: 80, masterySessions: 3, plan: { window: 4 },
    } as unknown as Goal;
    const vocab: Goal = {
      id: 'g-v', name: 'Vocab', type: 'VOCABULARY_GROWTH', dataCaptureType: 'VOCABULARY_GROWTH', smartGoal: 'Add words', sessionTargetValue: 10, wordCategory: 'all', masterySessions: 1,
    } as unknown as Goal;
    const s = [session({ date: '2026-10-01', goals: [{ goalId: 'g-w', goalName: 'Artic', goalType: 'ARTICULATION', data: { correct: 8, incorrect: 2 } }] })];
    const progress = buildProgressReport({ student, goals: [windowed, vocab], sessions: s });
    const el = render(
      <ProgressReportDocument
        studentName="Ava Smith"
        periodLabel="Oct 2026"
        sessionCount={1}
        goals={progress}
        settings={{ preparedBy: '', organization: '', reportDate: '2026-10-31', showCharts: false, showNextSteps: false, showService: false }}
        edits={{ status: {}, comment: {} }}
      />,
    );
    expect(el.textContent).toContain('Mastery: target met in 3 of the last 4 sessions');
    expect(el.textContent).not.toContain('target met in 1 session in a row');
  });

  it('Item 10: custom rating goal carries min on GoalProgress and renders min tick in ProgressReportChart', () => {
    const ct = { ...defaultCustomGoalType('ct-rat'), name: 'Scale', kind: 'rating' as const, rating: { min: 1, max: 5 } };
    const ratingGoal: Goal = { id: 'g-r', name: 'Rate', type: 'CUSTOM', customType: ct, smartGoal: '', sessionTargetValue: 4 } as unknown as Goal;
    const s = [session({ date: '2026-10-01', goals: [{ goalId: 'g-r', goalName: 'Rate', goalType: 'CUSTOM', data: { rating: 3 } }] })];
    const [p] = buildProgressReport({ student, goals: [ratingGoal], sessions: s });
    expect(p.min).toBe(1);
    const el = render(<ProgressReportChart progress={p} />);
    const tickTexts = [...el.querySelectorAll('text')].map(t => t.textContent);
    expect(tickTexts).toContain('1');
    expect(tickTexts).toContain('3');
    expect(tickTexts).toContain('5');
  });

  it('Item 13: VocabularyGrowthCharts shows Other type for non-matching categories in the Word Bank table', () => {
    const verbGoal: Goal = { id: 'g-v', name: 'Verbs', type: 'VOCABULARY_GROWTH', wordCategory: 'verb', smartGoal: '' } as Goal;
    const s = session({ date: '2026-10-01', goals: [{ goalId: 'g-v', goalName: 'Verbs', goalType: 'VOCABULARY_GROWTH', data: { words: [{ word: 'dog', category: 'noun' }, { word: 'run', category: 'verb' }] } }] });
    const el = render(
      <VocabularyGrowthCharts
        goal={verbGoal}
        recorded={[{ session: s, label: 'Oct 1', data: s.goals[0].data }]}
      />,
    );
    expect(el.textContent).toContain('Other type');
    expect(el.textContent).toContain('Acquired');
  });

  it('Item 15: GoalCharts uses refused label for feeding goals and custom labels for custom accuracy goals in table view', () => {
    const feeding: Goal = { id: 'g-f', name: 'Try bites', type: 'FEEDING_SWALLOWING', smartGoal: '', sessionTargetValue: 80 } as Goal;
    const sFeed = [session({ date: '2026-10-01', goals: [{ goalId: 'g-f', goalName: 'Try bites', goalType: 'FEEDING_SWALLOWING', data: { trialsAccepted: 3, trialsRefused: 1 } }] })];
    const elFeed = render(<GoalCharts studentSessions={sFeed} goals={[feeding]} defaultView="table" />);
    expect(elFeed.textContent).toContain('Trials');
    expect(elFeed.textContent).toContain('1 refused');
    act(() => root?.unmount());
    root = null;
    container?.remove();

    const ct = {
      ...defaultCustomGoalType('ct-acc'),
      name: 'Custom Acc',
      kind: 'accuracy' as const,
      accuracy: { correctLabel: 'Independent', incorrectLabel: 'Missed', approximate: false },
    };
    const customAcc: Goal = { id: 'g-ca', name: 'Custom task', type: 'CUSTOM', customType: ct, smartGoal: '', sessionTargetValue: 80 } as unknown as Goal;
    const sAcc = [session({ date: '2026-10-01', goals: [{ goalId: 'g-ca', goalName: 'Custom task', goalType: 'CUSTOM', data: { correct: 4, incorrect: 2 } }] })];
    const elAcc = render(<GoalCharts studentSessions={sAcc} goals={[customAcc]} defaultView="table" />);
    expect(elAcc.textContent).toContain('2 missed');
    expect(elAcc.textContent).not.toContain('2 err');
  });

  it('Item 16: COMMUNICATION_FUNCTIONS renders Unknown in its dedicated chart while filtering it out of countable functions', () => {
    const commGoal: Goal = { id: 'g-cf', name: 'Functions', type: 'COMMUNICATION_FUNCTIONS', smartGoal: '', sessionTargetValue: 2 } as Goal;
    const data = { commentingSpontaneous: 2, unknownSpontaneous: 3 };
    const s = [session({ date: '2026-10-01', goals: [{ goalId: 'g-cf', goalName: 'Functions', goalType: 'COMMUNICATION_FUNCTIONS', data }] })];
    expect(commFunctionsFor([data]).filter(f => !isUnknownCommFunction(f.key)).some(f => f.key === 'unknown')).toBe(false);
    const el = render(<GoalCharts studentSessions={s} goals={[commGoal]} />);
    expect(el.textContent).toContain('Uses by function');
    expect(el.textContent).toContain('Unknown function per session');
  });

  it('Item 17: GoalCharts shows green-bar target caption for GAS goals in bar view', () => {
    const gas: Goal = { id: 'g-g', name: 'GAS', type: 'GOAL_ATTAINMENT_SCALE', smartGoal: '', sessionTargetValue: 0 } as Goal;
    const s = [session({ date: '2026-10-01', goals: [{ goalId: 'g-g', goalName: 'GAS', goalType: 'GOAL_ATTAINMENT_SCALE', data: { gasLevel: 1 } }] })];
    const el = render(<GoalCharts studentSessions={s} goals={[gas]} defaultView="bar" />);
    expect(el.textContent).toContain('Green bars met the target (level 0 (expected outcome)).');
  });
});
