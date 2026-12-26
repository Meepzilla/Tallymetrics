import type { GoalTemplate, GoalType } from '@/lib/types';

export type DevelopmentalStageId =
  | 'pre-intentional'
  | 'intentional'
  | 'early-symbols'
  | 'speech-sounds'
  | 'foundational-language'
  | 'literacy-cognition'
  | 'pragmatics-conversation'
  | 'independence-systems';

export interface DevelopmentalStage {
  id: DevelopmentalStageId;
  order: number;
  label: string;
  shortLabel: string;
}

/**
 * Clinical developmental progression used to organize and sort the goal bank.
 * Within each stage, goal-bank entries preserve their original `bankId` order
 * (e.g. bank-0001 through bank-0903).
 */
export const DEVELOPMENTAL_STAGES: readonly DevelopmentalStage[] = [
  {
    id: 'pre-intentional',
    order: 1,
    label: '1. Pre-intentional & Partner Supports',
    shortLabel: 'Pre-intentional',
  },
  {
    id: 'intentional',
    order: 2,
    label: '2. Intentional & Early Communication',
    shortLabel: 'Intentional',
  },
  {
    id: 'early-symbols',
    order: 3,
    label: '3. Early Symbols & AAC Access',
    shortLabel: 'Early Symbols & AAC',
  },
  {
    id: 'speech-sounds',
    order: 4,
    label: '4. Speech, Phonology & Hearing',
    shortLabel: 'Speech & Hearing',
  },
  {
    id: 'foundational-language',
    order: 5,
    label: '5. Foundational Language',
    shortLabel: 'Foundational Language',
  },
  {
    id: 'literacy-cognition',
    order: 6,
    label: '6. Literacy, Cognition & Feeding',
    shortLabel: 'Literacy & Cognition',
  },
  {
    id: 'pragmatics-conversation',
    order: 7,
    label: '7. Social, Conversation & Pragmatics',
    shortLabel: 'Social & Pragmatics',
  },
  {
    id: 'independence-systems',
    order: 8,
    label: '8. Independence, Life Skills & AAC Frameworks',
    shortLabel: 'Independence & Frameworks',
  },
] as const;

const STAGE_BY_ID = new Map<DevelopmentalStageId, DevelopmentalStage>(
  DEVELOPMENTAL_STAGES.map((stage) => [stage.id, stage]),
);

/**
 * Explicit mapping for every built-in and goal-bank Skill Area (`category`).
 */
export const CATEGORY_DEVELOPMENTAL_STAGE: Record<string, DevelopmentalStageId> = {
  // 1. Pre-intentional & Partner Supports
  'Prelocutionary Communication': 'pre-intentional',
  'Partner Strategies': 'pre-intentional',

  // 2. Intentional & Early Communication
  'Illocutionary Communication': 'intentional',
  'Unconventional Communication': 'intentional',
  'Conventional Communication': 'intentional',
  'Functional Communication': 'intentional',
  'Behavior': 'intentional',
  'Behavior Replacement & Regulation': 'intentional',

  // 3. Early Symbols & AAC Access
  'Concrete Symbols': 'early-symbols',
  'Abstract Symbols': 'early-symbols',
  'Emergent Linguistic Communication': 'early-symbols',
  'AAC Access & Navigation': 'early-symbols',
  'Aided Language & Multi-Modal Communication': 'early-symbols',
  'Multi-Function Communication': 'early-symbols',

  // 4. Speech, Phonology & Hearing
  'Hearing': 'speech-sounds',
  'Auditory Discrimination': 'speech-sounds',
  'Phonological Awareness': 'speech-sounds',
  'Articulation': 'speech-sounds',
  'Phonology': 'speech-sounds',
  'Speech & Voice': 'speech-sounds',
  'Intelligibility': 'speech-sounds',
  'Fluency': 'speech-sounds',

  // 5. Foundational Language
  'Receptive Language': 'foundational-language',
  'Language': 'foundational-language',
  'Expressive Language': 'foundational-language',

  // 6. Literacy, Cognition & Feeding
  'Reading Comprehension & Symbols': 'literacy-cognition',
  'Written Expression': 'literacy-cognition',
  'Written Language': 'literacy-cognition',
  'Cognition, Memory & Problem Solving': 'literacy-cognition',
  'Dysphagia & Swallowing': 'literacy-cognition',
  'Math': 'literacy-cognition',
  'Fine Motor & Handwriting': 'literacy-cognition',

  // 7. Social, Conversation & Pragmatics
  'Initiating & Questions': 'pragmatics-conversation',
  'Conversation: Turns & Topic': 'pragmatics-conversation',
  'Clarification & Repair': 'pragmatics-conversation',
  'Social Skills & Pragmatics': 'pragmatics-conversation',
  'Group & Social Norms': 'pragmatics-conversation',
  'Perspective & Empathy': 'pragmatics-conversation',
  'Audience & Register': 'pragmatics-conversation',
  'Nonverbal, Figurative & Inference': 'pragmatics-conversation',
  'Figurative Language': 'pragmatics-conversation',

  // 8. Independence, Life Skills & AAC Frameworks
  'Self-Advocacy, Persuasion & Problem Solving': 'independence-systems',
  'Functional Life Skills': 'independence-systems',
  'Health, Safety & Independence': 'independence-systems',
  'Classroom, Community & Vocational': 'independence-systems',
  'DAGG-3 Operational': 'independence-systems',
  'DAGG-3 Linguistic': 'independence-systems',
  'DAGG-3 Social': 'independence-systems',
  'DAGG-3 Strategic': 'independence-systems',
  'SETT Student': 'independence-systems',
  'SETT Environment': 'independence-systems',
  'SETT Tasks': 'independence-systems',
  'SETT Tools': 'independence-systems',
};

