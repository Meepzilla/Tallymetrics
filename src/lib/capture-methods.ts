import { captureTypeOf } from './goal-constants/behavior';
import { goalTypeLabel } from './helpers';
import type { BUILT_IN_GOAL_TYPE_VALUES, GoalTemplate, GoalType } from './types';

// The goal type picker's choices (GoalTypeSelect): first how data is recorded, then, where one method serves
// several kinds of goal, what it is used for. Every choice is one of the stored goal types, so picking one stores
// exactly what it always did and nothing that reads goals needs to know about methods. "Duration" for a
// communication skill is COMMUNICATION_DURATION (aims to increase, notes the supports present); for a behavior it
// is BEHAVIOR_DURATION (aims to decrease).

type BuiltInType = typeof BUILT_IN_GOAL_TYPE_VALUES[number];

export interface CaptureUse {
  type: BuiltInType;
  /** What the method is used for, shown in the second step. */
  label: string;
}

export interface CaptureMethod {
  id: string;
  label: string;
  description: string;
  group: 'common' | 'communication' | 'feeding' | 'specialized';
  /** The stored type for each use. The first is chosen when the method is picked. */
  uses: readonly [CaptureUse, ...CaptureUse[]];
  /** Types no longer offered for new goals: a goal that has one keeps it, and searching its name finds this method. */
  retired?: readonly CaptureUse[];
  /** Other words that find the method. */
  keywords?: string;
}

export const CAPTURE_METHOD_GROUPS: readonly { id: CaptureMethod['group']; label: string }[] = [
  { id: 'common', label: 'Common methods' },
  { id: 'communication', label: 'Communication' },
  { id: 'feeding', label: 'Feeding and swallowing' },
  { id: 'specialized', label: 'Specialized measures' },
];

