import { describe, expect, it } from 'vitest';
import { prepareLoadedData } from '../data-migrations';
import { captureTypeOf, defaultTemplateKey } from '../goal-constants';
import { DEFAULT_GOAL_TEMPLATES } from '../goal-constants/seed-bank';
import { hasTemplateGoal } from '../goal-templates';
import { planSessionImport, type ImportedSession } from '../session-import';
import type { GoalTemplate, Student } from '../types';

// Built-in templates stored by an earlier version follow the category / data capture method split once, without
// losing what the user set, and what the user changes afterwards stays.
const builtIn = (name: string) => DEFAULT_GOAL_TEMPLATES.find(t => t.name === name)!;
const copy = (name: string, over: Partial<GoalTemplate> = {}) =>
  ({ ...builtIn(name), id: 't', userId: 'u', createdAt: new Date(0), defaultKey: name, ...over }) as GoalTemplate;
const load = (templates: GoalTemplate[], students: Student[] = []) => prepareLoadedData(students, structuredClone(templates), 'u');
const loaded = (template: GoalTemplate) => load([template]).templates.find(t => t.id === 't')!;

const REQUEST = 'AAC: Use device to make a request'; // AAC, captured by Communication Trials
const COMBINE = 'AAC: Combine 2 symbols to create a message'; // AAC, captured by Language Expression
const STORY = 'Retell a short story with 3 key elements';

describe('stored copies whose category moved but not their data capture method', () => {
  it('keep the target, direction and description the user set, for every built-in template', () => {
    // As 6.4.1 to 6.4.3 stored them: the capture method was the type.
    const split = DEFAULT_GOAL_TEMPLATES.filter(t => captureTypeOf(t) !== t.type);
    expect(split.length).toBeGreaterThan(200);
    const stored = split.map((t, i) => ({
      ...copy(t.name), id: `t${i}`, type: captureTypeOf(t), dataCaptureType: i % 2 ? captureTypeOf(t) : undefined,
      sessionTargetValue: 7, smartGoalPrompt: 'My own description.', category: undefined,
    }) as GoalTemplate);
    const after = new Map(load(stored).templates.map(t => [t.id, t]));
    split.forEach((t, i) => expect(after.get(`t${i}`), t.name).toMatchObject({
      type: t.type, dataCaptureType: captureTypeOf(t), sessionTargetValue: 7, smartGoalPrompt: 'My own description.', category: t.category,
    }));
  });

  it('keep a direction the user set', () => {
    const name = 'Behavior: Increase requests for a break';
    expect(loaded(copy(name, { type: 'COMMUNICATION_COUNT', dataCaptureType: undefined, targetDirection: 'decrease' })).targetDirection).toBe('decrease');
  });
});

describe('what the user changes on an updated copy', () => {
  it('stays on later loads: category, capture method, description and a cleared skill area', () => {
    const updated = loaded(copy(COMBINE, { type: 'LANGUAGE_EXPRESSION', dataCaptureType: undefined }));
    expect(updated.type).toBe('AAC');
    const edited = { ...updated, type: 'LANGUAGE_EXPRESSION' as const, smartGoalPrompt: 'Mine.', category: undefined };
    expect(loaded(edited)).toEqual(edited);

    const sameMethod = { ...loaded(copy(REQUEST)), dataCaptureType: 'AAC' as const, sessionTargetValue: 60 };
    expect(loaded(sameMethod)).toEqual(sameMethod);
  });

  it('stays on a template the app added itself', () => {
    const added = load([]).templates.find(t => defaultTemplateKey(t) === COMBINE)!;
    const edited = { ...added, id: 't', type: 'LANGUAGE_EXPRESSION' as const, category: undefined };
    expect(loaded(edited)).toEqual(edited);
  });
});

