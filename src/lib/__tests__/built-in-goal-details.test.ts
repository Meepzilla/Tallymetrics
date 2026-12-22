import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyDefaultTemplateTextUpdates, DEFAULT_GOAL_TEMPLATES } from '@/lib/goal-constants/seed-bank';
import type { GoalTemplate } from '@/lib/types';

// Every built-in template has a purpose and activity ideas. Goal bank templates are covered by details.json
// (deploy-config.test.ts); the others by built-in-details.json, keyed by name.
const details = JSON.parse(readFileSync('public/goal-bank/built-in-details.json', 'utf8')) as
  Record<string, { purpose: string; activityIdeas: string[] }>;

describe('built-in goal details', () => {
  it('cover exactly the built-in templates that are not from the goal bank', () => {
    const names = DEFAULT_GOAL_TEMPLATES.filter(t => !t.bankId).map(t => t.name);
    expect(names.filter(n => !(n in details))).toEqual([]);
    expect(Object.keys(details).filter(n => !names.includes(n))).toEqual([]);
  });

  it('give each one a purpose and two activity ideas', () => {
    for (const [name, d] of Object.entries(details)) {
      expect(d.purpose.trim(), name).not.toBe('');
      expect(d.activityIdeas.filter(i => i.trim()), name).toHaveLength(2);
    }
  });

  it('brings a stored VCV template off the "apple" example, which is not VCV', () => {
    const current = DEFAULT_GOAL_TEMPLATES.find(t => t.name === 'Produce VCV syllable structures')!;
    const stored = {
      ...current, id: 't', createdAt: new Date(), userId: 'u',
      smartGoalPrompt: current.smartGoalPrompt.replace('echo', 'apple'),
      generatedSmartGoal: current.generatedSmartGoal!.replace('echo', 'apple')
        .replace('[student]', 'the student').replace('[target]', `${current.sessionTargetValue}%`).replace('[sessions]', '3'),
    } as GoalTemplate;
    expect(stored.smartGoalPrompt).not.toBe(current.smartGoalPrompt);
    const [updated] = applyDefaultTemplateTextUpdates([stored]).templates;
    expect(updated.smartGoalPrompt).toBe(current.smartGoalPrompt);
    expect(updated.generatedSmartGoal).toBe(current.generatedSmartGoal);
  });
});

describe('goal bank purpose and ideas', () => {
  const bank = JSON.parse(readFileSync('public/goal-bank/details.json', 'utf8')) as
    Record<string, { purpose: string; activityIdeas: string[] }>;

  it('are written for the goal, not filled into a template', () => {
    const text = JSON.stringify(bank);
    for (const phrase of ['This goal builds', 'the situation this goal names', 'no correct response required']) {
      expect(text).not.toContain(phrase);
    }
  });

  it('updates the description of a stored copy still on the earlier one, and keeps an edited one', () => {
    const current = DEFAULT_GOAL_TEMPLATES.find(t => t.bankId === 'bank-0001')!;
    const copy = (smartGoalPrompt: string) =>
      ({ ...current, id: 't', createdAt: new Date(), userId: 'u', smartGoalPrompt }) as GoalTemplate;
    const earlier = "This goal builds the student's ability to share and seek information, using their preferred communication method.";
    expect(applyDefaultTemplateTextUpdates([copy(earlier)]).templates[0].smartGoalPrompt).toBe(current.smartGoalPrompt);
    expect(applyDefaultTemplateTextUpdates([copy('My own note.')]).templates[0].smartGoalPrompt).toBe('My own note.');
  });
});
