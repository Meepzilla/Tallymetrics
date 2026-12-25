import { describe, expect, it } from 'vitest';
import { meetsTarget } from '../goal-measures';
import { buildNarrative, buildProgressReport } from '../report-narrative';
import { goal, session } from './helpers';
import type { Student } from '../types';

describe('a target finer than the shown value', () => {
  const rate = goal({ type: 'BEHAVIOR_FREQUENCY' });
  it('is met by a value that reaches it before rounding, in either direction', () => {
    expect(meetsTarget({ ...rate, targetDirection: 'decrease' }, 0.25, 0.25)).toBe(true);
    expect(meetsTarget({ ...rate, targetDirection: 'increase' }, 0.34, 0.34)).toBe(true);
    expect(meetsTarget({ ...rate, targetDirection: 'decrease' }, 0.4, 0.25)).toBe(false);
    expect(meetsTarget({ ...rate, targetDirection: 'increase' }, 0.2, 0.34)).toBe(false);
  });
});

describe('a goal worked on with nothing to score', () => {
  const trials = goal({ id: 'g1', name: 'Request', type: 'COMMUNICATION_TRIALS', sessionTargetValue: 80 });
  const other = goal({ id: 'g2', name: 'Never worked on', type: 'ARTICULATION' });
  const student = { id: 'st1', name: 'Ava', userId: 'u', createdAt: '2026-01-01', goals: [trials, other] } as unknown as Student;
  const sessions = [session({
    goals: [{ goalId: 'g1', goalName: 'Request', goalType: 'COMMUNICATION_TRIALS', data: { trials: [{ mode: 'device', support: 'I', outcome: 'declined' }] } }],
  })];

  it('is not reported as not worked on', () => {
    const [worked, never] = buildProgressReport({ student, goals: [trials, other], sessions });
    expect(worked.status).toBe('too-few');
    expect(worked.nextStep).toBe('More sessions are needed before a trend can be judged.');
    expect(never.status).toBe('not-addressed');
  });

  it('is described as having no scorable responses in the narrative', () => {
    const text = buildNarrative({ student, goals: [trials, other], sessions });
    expect(text).toMatch(/1 had no scorable responses \(Goal 1\); 1 had no data \(Goal 2\)/);
    expect(buildNarrative({ student, goals: [trials, other], sessions, options: { style: 'brief' } })).toMatch(/Request: no scorable responses this period/);
  });
});