describe('a built-in default that changes again after a copy was updated', () => {
  const earlier = { type: 'DISCRETE_TRIALS' as const, dataCaptureType: undefined, defaultMeasure: 'DISCRETE_TRIALS|DISCRETE_TRIALS' };

  it('moves a copy still on the earlier default, and leaves a retyped one', () => {
    expect(loaded(copy(REQUEST, { ...earlier, sessionTargetValue: 70 }))).toMatchObject({ type: 'AAC', dataCaptureType: 'COMMUNICATION_TRIALS', sessionTargetValue: 70 });
    expect(loaded(copy(REQUEST, { ...earlier, type: 'COGNITIVE' }))).toMatchObject({ type: 'COGNITIVE', defaultMeasure: 'AAC|COMMUNICATION_TRIALS' });
  });
});

describe('copies stored before 6.4.0', () => {
  it('move to the new capture method when an edit saved the old one explicitly', () => {
    expect(loaded(copy(REQUEST, { type: 'AAC', dataCaptureType: 'AAC', sessionTargetValue: 75, smartGoalPrompt: 'Mine.' })))
      .toMatchObject({ type: 'AAC', dataCaptureType: 'COMMUNICATION_TRIALS', sessionTargetValue: 75, smartGoalPrompt: 'Mine.' });
  });

  it('stay as they are where that type was never the default, so the user chose it', () => {
    const name = 'Use the AAC system to request, refuse, and comment';
    expect(captureTypeOf(builtIn(name))).toBe('COMMUNICATION_TRIALS');
    expect(loaded(copy(name, { type: 'AAC', dataCaptureType: 'AAC' }))).toMatchObject({ type: 'AAC', dataCaptureType: 'AAC' });
  });

  it('get the Story Elements target instead of keeping an accuracy one', () => {
    expect(loaded(copy(STORY, { type: 'LANGUAGE_EXPRESSION', dataCaptureType: undefined, sessionTargetValue: 80 })))
      .toMatchObject({ type: 'STORY_ELEMENTS', sessionTargetValue: 40 });
  });
});

describe('a goal made before the template changed category', () => {
  const goal = { id: 'g', name: REQUEST, type: 'COMMUNICATION_TRIALS', smartGoal: 'Mine.' };
  const student = (goals: object[]) => ({ id: 's', name: 'Ava', userId: 'u', createdAt: new Date(0), goals }) as unknown as Student;

  it('is still recognized and linked by its data capture method', () => {
    const template = loaded(copy(REQUEST));
    expect(hasTemplateGoal(student([goal]), template)).toBe(true);
    expect(hasTemplateGoal(student([{ ...goal, type: 'COGNITIVE' }]), template)).toBe(false);
    expect(load([template], [student([goal])]).linkedStudents![0].goals[0]).toEqual({ ...goal, templateId: 't' });
  });

  const session = (goals: { goalType: string; correct: number }[]) => ({
    studentId: 'x', studentName: 'Ava', date: '2026-08-01', time: '09:00', activity: '', notes: '', originalGoalHeaders: [], sourceSessionId: 'x1',
    goals: goals.map(g => ({ goalId: '', goalName: REQUEST, goalType: g.goalType, data: { correct: g.correct } })),
  }) as unknown as ImportedSession;
  const current = { ...goal, id: 'now', type: 'AAC', dataCaptureType: 'COMMUNICATION_TRIALS' };

  it('is matched to the current goal by a session import, not added again', () => {
    const plan = planSessionImport([student([current])], [], [session([{ goalType: 'COMMUNICATION_TRIALS', correct: 1 }])], 'u');
    expect(plan.addedGoalCount).toBe(0);
    expect(plan.sessions[0].goals[0].goalId).toBe('now');
  });

  it('never takes a goal another row matches by name and type', () => {
    const plan = planSessionImport([student([current])], [], [session([{ goalType: 'COMMUNICATION_TRIALS', correct: 1 }, { goalType: 'AAC', correct: 2 }])], 'u');
    expect(plan.addedGoalCount).toBe(1);
    expect(plan.sessions[0].goals[1].goalId).toBe('now');
  });
});
