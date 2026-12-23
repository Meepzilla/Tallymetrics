import { describe, expect, it } from 'vitest';
import { CAPTURE_METHODS, captureChoiceLabel, captureMethodOf, isRetiredType, searchCaptureMethods } from '@/lib/capture-methods';
import { convertsCountsToTrials, countDataAsTrials, isUnconvertedCount } from '@/lib/count-to-trials';
import { GOAL_TYPE_FIELDS, goalDirection } from '@/lib/goal-constants';
import { goalMeasure } from '@/lib/goal-measures';
import { goalTypeLabel } from '@/lib/helpers';
import { GoalTemplateSchema } from '@/lib/schemas';
import { goalSessionLine } from '@/lib/session-result';
import { BUILT_IN_GOAL_TYPE_VALUES, type Goal } from '@/lib/types';

const offered = CAPTURE_METHODS.flatMap(m => m.uses.map(u => u.type));
const first = (query: string) => {
  const [r] = searchCaptureMethods(query);
  return r && (r.use ?? r.method.uses[0]).type;
};

describe('capture methods', () => {
  it('cover every built-in goal type exactly once, with only Sequenced Trials not offered', () => {
    const retired = CAPTURE_METHODS.flatMap(m => (m.retired ?? []).map(u => u.type));
    expect([...offered, ...retired].sort()).toEqual([...BUILT_IN_GOAL_TYPE_VALUES].sort());
    expect(retired).toEqual(['SEQUENCED_TRIALS']);
    expect(isRetiredType('SEQUENCED_TRIALS')).toBe(true);
    expect(captureMethodOf('SEQUENCED_TRIALS')?.id).toBe('trials');
    expect(captureMethodOf('CUSTOM')).toBeUndefined();
  });

  it.each(offered)('stores %s, which data entry and the template rules know', type => {
    expect(GOAL_TYPE_FIELDS[type]).toBeDefined();
    expect(GoalTemplateSchema.safeParse({ name: 'Goal', type, dataCaptureType: type, smartGoalPrompt: 'Student will do it.' }).success).toBe(true);
  });

  it('gives communication and behavior uses their own default direction', () => {
    const direction = (type: string) => goalDirection({ type });
    expect(direction('COMMUNICATION_COUNT')).toBe('increase');
    expect(direction('BEHAVIOR_FREQUENCY')).toBe('decrease');
    expect(direction('COMMUNICATION_DURATION')).toBe('increase');
    expect(direction('BEHAVIOR_DURATION')).toBe('decrease');
    expect(direction('RESPONSE_TIME')).toBe('decrease');
  });

  it('names a choice by its method and use', () => {
    expect(captureChoiceLabel('AAC')).toBe('Accuracy: AAC');
    expect(captureChoiceLabel('TASK_ANALYSIS')).toBe('Task analysis');
  });
});

describe('searching', () => {
  it.each(offered)('finds %s by its goal type name', type => {
    const found = searchCaptureMethods(goalTypeLabel(type)).map(r => r.use?.type ?? r.method.uses[0].type);
    expect(found).toContain(type);
  });

  it('puts the named choice first', () => {
    expect(first('Articulation')).toBe('ARTICULATION');
    expect(first('AAC')).toBe('AAC');
    expect(first('Communication Opportunities')).toBe('COMMUNICATION_OPPORTUNITIES');
    expect(first('feeding')).toBe('FEEDING_SWALLOWING');
    expect(first('stutter')).toBe('FLUENCY_SYLLABLE_STUTTER');
  });

  it('gives the trial grid for Sequenced Trials', () => {
    const [r] = searchCaptureMethods('sequenced trials');
    expect(r.use?.type).toBe('DISCRETE_TRIALS');
    expect(r.replaces).toBe('Sequenced Trials');
  });

  it('gives a whole method for its own name, and nothing for other words', () => {
    expect(searchCaptureMethods('trial grid')[0]).toEqual({ method: captureMethodOf('DISCRETE_TRIALS') });
    expect(searchCaptureMethods('zebra')).toEqual([]);
  });
});

describe('goals recorded before methods', () => {
  const ctx = {} as Parameters<typeof goalSessionLine>[2];
  const goal = (type: string) => ({ id: 'g', name: 'G', type, smartGoal: 'Goal text here.' }) as Goal;

  it('only a communication duration goal reports the supports present', () => {
    const data = { totalSeconds: 300, episodeSeconds: [300], recorded: true, supportsPresent: ['V'] };
    expect(JSON.stringify(goalSessionLine(goal('COMMUNICATION_DURATION'), data, ctx))).toContain('Supports present');
    expect(JSON.stringify(goalSessionLine(goal('BEHAVIOR_DURATION'), data, ctx))).not.toContain('Supports present');
  });

  it('Sequenced Trials still counts the grid and the counted attempts together', () => {
    const data = { trials: ['correct', 'incorrect'], successfulAttempts: 5, failedAttempts: 1, recorded: true };
    expect(goalMeasure(goal('SEQUENCED_TRIALS'), data)).toBe(75);
    expect(goalMeasure(goal('DISCRETE_TRIALS'), data)).toBe(50);
  });

  it('a count switched to communication opportunities converts once and keeps its count', () => {
    expect(convertsCountsToTrials('COMMUNICATION_COUNT', 'COMMUNICATION_OPPORTUNITIES')).toBe(true);
    const trialGoal = { ...goal('COMMUNICATION_COUNT'), dataCaptureType: 'COMMUNICATION_OPPORTUNITIES' } as Goal;
    const converted = countDataAsTrials({ count: 4, recorded: true }, trialGoal);
    expect(goalMeasure(trialGoal, converted)).toBe(100);
    expect(isUnconvertedCount(trialGoal, converted)).toBe(false);
    expect(goalMeasure(goal('COMMUNICATION_COUNT'), converted)).toBe(4);
  });

  it('feeding refusals are never worded as failures', () => {
    const line = JSON.stringify(goalSessionLine(goal('FEEDING_SWALLOWING'), { trialsAccepted: 3, trialsRefused: 1, foodOrLiquidName: 'Pears', textureOrConsistency: 'Puree', recorded: true }, ctx));
    expect(line).toMatch(/accepted/i);
    expect(line).toMatch(/refused/i);
    expect(line).not.toMatch(/incorrect|fail/i);
  });
});