const TYPE_FALLBACK_STAGE: Partial<Record<GoalType, DevelopmentalStageId>> = {
  AAC: 'early-symbols',
  ARTICULATION: 'speech-sounds',
  PHONOLOGICAL_PROCESSES: 'speech-sounds',
  INTELLIGIBILITY: 'speech-sounds',
  FLUENCY_SYLLABLE_STUTTER: 'speech-sounds',
  LANGUAGE_COMPREHENSION: 'foundational-language',
  LANGUAGE_EXPRESSION: 'foundational-language',
  LANGUAGE_SAMPLE: 'foundational-language',
  VOCABULARY_GROWTH: 'foundational-language',
  STORY_ELEMENTS: 'foundational-language',
  COGNITIVE: 'literacy-cognition',
  FEEDING_SWALLOWING: 'literacy-cognition',
  COMMUNICATION_FUNCTIONS: 'early-symbols',
  COMMUNICATION_COUNT: 'intentional',
  COMMUNICATION_DURATION: 'intentional',
  COMMUNICATION_OPPORTUNITIES: 'intentional',
  COMMUNICATION_TRIALS: 'early-symbols',
  BEHAVIOR_FREQUENCY: 'intentional',
  BEHAVIOR_DURATION: 'intentional',
  BEHAVIOR_INTERVAL: 'intentional',
  RESPONSE_TIME: 'intentional',
};

/**
 * Returns the developmental stage for a template based on its Skill Area (`category`),
 * falling back to its clinical goal `type` for custom templates without a known category.
 */
export function getDevelopmentalStage(
  template: Pick<GoalTemplate, 'category' | 'type'>,
): DevelopmentalStage | null {
  const byCategory = template.category ? CATEGORY_DEVELOPMENTAL_STAGE[template.category] : undefined;
  if (byCategory) return STAGE_BY_ID.get(byCategory) ?? null;
  const byType = TYPE_FALLBACK_STAGE[template.type];
  if (byType) return STAGE_BY_ID.get(byType) ?? null;
  return null;
}

/**
 * Numeric ordering key from a goal-bank ID (`bank-0001` -> 1).
 * Built-in non-bank templates sort after bank entries within the same stage;
 * user-created templates sort after built-ins.
 */
export function getGoalBankOrder(template: Pick<GoalTemplate, 'bankId' | 'isDefault'>): number {
  const match = template.bankId?.match(/^bank-(\d+)$/);
  if (match) return Number(match[1]);
  return template.isDefault ? 100_000 : 200_000;
}

/**
 * Comparator that orders templates by developmental stage first, then by their
 * original goal-bank order (`bankId`), and finally alphabetically by name.
 */
export function compareDevelopmentalOrder(
  a: Pick<GoalTemplate, 'category' | 'type' | 'bankId' | 'isDefault' | 'name'>,
  b: Pick<GoalTemplate, 'category' | 'type' | 'bankId' | 'isDefault' | 'name'>,
): number {
  const stageA = getDevelopmentalStage(a)?.order ?? 99;
  const stageB = getDevelopmentalStage(b)?.order ?? 99;
  if (stageA !== stageB) return stageA - stageB;

  const bankA = getGoalBankOrder(a);
  const bankB = getGoalBankOrder(b);
  if (bankA !== bankB) return bankA - bankB;

  return a.name.localeCompare(b.name);
}
