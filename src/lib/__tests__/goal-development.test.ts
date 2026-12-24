import { describe, expect, it } from 'vitest';
import goalBank from '../goal-constants/goal-bank.json';
import {
  CATEGORY_DEVELOPMENTAL_STAGE,
  DEVELOPMENTAL_STAGES,
  compareDevelopmentalOrder,
  getDevelopmentalStage,
  getGoalBankOrder,
} from '../goal-development';
import type { GoalTemplate } from '../types';

const makeTemplate = (overrides: Partial<GoalTemplate>): GoalTemplate => ({
  id: 't1',
  name: 'Template',
  type: 'LANGUAGE_EXPRESSION',
  smartGoalPrompt: 'Prompt',
  generatedSmartGoal: 'By [date], [student] will...',
  createdAt: new Date('2026-01-01'),
  isDefault: true,
  ...overrides,
});

describe('goal-development', () => {
  it('maps every goal-bank category to a developmental stage', () => {
    const missing = new Set<string>();
    for (const entry of goalBank as Array<{ category?: string; type: GoalTemplate['type'] }>) {
      if (!entry.category || !CATEGORY_DEVELOPMENTAL_STAGE[entry.category]) {
        missing.add(entry.category ?? '(missing)');
      }
      expect(getDevelopmentalStage(entry)).not.toBeNull();
    }
    expect(Array.from(missing)).toEqual([]);
  });

  it('orders stages sequentially from pre-intentional to independence & frameworks', () => {
    const orders = DEVELOPMENTAL_STAGES.map((stage) => stage.order);
    expect(orders).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('sorts goals developmentally first, then by original bankId order within a stage', () => {
    const pragmatic = makeTemplate({ name: 'Z Conversation', category: 'Conversation: Turns & Topic', bankId: 'bank-0009' });
    const expressiveLate = makeTemplate({ name: 'A Define words', category: 'Expressive Language', bankId: 'bank-0610' });
    const expressiveEarly = makeTemplate({ name: 'Z Present progressive', category: 'Expressive Language', bankId: 'bank-0505' });
    const prelocutionary = makeTemplate({ name: 'Orient toward partner', category: 'Prelocutionary Communication', bankId: 'bank-0818' });
    const intentional = makeTemplate({ name: 'Intentional request', category: 'Illocutionary Communication', bankId: 'bank-0822' });
    const nonBankBuiltIn = makeTemplate({ name: 'A Built-in expressive', category: 'Expressive Language', bankId: undefined, isDefault: true });
    const userCustom = makeTemplate({ name: 'A Custom expressive', category: 'Expressive Language', bankId: undefined, isDefault: false });

    const sorted = [pragmatic, userCustom, expressiveLate, nonBankBuiltIn, intentional, expressiveEarly, prelocutionary].sort(
      compareDevelopmentalOrder,
    );

    expect(sorted.map((t) => t.name)).toEqual([
      'Orient toward partner',
      'Intentional request',
      'Z Present progressive',
      'A Define words',
      'A Built-in expressive',
      'A Custom expressive',
      'Z Conversation',
    ]);
  });

  it('parses bankId order numbers and falls back to type for custom templates', () => {
    expect(getGoalBankOrder({ bankId: 'bank-0001', isDefault: true })).toBe(1);
    expect(getGoalBankOrder({ bankId: 'bank-0903', isDefault: true })).toBe(903);
    expect(getGoalBankOrder({ isDefault: true })).toBe(100_000);
    expect(getGoalBankOrder({ isDefault: false })).toBe(200_000);
    expect(getDevelopmentalStage({ type: 'ARTICULATION' })?.id).toBe('speech-sounds');
  });
});
