import { describe, expect, it } from 'vitest';
import { prepareLoadedData } from '../data-migrations';
import { fillNameBlanks } from '../goal-blanks';
import { DEFAULT_GOAL_TEMPLATES, applyDefaultTemplateTextUpdates } from '../goal-constants/seed-bank';
import { goalFromTemplate } from '../goal-templates';
import { goalStatement } from '../helpers';
import { matchExistingStudents } from '../student-import';
import type { GoalTemplate, Student } from '../types';

const byBankId = (id: string) => DEFAULT_GOAL_TEMPLATES.find(t => t.bankId === id)! as GoalTemplate;
const stored = (t: GoalTemplate, overrides: Partial<GoalTemplate> = {}): GoalTemplate =>
  ({ ...t, id: `id-${t.name}`, createdAt: new Date('2026-01-01'), userId: 'u', defaultKey: t.name, ...overrides }) as GoalTemplate;

const plural = DEFAULT_GOAL_TEMPLATES.find(t => t.name === 'Use regular plural -s')! as GoalTemplate;
const pluralEarlier = 'By [date], the student will use regular plural -s in phrases or sentences with 85% accuracy across 3 consecutive sessions, as measured by SLP or teacher observation and data collection.';

describe('built-in goals written with tags', () => {
  it('leaves no tag showing once a goal is assigned', () => {
    for (const t of DEFAULT_GOAL_TEMPLATES) {
      const goal = { ...goalFromTemplate(t as GoalTemplate), targetDate: '2027-06-30' };
      expect(goalStatement(goal, 'Ava Smith'), t.name).not.toMatch(/\[|undefined/);
    }
  });

  it('follows the target and the sessions in a row chosen for the student', () => {
    const goal = goalFromTemplate(byBankId('bank-0432'));
    expect(goalStatement(goal, 'Ava')).toContain('with 80% accuracy in 4 out of 5 opportunities');
    expect(goalStatement({ ...goal, sessionTargetValue: 90 }, 'Ava')).toContain('with 90% accuracy in 4 out of 5 opportunities');
    // Goals that state only opportunities follow the target.
    expect(goalStatement({ ...goalFromTemplate(byBankId('bank-0156')), sessionTargetValue: 90 }, 'Ava')).toContain('in 9 out of 10 opportunities');
    expect(goalStatement({ ...goalFromTemplate(plural), masterySessions: 5 }, 'Ava')).toContain('Ava will use regular plural -s in phrases or sentences with 85% accuracy across 5 consecutive sessions');
  });

  it('reads an opportunities tag as out of 100 when the target has no short fraction', () => {
    expect(goalStatement({ ...goalFromTemplate(byBankId('bank-0156')), sessionTargetValue: 82 })).toContain('in 82 out of 100 opportunities');
  });

  it('leaves a goal the user typed "[target]" into reading as it did', () => {
    const typed = { type: 'ARTICULATION', smartGoal: 'with [target] accuracy in 4 out of 5 opportunities', sessionTargetValue: 90 } as unknown as Parameters<typeof goalStatement>[0];
    expect(goalStatement(typed)).toBe('with 90% accuracy in 9 out of 10 opportunities');
  });

  it('fills a count in the goal name from the target', () => {
    const goal = goalFromTemplate(byBankId('bank-0705'));
    expect(fillNameBlanks(goal as never)).toBe('Demonstrate joint attention for 5 minutes');
  });

  it('updates a stored copy in the earlier wording, keeping its target, and never a student\'s goal', () => {
    const old = stored(plural, { generatedSmartGoal: pluralEarlier, sessionTargetValue: 90 });
    const goal = { ...goalFromTemplate(old), id: 'g' };
    const ava = { id: 's', name: 'Ava', userId: 'u', createdAt: '2026-01-01', goals: [goal] } as Student;
    const prepared = prepareLoadedData([ava], [old], 'u');
    expect(prepared.templates.find(t => t.id === old.id)).toMatchObject({ generatedSmartGoal: plural.generatedSmartGoal, sessionTargetValue: 90 });
    expect(prepared.students[0].goals[0]).toEqual(goal);
  });

  it('keeps the wording of a copy recorded as a count, which can\'t fill the tags', () => {
    const old = stored(plural, { generatedSmartGoal: pluralEarlier, dataCaptureType: 'COMMUNICATION_COUNT', sessionTargetValue: 5 });
    expect(applyDefaultTemplateTextUpdates([old]).templates[0].generatedSmartGoal).toBe(pluralEarlier);
  });

  it('recognises a goal already assigned from a template when the same goal is imported', () => {
    const ava = { id: 's', name: 'Ava Smith', goals: [{ ...goalFromTemplate(plural), id: 'g' }] } as unknown as Student;
    const file = [{ name: 'Ava Smith', iep: {}, goals: [{ smartGoal: pluralEarlier.replace('the student', 'Ava') }] }] as unknown as Parameters<typeof matchExistingStudents>[0];
    expect(matchExistingStudents(file, [ava])[0].goals[0].duplicate).toBe(true);
  });
});