export const CAPTURE_METHODS: readonly CaptureMethod[] = [
  {
    id: 'accuracy', group: 'common', label: 'Accuracy', description: 'Count correct, approximate and incorrect responses',
    uses: [
      { type: 'ARTICULATION', label: 'Articulation' },
      { type: 'AAC', label: 'AAC' },
      { type: 'LANGUAGE_COMPREHENSION', label: 'Language comprehension' },
      { type: 'LANGUAGE_EXPRESSION', label: 'Language expression' },
      { type: 'PHONOLOGICAL_PROCESSES', label: 'Phonological processes' },
    ],
    keywords: 'percent speech sound receptive expressive',
  },
  {
    id: 'trials', group: 'common', label: 'Trial grid', description: 'Mark each trial or opportunity on a grid',
    uses: [
      { type: 'DISCRETE_TRIALS', label: 'Discrete trials' },
      { type: 'COMMUNICATION_OPPORTUNITIES', label: 'Communication opportunities' },
    ],
    retired: [{ type: 'SEQUENCED_TRIALS', label: 'Sequenced trials (earlier goals)' }],
    keywords: 'dtt percent',
  },
  {
    id: 'count', group: 'common', label: 'Count / frequency', description: 'Tap each time it happens',
    uses: [
      { type: 'COMMUNICATION_COUNT', label: 'Communication skill (aims to increase)' },
      { type: 'BEHAVIOR_FREQUENCY', label: 'Behavior (aims to decrease)' },
    ],
    keywords: 'tally rate',
  },
  {
    id: 'duration', group: 'common', label: 'Duration', description: 'Time how long it lasts',
    uses: [
      { type: 'COMMUNICATION_DURATION', label: 'Communication or engagement (aims to increase)' },
      { type: 'BEHAVIOR_DURATION', label: 'Behavior (aims to decrease)' },
    ],
    keywords: 'timer minutes supports',
  },
  {
    id: 'response-time', group: 'common', label: 'Response time / latency', description: 'Time from the cue to the response',
    uses: [
      { type: 'RESPONSE_TIME', label: 'Communication response' },
      { type: 'BEHAVIOR_LATENCY', label: 'Behavior, such as starting a task' },
    ],
    keywords: 'timer seconds',
  },
  {
    id: 'interval', group: 'common', label: 'Interval recording', description: 'Mark whether it was seen in each interval',
    uses: [{ type: 'BEHAVIOR_INTERVAL', label: 'Behavior' }], keywords: 'momentary time sampling partial whole',
  },
  {
    id: 'abc', group: 'common', label: 'ABC incident', description: 'Record antecedent, behavior and consequence',
    uses: [{ type: 'BEHAVIOR_ABC', label: 'Behavior' }], keywords: 'replacement skill',
  },
  {
    id: 'task-analysis', group: 'common', label: 'Task analysis', description: 'Score each step of a routine',
    uses: [{ type: 'TASK_ANALYSIS', label: 'Routine' }], keywords: 'step checklist',
  },
  {
    id: 'rating', group: 'common', label: 'Rating scale / observation', description: 'Give a 1–5 rating with notes',
    uses: [
      { type: 'QUALITATIVE_OBSERVATION', label: 'Qualitative observation' },
      { type: 'COGNITIVE', label: 'Cognitive' },
    ],
  },
  {
    id: 'communication-functions', group: 'communication', label: 'Communication functions', description: 'Tally requests, comments, protests and other functions',
    uses: [{ type: 'COMMUNICATION_FUNCTIONS', label: 'Communication' }], keywords: 'pragmatics spontaneous',
  },
  {
    id: 'communication-trials', group: 'communication', label: 'Communication trials', description: 'Record the mode, support and outcome of each opportunity',
    uses: [{ type: 'COMMUNICATION_TRIALS', label: 'Communication' }], keywords: 'aac total communication repair',
  },
  {
    id: 'feeding', group: 'feeding', label: 'Feeding and swallowing', description: 'Count trials accepted and refused, by food and texture',
    uses: [{ type: 'FEEDING_SWALLOWING', label: 'Feeding' }], keywords: 'dysphagia',
  },
  {
    id: 'prompting', group: 'specialized', label: 'Prompt levels', description: 'Tally the prompt each response needed',
    uses: [{ type: 'PROMPTING', label: 'Prompting' }], keywords: 'independent',
  },
  {
    id: 'fluency', group: 'specialized', label: 'Fluency', description: 'Count syllables and each kind of disfluency',
    uses: [{ type: 'FLUENCY_SYLLABLE_STUTTER', label: 'Fluency' }], keywords: 'stuttering dysfluency',
  },
  {
    id: 'intelligibility', group: 'specialized', label: 'Intelligibility', description: 'Mark how much a listener understands',
    uses: [{ type: 'INTELLIGIBILITY', label: 'Speech' }],
  },
  {
    id: 'language-sample', group: 'specialized', label: 'Language sample', description: 'Record utterance lengths for MLU',
    uses: [{ type: 'LANGUAGE_SAMPLE', label: 'Language' }], keywords: 'mlu utterance morphemes',
  },
  {
    id: 'story', group: 'specialized', label: 'Story elements', description: 'Score each part of a retell or story',
    uses: [{ type: 'STORY_ELEMENTS', label: 'Narrative' }], keywords: 'narrative retell',
  },
  {
    id: 'item-mastery', group: 'specialized', label: 'Item mastery', description: 'Track a list of targets one by one',
    uses: [{ type: 'ITEM_MASTERY', label: 'Items' }], keywords: 'sight words core words list',
  },
  {
    id: 'vocabulary', group: 'specialized', label: 'Vocabulary growth', description: 'Log new words added across sessions',
    uses: [{ type: 'VOCABULARY_GROWTH', label: 'Vocabulary' }],
  },
  {
    id: 'gas', group: 'specialized', label: 'Goal attainment scale', description: 'Pick a level from −2 to +2',
    uses: [{ type: 'GOAL_ATTAINMENT_SCALE', label: 'Attainment' }], keywords: 'gas',
  },
];

