import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { prepareLoadedData } from '@/lib/data-migrations';
import { captureTypeOf } from '@/lib/goal-constants';
import { hasTemplateGoal } from '@/lib/goal-templates';
import { DEFAULT_GOAL_TEMPLATES } from '@/lib/goal-constants/seed-bank';
import type { GoalTemplate, Student } from '@/lib/types';

// Built-in goals moved to the type that fits them (scripts/goal-bank-types.json). Stored templates follow;
// goals already on a student never change.
const reviewed = JSON.parse(readFileSync('scripts/goal-bank-types.json', 'utf8')) as Record<string, { type: string; dataCaptureType?: string }>;
const current = (bankId: string) => DEFAULT_GOAL_TEMPLATES.find(t => t.bankId === bankId)!;
const [bankId] = Object.entries(reviewed).find(([, o]) => o.type === 'COMMUNICATION_OPPORTUNITIES')!;
const stored = (over: Partial<GoalTemplate> = {}) => ({
  ...current(bankId), id: 'tpl', userId: 'u', createdAt: new Date(), type: 'DISCRETE_TRIALS', sessionTargetValue: 90,
  smartGoalPrompt: 'My own description.', ...over,
}) as GoalTemplate;
const student = (templateId?: string) => ({
  id: 's', name: 'S', goals: [{ id: 'g', name: current(bankId).name, type: 'DISCRETE_TRIALS', smartGoal: 'Mine.', sessionTargetValue: 70, ...(templateId ? { templateId } : {}) }],
}) as unknown as Student;

describe('reviewed goal types', () => {
  it('are the types and capture methods of the built-in templates', () => {
    for (const [id, o] of Object.entries(reviewed)) {
      const template = current(id);
      if (template) {
        expect(template.type, id).toBe(o.type);
        expect(captureTypeOf(template), id).toBe(o.dataCaptureType ?? o.type);
      }
    }
  });

  it('move a stored template, keeping the target and description the user set', () => {
    const { templates } = prepareLoadedData([], [stored()], 'u');
    expect(templates.find(t => t.id === 'tpl')).toMatchObject({
      type: 'COMMUNICATION_OPPORTUNITIES', dataCaptureType: 'COMMUNICATION_OPPORTUNITIES',
      sessionTargetValue: 90, smartGoalPrompt: 'My own description.',
    });
  });

  it.each([['linked', 'tpl'], ['assigned before goals were linked', undefined]])('leave a student goal as it was (%s)', (_, templateId) => {
    const before = student(templateId);
    const prepared = prepareLoadedData([structuredClone(before)], [stored()], 'u');
    const after = (prepared.linkedStudents ?? prepared.students)[0];
    expect(after.goals[0]).toEqual({ ...before.goals[0], templateId: 'tpl' });
    expect(hasTemplateGoal(after, prepared.templates.find(t => t.id === 'tpl')!)).toBe(true);
  });
});

describe('goals reviewed a second time', () => {
  const id = Object.keys(reviewed).find(k => reviewed[k].type === 'COMMUNICATION_TRIALS' && current(k))!;

  it.each(['DISCRETE_TRIALS', 'COMMUNICATION_OPPORTUNITIES'] as const)('takes a stored copy there from %s', type => {
    const copy = { ...current(id), id: 't', userId: 'u', createdAt: new Date(), type, sessionTargetValue: 90 } as GoalTemplate;
    const { templates } = prepareLoadedData([], [copy], 'u');
    expect(templates.find(t => t.id === 't')).toMatchObject({ type: 'COMMUNICATION_TRIALS', sessionTargetValue: 90 });
  });

  it('migrates an AAC goal with separate dataCaptureType from pre-6.4.0 and 6.4.1 without touching user overrides or student goals', () => {
    const aacId = Object.keys(reviewed).find(k => reviewed[k].type === 'AAC' && reviewed[k].dataCaptureType === 'COMMUNICATION_TRIALS' && current(k))!;
    const tpl = current(aacId);
    const pre640 = { ...tpl, id: 'pre', userId: 'u', createdAt: new Date(), type: 'AAC', dataCaptureType: undefined, sessionTargetValue: 85 } as GoalTemplate;
    const v641 = { ...tpl, id: 'v641', userId: 'u', createdAt: new Date(), type: 'COMMUNICATION_TRIALS', dataCaptureType: undefined, sessionTargetValue: 85 } as GoalTemplate;
    const userOverride = { ...tpl, id: 'ov', userId: 'u', createdAt: new Date(), type: 'COMMUNICATION_TRIALS', dataCaptureType: 'QUALITATIVE_OBSERVATION', sessionTargetValue: 4 } as GoalTemplate;
    const s = {
      id: 's1', name: 'S', goals: [{ id: 'g1', name: tpl.name, type: 'COMMUNICATION_TRIALS', smartGoal: 'Mine.', sessionTargetValue: 70, templateId: 'v641' }],
    } as unknown as Student;

    const prepared = prepareLoadedData([structuredClone(s)], [pre640, v641, userOverride], 'u');
    expect(prepared.templates.find(t => t.id === 'pre')).toMatchObject({ type: 'AAC', dataCaptureType: 'COMMUNICATION_TRIALS', sessionTargetValue: 85 });
    expect(prepared.templates.find(t => t.id === 'v641')).toMatchObject({ type: 'AAC', dataCaptureType: 'COMMUNICATION_TRIALS', sessionTargetValue: 85 });
    expect(prepared.templates.find(t => t.id === 'ov')).toMatchObject({ type: 'AAC', dataCaptureType: 'QUALITATIVE_OBSERVATION', sessionTargetValue: 4 });
    expect((prepared.linkedStudents ?? prepared.students)[0].goals[0]).toEqual(s.goals[0]);
  });

  it('settles after one load, so no stored copy is updated again', () => {
    const first = prepareLoadedData([], [], 'u').templates;
    expect(prepareLoadedData([], structuredClone(first), 'u').templatesChanged).toBe(false);
  });
});