/** The method that records a stored goal type (retired types included); undefined for a custom or unknown type. */
export function captureMethodOf(type: string): CaptureMethod | undefined {
  return CAPTURE_METHODS.find(m => m.uses.some(u => u.type === type) || m.retired?.some(u => u.type === type));
}

/** A stored type retired from the picker: shown on the goals that have it, not offered for new ones. */
export function isRetiredType(type: string): boolean {
  return CAPTURE_METHODS.some(m => m.retired?.some(u => u.type === type));
}

/** A type as the picker names it: its method, with the use where the method has more than one. */
export function captureChoiceLabel(type: string): string {
  const method = captureMethodOf(type);
  if (!method) return goalTypeLabel(type);
  const use = [...method.uses, ...(method.retired ?? [])].find(u => u.type === type);
  return method.uses.length > 1 && use ? `${method.label}: ${use.label}` : method.label;
}

/**
 * Whether a template passes the method filter (ALL, a capture method's id, or CUSTOM:<id>) and the Used for filter
 * (ALL or a stored goal type). A template is found by how its data is recorded and also by its clinical type, when
 * the two differ: an AAC goal recorded with Communication Trials is under both Accuracy and Communication trials.
 * Used for compares the same two stored types. Sequenced Trials belongs to Trial grid but is none of its uses, so it
 * shows only under All uses.
 */
export function matchesMethodFilter(t: Pick<GoalTemplate, 'type' | 'dataCaptureType' | 'customType'>, methodFilter: string, useFilter: string): boolean {
  if (methodFilter === 'ALL') return true;
  // A custom goal type: "CUSTOM:<id>" matches the templates made with that type.
  if (methodFilter.startsWith('CUSTOM:')) return t.type === 'CUSTOM' && t.customType?.id === methodFilter.slice('CUSTOM:'.length);
  const types = [captureTypeOf(t), t.type];
  return types.some(type => captureMethodOf(type)?.id === methodFilter)
    && (useFilter === 'ALL' || types.some(type => type === useFilter));
}

export interface CaptureSearchResult {
  method: CaptureMethod;
  /** Set when the words name one use of the method, or a type it replaced, rather than the method as a whole. */
  use?: CaptureUse;
  /** The retired type name that was searched for, when the result is what replaced it. */
  replaces?: string;
}

/**
 * Choices matching every word typed, by method name, use, or the goal type names from before methods. Uses named by
 * the search come first ("articulation" gives Accuracy: Articulation), then whole methods.
 */
export function searchCaptureMethods(query: string): CaptureSearchResult[] {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return CAPTURE_METHODS.map(method => ({ method }));
  const matches = (text: string) => {
    const lower = text.toLowerCase();
    return words.every(w => lower.includes(w));
  };
  const named: CaptureSearchResult[] = [];
  const whole: CaptureSearchResult[] = [];
  for (const method of CAPTURE_METHODS) {
    const uses = method.uses.length > 1 ? method.uses.filter(u => matches(`${u.label} ${goalTypeLabel(u.type)}`)) : [];
    named.push(...uses.map(use => ({ method, use })));
    if (uses.length) continue;
    const retired = method.retired?.find(u => matches(`${u.label} ${goalTypeLabel(u.type)}`));
    if (retired) named.push({ method, use: method.uses[0], replaces: goalTypeLabel(retired.type) });
    else if (matches([method.label, method.description, method.keywords ?? '', ...method.uses.map(u => `${u.label} ${goalTypeLabel(u.type)}`)].join(' '))) whole.push({ method });
  }
  return [...named, ...whole];
}

/** The clinical categories a goal template can be filed under when it differs from how its data is recorded. */
export const CLINICAL_CATEGORY_TYPES: readonly GoalType[] = [
  'AAC', 'ARTICULATION', 'COGNITIVE', 'FEEDING_SWALLOWING', 'FLUENCY_SYLLABLE_STUTTER', 'INTELLIGIBILITY',
  'LANGUAGE_COMPREHENSION', 'LANGUAGE_EXPRESSION', 'PHONOLOGICAL_PROCESSES', 'STORY_ELEMENTS',
];
