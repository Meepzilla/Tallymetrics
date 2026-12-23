// Built-in goal templates, SLP goal bank JSON, and template migration helpers.
// Kept separate from goal-constants/index.ts so pages importing runtime goal helpers
// (GOAL_TYPES, captureTypeOf, goalDirection, ...) do not bundle ~653 KB of seed JSON.

import type { Goal, GoalTemplate, GoalType, Student } from '../types';
import { ARTICULATION_TEMPLATES, ARTICULATION_TEMPLATE_RENAMES } from './articulation';
import { FLUENCY_TEMPLATES } from './fluency';
import { LANGUAGE_TEMPLATES } from './language';
import { OBSERVATION_TEMPLATES } from './observation';
import { PHONOLOGICAL_TEMPLATES } from './phonological';
import { TRIALS_TEMPLATES } from './trials';
import { FEEDING_TEMPLATES } from './feeding';
import { AAC_TEMPLATES } from './aac';
import { COGNITIVE_TEMPLATES } from './cognitive';
import { COMMUNICATION_TEMPLATES } from './communication';
import { STORY_ELEMENTS_TEMPLATES } from './story-elements';
import { BEHAVIOR_TEMPLATES } from './behavior';
import { TASK_ANALYSIS_TEMPLATES } from './task-analysis';
import { GAS_TEMPLATES } from './gas';
import { LANGUAGE_SAMPLE_TEMPLATES } from './language-sample';
import { VOCABULARY_GROWTH_TEMPLATES } from './vocabulary-growth';
import { INTELLIGIBILITY_TEMPLATES } from './intelligibility';
// The SLP goal bank, generated from the goal bank CSV by scripts/import-goal-bank.py.
import goalBank from './goal-bank.json';
// Goal bank templates whose type changed since an earlier import (written by the importer).
import goalBankTypeUpdates from './goal-bank-type-updates.json';
// Goal bank wording changed since an earlier import (written by the importer): earlier goal texts by hash, and
// earlier names.
import goalBankTextUpdates from './goal-bank-text-updates.json';
import goalBankRenames from './goal-bank-renames.json';
// Built-in templates whose clinical `type` was never their default before it was separated from the data capture
// method. A copy stored with that type for both is one the user retyped, not an earlier default.
import newClinicalTypes from './new-clinical-types.json';
import builtInTextUpdates from './built-in-text-updates.json';
import { tagSettings } from '../goal-templates';
import { builtInGoalStatement } from './built-in-statements';
import { defaultTemplateKey } from './index';

/**
 * Built-in templates that duplicate another built-in one (the same skill measured the same way, worded
 * differently). They are no longer added, and stored copies are archived once on each device (still
 * restorable from the Archived tab; goals already assigned to students are copies and are unaffected).
 */
export const RETIRED_DEFAULT_TEMPLATES: { name: string; duplicateOf?: string; reason?: string }[] = [
  { name: 'Follow the directions (2-step)', duplicateOf: 'Follow 2-step directions' },
  { name: 'Follow the 2-step directions', duplicateOf: 'Follow 2-step directions' },
  { name: 'Follow the directions (3-step)', duplicateOf: 'Follow 3-step directions' },
  { name: 'Follow the 3-step directions', duplicateOf: 'Follow 3-step directions' },
  { name: 'Follow the 1-step direction', duplicateOf: 'Follow a 1-step direction' },
  { name: 'Use correct subject-verb agreement', duplicateOf: 'Use correct subject-verb agreement in sentences' },
  { name: 'Identify the different word and explain the differences', duplicateOf: 'Identify the different word and explain the differences (a list)' },
  { name: 'Identify the opposite', duplicateOf: 'Identify antonyms' },
  { name: 'Use the appropriate volume based on the setting', duplicateOf: 'Use an appropriate volume based on the social situation they are in' },
  { name: 'Answer “yes or no” if the phrase or sentence uses the tense accurately (present)', duplicateOf: 'Answer “yes or no” if the phrase or sentence uses the verb tense accurately (present)' },
  { name: 'Imitate ___ targeted oral-motor movements (e.g., lip rounding, tongue elevation) to…', reason: 'Non-speech oral-motor exercises are not supported as evidence-based practice for articulation therapy' },
];
const RETIRED_NAMES = new Set(RETIRED_DEFAULT_TEMPLATES.map(r => r.name));

// Combine all default templates from individual files into a single array.
export const DEFAULT_GOAL_TEMPLATES: Omit<GoalTemplate, 'id' | 'createdAt' | 'userId'>[] = [
  ...ARTICULATION_TEMPLATES,
  ...FLUENCY_TEMPLATES,
  ...LANGUAGE_TEMPLATES,
  ...OBSERVATION_TEMPLATES,
  ...PHONOLOGICAL_TEMPLATES,
  ...TRIALS_TEMPLATES,
  ...FEEDING_TEMPLATES,
  ...AAC_TEMPLATES,
  ...COGNITIVE_TEMPLATES,
  ...COMMUNICATION_TEMPLATES,
  ...STORY_ELEMENTS_TEMPLATES,
  ...BEHAVIOR_TEMPLATES,
  ...TASK_ANALYSIS_TEMPLATES,
  ...GAS_TEMPLATES,
  ...LANGUAGE_SAMPLE_TEMPLATES,
  ...VOCABULARY_GROWTH_TEMPLATES,
  ...INTELLIGIBILITY_TEMPLATES,
  ...(goalBank as Omit<GoalTemplate, 'id' | 'createdAt' | 'userId'>[]),
]
  .filter(template => !RETIRED_NAMES.has(template.name))
  // Built-in templates written as a short sentence get a goal statement in the goal bank's form.
  .map(template => template.generatedSmartGoal ? template : { ...template, generatedSmartGoal: builtInGoalStatement(template) });

/**
 * Built-in templates whose goal type changed. Each device keeps its own copy of the default templates
 * (only missing ones are added on load), so `applyDefaultTemplateUpdates` updates stored copies that
 * still have the old type. Templates the user has already changed to another type are left alone, as
 * are goals already assigned to students (their past sessions were recorded with the old type).
 */
export const DEFAULT_TEMPLATE_UPDATES: { name: string; fromType: GoalType }[] = [
  { name: 'Use language (including scripted phrases) for a variety of communicative functions', fromType: 'QUALITATIVE_OBSERVATION' },
  { name: 'Retell a short story with 3 key elements', fromType: 'LANGUAGE_EXPRESSION' },
  // Restore clinical `type` on stored 6.4.0/6.4.1 copies while keeping their chosen `dataCaptureType`.
  { name: 'Ask "Wh-" questions to gain information', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'Ask "Wh-" questions to gain information', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'Request for a desired item or activity', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'Request for a desired item or activity', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'Make a comment during a shared activity', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'Make a comment during a shared activity', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'Spontaneously use a self-generated phrase', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'Spontaneously use a self-generated phrase', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Activate single message for cause and effect', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Make a choice between two options', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use device to make a request', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Use device to make a request', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use device to reject or protest', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Use device to reject or protest', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use device for social greetings', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Use device for social greetings', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Combine 2 symbols to create a message', fromType: 'LANGUAGE_EXPRESSION' },
  { name: 'AAC: Combine 3+ symbols to form a sentence', fromType: 'LANGUAGE_EXPRESSION' },
  { name: 'AAC: Use core words in phrases', fromType: 'LANGUAGE_EXPRESSION' },
  { name: 'AAC: Use fringe vocabulary for specific topics', fromType: 'LANGUAGE_EXPRESSION' },
  { name: 'AAC: Use descriptive words (adjectives)', fromType: 'LANGUAGE_EXPRESSION' },
  { name: 'AAC: Navigate to a desired page/folder', fromType: 'PROMPTING' },
  { name: 'AAC: Adjust volume for social context', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Use device to make a comment', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Use device to make a comment', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Ask a "Wh-" question to a peer', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Ask a "Wh-" question to a peer', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Express an opinion or feeling', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Express an opinion or feeling', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Take a turn in a conversation', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use device to gain attention appropriately', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Use device to gain attention appropriately', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use a phrase to indicate "I have something to say"', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Indicate when a vocabulary word is missing', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Indicate when a vocabulary word is missing', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Repair a communication breakdown', fromType: 'COMMUNICATION_OPPORTUNITIES' },
  { name: 'AAC: Repair a communication breakdown', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Pair a gesture with a selected symbol', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Pair a vocalization/word approximation with device use', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use body language to supplement a message', fromType: 'COMMUNICATION_TRIALS' },
  { name: 'AAC: Use device for a variety of communicative functions', fromType: 'COMMUNICATION_FUNCTIONS' },
  { name: 'Use a communication device to make a request (task analysis)', fromType: 'TASK_ANALYSIS' },
  { name: 'Behavior: Increase requests for a break', fromType: 'COMMUNICATION_COUNT' },
  { name: 'Tact objects (discrete trial training)', fromType: 'DISCRETE_TRIALS' },
  { name: 'Tact objects (discrete trial training)', fromType: 'ITEM_MASTERY' },
  ...(goalBankTypeUpdates as { name: string; fromType: GoalType }[]),
];

// Types whose target is a percentage of responses, so a target carries over between them. Not STORY_ELEMENTS: its
// target is a percentage of story grammar points, where 80 asks far more than 80% accuracy does.
const PERCENT_TYPES = new Set<GoalType>(['DISCRETE_TRIALS', 'COMMUNICATION_OPPORTUNITIES', 'AAC', 'ARTICULATION', 'LANGUAGE_COMPREHENSION',
  'LANGUAGE_EXPRESSION', 'FEEDING_SWALLOWING', 'FLUENCY_SYLLABLE_STUTTER', 'PHONOLOGICAL_PROCESSES', 'ITEM_MASTERY', 'TASK_ANALYSIS',
  'COMMUNICATION_TRIALS', 'PROMPTING', 'INTELLIGIBILITY']);

// Goal bank templates measured by total uses ("at least 3 times per instructional period"). They were measured by
// the number of different functions before 5.12.2; stored copies still on that default are updated below.
const BANK_TEMPLATES_MEASURED_BY_USES = new Map(
  DEFAULT_GOAL_TEMPLATES.filter(t => t.bankId && t.commMeasure === 'uses').map(t => [t.bankId!, t]),
);

const DEFAULT_TEMPLATES_BY_NAME = new Map(DEFAULT_GOAL_TEMPLATES.map(t => [t.name, t]));

const NEW_CLINICAL_TYPES = new Set<string>(newClinicalTypes);

/** A template's category and data capture method, as kept in GoalTemplate.defaultMeasure. */
const defaultMeasureKey = (t: Pick<GoalTemplate, 'type' | 'dataCaptureType'>) => `${t.type}|${t.dataCaptureType || t.type}`;

/**
 * Marks a built-in template as brought up to its current default, once every update has run, so the updates for
 * earlier versions never run on it again and undo what the user changes later.
 */
export function withDefaultMeasure<T extends GoalTemplate>(template: T): T {
  const current = template.isDefault ? DEFAULT_TEMPLATES_BY_NAME.get(defaultTemplateKey(template)) : undefined;
  if (!current) return template;
  const defaultMeasure = defaultMeasureKey(current);
  return template.defaultMeasure === defaultMeasure ? template : { ...template, defaultMeasure };
}

export function applyDefaultTemplateUpdates<T extends GoalTemplate>(templates: T[]): { templates: T[]; changed: boolean } {
  let changed = false;
  const updated = templates.map(template => {
    if (!template.isDefault) return template;
    let next: T = template;
    const byUses = next.bankId ? BANK_TEMPLATES_MEASURED_BY_USES.get(next.bankId) : undefined;
    // Only a copy still on the earlier default (no measure chosen) and still measuring communication functions.
    if (byUses && !next.commMeasure && (next.dataCaptureType || next.type) === 'COMMUNICATION_FUNCTIONS') {
      changed = true;
      // A target the user set is kept: only the measure changes (the default target, 3, was the same before).
      next = { ...next, commMeasure: 'uses' as const, sessionTargetValue: next.sessionTargetValue ?? byUses.sessionTargetValue };
    }
    const key = defaultTemplateKey(next);
    const current = DEFAULT_TEMPLATES_BY_NAME.get(key);
    if (!current) return next;
    const currentCapture = current.dataCaptureType || current.type;
    const templateCapture = next.dataCaptureType || next.type;
    // The current default's data capture method, with the target, direction and settings measured by it.
    const moveCapture = () => {
      const keepTarget = PERCENT_TYPES.has(templateCapture) && PERCENT_TYPES.has(currentCapture) && next.sessionTargetValue !== undefined;
      return {
        dataCaptureType: currentCapture,
        sessionTargetValue: keepTarget ? next.sessionTargetValue : current.sessionTargetValue,
        targetDirection: current.targetDirection,
        ...(current.taskSteps && !next.taskSteps?.length ? { taskSteps: [...current.taskSteps] } : {}),
        ...(current.wordCategory && !next.wordCategory ? { wordCategory: current.wordCategory } : {}),
      };
    };

    // A copy already brought up to a default (see defaultMeasureKey) only follows when that default changes, and
    // only while it is still on it: any other category, method or skill area is the user's choice.
    if (next.defaultMeasure) {
      if (next.defaultMeasure === defaultMeasureKey(current) || defaultMeasureKey(next) !== next.defaultMeasure) return next;
      changed = true;
      return { ...next, type: current.type, ...(templateCapture === currentCapture ? { dataCaptureType: currentCapture } : moveCapture()) };
    }

    const update = DEFAULT_TEMPLATE_UPDATES.find(u => u.name === key && u.fromType === next.type);
    if (update && current.type !== next.type) {
      // Case 1: stored `type` matches a recorded migration and differs from current clinical `type`.
      changed = true;
      if (templateCapture !== update.fromType) {
        // A copy whose data capture type the user changed keeps it, and with it the target, direction and wording
        // chosen for it. Only its clinical category (`type`) moves on.
        next = { ...next, type: current.type };
      } else if (templateCapture === currentCapture) {
        // Measured the same way as before: the target, direction and description stay as the user has them.
        next = { ...next, type: current.type, dataCaptureType: currentCapture };
      } else {
        next = {
          ...next,
          ...moveCapture(),
          type: current.type,
          // Goal bank descriptions are updated by their earlier wording (applyDefaultTemplateTextUpdates), so one
          // the user edited is kept.
          ...(next.bankId ? {} : { smartGoalPrompt: current.smartGoalPrompt }),
        };
      }
    } else if (next.type === current.type && currentCapture !== current.type
      && (next.dataCaptureType === undefined || (next.dataCaptureType === next.type && !NEW_CLINICAL_TYPES.has(key)))) {
      // Case 2: pre-6.4.0 stored copy whose clinical `type` is already right, still captured by that type. The
      // template editor saves the capture type even when it is the same as `type`, so an edited copy has it set.
      changed = true;
      next = { ...next, ...moveCapture() };
    }
    // Case 3: backfill Skill Area (`category`) when the stored built-in template doesn't have one yet.
    if (current.category && !next.category) {
      changed = true;
      next = { ...next, category: current.category };
    }
    return next;
  });
  return { templates: updated, changed };
}

/** A short hash of a text (32-bit FNV-1a over its code points), the same as fnv1a in scripts/import-goal-bank.py. */
export function textHash(text: string): string {
  let hash = 0x811c9dc5;
  for (const ch of text) {
    hash ^= ch.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

const BANK_TEXT_UPDATES = goalBankTextUpdates as Record<string, string[]>;
// Other built-in templates whose wording changed: the hashes of their earlier description and goal statement. Their
// 6.4.0 statements, before the target was written as a tag, are in built-in-text-updates.json.
const BUILT_IN_TEXT_UPDATES: Record<string, string[]> = {
  'Spontaneously use a self-generated phrase': ['4fd1022f'],
  'Produce VCV syllable structures': ['c9e08639', 'e1fe1d9c'],
  'Request for a desired item or activity': ['fd1c9442'],
  'Produce /pl/ blend in initial word position': ['cf5aa184'],
  'Produce /bl/ blend in initial word position': ['50bab1c6'],
  'Produce /gɹ/ ("gr") blend in initial word position': ['706a49a8'],
  'Complete the handwashing routine (task analysis)': ['6cca3bf2'],
  'Complete the arrival routine (task analysis)': ['8f7c27c6'],
  'Use a communication device to make a request (task analysis)': ['9a1f487b'],
  'Use language (including scripted phrases) for a variety of communicative functions': ['3b498c70', 'b05aa9df'],
  'Expand repertoire of functional scripts and phrases': ['85e4235f', '2b15f771'],
  'Modify familiar scripts or phrases into flexible combinations': ['5f2aeed0', '6110e4d6'],
};

/**
 * Goal bank templates whose target changed with their wording: the earlier built-in target. bank-0344 and bank-0350
 * said "10/10 therapeutic trials" and had "in 4 out of 5 opportunities" (target 80) added on top; the added criterion
 * was dropped in 5.12.4 and the target became 100 to match the text. bank-0348 similarly said "10/10 trials" while
 * keeping target 80, and is now 100. A stored copy at the earlier target with the current (or earlier built-in) text
 * gets the new target; one whose target or text the user changed is left alone.
 */
const BANK_TARGET_UPDATES: Record<string, { from: number }> = {
  'bank-0344': { from: 80 },
  'bank-0348': { from: 80 },
  'bank-0350': { from: 80 },
};

/**
 * Brings stored copies of built-in templates up to the current goal statement, where the stored one is still
 * the earlier built-in wording: a goal bank template whose text was tidied (see tidy_text in the importer), or an
 * original built-in template that had no goal statement. Text the user has edited is left alone, as are goals
 * already assigned to students.
 */
export function applyDefaultTemplateTextUpdates<T extends GoalTemplate>(templates: T[]): { templates: T[]; changed: boolean } {
  let changed = false;
  const updated = templates.map(template => {
    if (!template.isDefault) return template;
    const current = template.bankId
      ? DEFAULT_GOAL_TEMPLATES.find(t => t.bankId === template.bankId)
      : DEFAULT_GOAL_TEMPLATES.find(t => t.name === defaultTemplateKey(template));
    if (!current) return template;
    const earlier = template.bankId ? BANK_TEXT_UPDATES[template.bankId]
      : [...(BUILT_IN_TEXT_UPDATES[current.name] ?? []), ...((builtInTextUpdates as Record<string, string[]>)[current.name] ?? [])];
    // A copy the user records another way (a count instead of a percentage) keeps its wording: "[opportunities]"
    // can't be filled in from a count.
    const type = template.dataCaptureType || template.type;
    const currentCapture = current.dataCaptureType || current.type;
    const sameMeasure = type === currentCapture || (PERCENT_TYPES.has(type) && PERCENT_TYPES.has(currentCapture));
    // A field is updated when it is still an earlier built-in wording (or, for a goal statement, empty).
    const outdated = (field: 'generatedSmartGoal' | 'smartGoalPrompt') => {
      const value = template[field] ?? '';
      if (value === current[field]) return false;
      return earlier?.includes(textHash(value)) || (field === 'generatedSmartGoal' && value === '' && !template.bankId);
    };
    const statement = sameMeasure && outdated('generatedSmartGoal');
    const description = outdated('smartGoalPrompt');
    const targetUpdate = template.bankId ? BANK_TARGET_UPDATES[template.bankId] : undefined;
    const target = !!targetUpdate && template.sessionTargetValue === targetUpdate.from
      && current.sessionTargetValue !== undefined && current.sessionTargetValue !== targetUpdate.from
      && (statement || template.generatedSmartGoal === current.generatedSmartGoal);
    if (!statement && !description && !target) return template;
    changed = true;
    return {
      ...template,
      ...(statement ? { generatedSmartGoal: current.generatedSmartGoal } : {}),
      ...(description ? { smartGoalPrompt: current.smartGoalPrompt } : {}),
      ...(target ? { sessionTargetValue: current.sessionTargetValue } : {}),
    };
  });
  return { templates: updated, changed };
}

/**
 * Goals assigned from a built-in template that had no goal statement were given a placeholder ("SMART goal for
 * <name>"). They get the template's goal statement now; any other goal text is the user's and is left alone.
 */
export function applyAssignedGoalStatements<T extends Student>(students: T[], templates: GoalTemplate[]): { students: T[]; changed: boolean } {
  let changed = false;
  const updated = students.map(student => {
    let studentChanged = false;
    const goals = (student.goals || []).map(goal => {
      if (!goal.smartGoal?.startsWith('SMART goal for ')) return goal;
      const placeholderName = goal.smartGoal.slice('SMART goal for '.length);
      const renamedPlaceholder = templateRename(placeholderName, goal.type)?.to;
      const template = templates.find(t => t.id === goal.templateId)
        ?? templates.find(t => t.isDefault && (
          defaultTemplateKey(t) === placeholderName ||
          t.name === placeholderName ||
          (renamedPlaceholder !== undefined && (defaultTemplateKey(t) === renamedPlaceholder || t.name === renamedPlaceholder))
        ));
      if (!template?.generatedSmartGoal) return goal;
      studentChanged = true;
      return { ...goal, smartGoal: template.generatedSmartGoal, ...tagSettings(template) };
    });
    if (!studentChanged) return student;
    changed = true;
    return { ...student, goals };
  });
  return { students: changed ? updated : students, changed };
}

/**
 * Archives stored copies of retired built-in templates, once: they are marked `retired`, so a template the
 * user restores afterwards stays restored.
 */
export function applyDefaultTemplateRetirements<T extends GoalTemplate>(templates: T[]): { templates: T[]; changed: boolean } {
  let changed = false;
  const updated = templates.map(template => {
    if (!template.isDefault || template.retired || !RETIRED_NAMES.has(defaultTemplateKey(template))) return template;
    changed = true;
    return { ...template, isArchived: true, retired: true };
  });
  return { templates: updated, changed };
}

interface TemplateRename { to: string; isOriginalText: (text: string) => boolean }

// Story element templates once had another program's name in front ("<Name>: Retell…") and in their text
// ("a <Name> model story"). Stored copies are recognized by the rest of the name and renamed.
const STORY_NAME_PREFIX = 'Story elements: ';
const withoutProgramName = (text: string) => text.replace(/\ba [A-Z][a-z]+ [A-Z][a-z]+ model story\b/g, 'a model story');

/** The new name for a built-in template (or a goal copied from one) whose name changed, or null. */
// Goal bank names tidied by the importer ("HIS/HER" → "their", "[X]" → "___"); their description is unchanged.
const BANK_RENAMES = new Map((goalBankRenames as { from: string; to: string }[]).map(r => [r.from, r.to]));

// Built-in names put in sentence case like the rest ("Reduce Fronting of /k, g/" → "Reduce fronting of /k/ and /g/").
const BUILT_IN_RENAMES = new Map<string, string>([
  ['Use "Easy Onsets" to initiate speech', 'Use easy onsets to begin speech'],
  ['Use "Light Articulatory Contacts" during reading', 'Use light articulatory contacts during reading'],
  ['Eliminate Final Consonant Deletion in CVC words', 'Eliminate final consonant deletion in CVC words'],
  ['Reduce Fronting of /k, g/', 'Reduce fronting of /k/ and /g/'],
  ['Reduce Stopping of Fricatives (/s/, /f/)', 'Reduce stopping of fricatives (/s/, /f/)'],
  ['Eliminate Cluster Reduction for s-blends', 'Eliminate cluster reduction in s-blends'],
  ['Eliminate Cluster Reduction for l-blends', 'Eliminate cluster reduction in l-blends'],
  ['Reduce Gliding of /l/ to /w/', 'Reduce gliding of /l/ to /w/'],
  ['Reduce Gliding of /r/ to /w/', 'Reduce gliding of /r/ to /w/'],
  ['Reduce Deaffrication of "ch" to "sh"', 'Reduce deaffrication of /tʃ/ ("ch") to /ʃ/ ("sh")'],
  ['Reduce Weak Syllable Deletion in 3-syllable words', 'Reduce weak syllable deletion in 3-syllable words'],
  ['Reduce Prevocalic Voicing', 'Reduce prevocalic voicing'],
  ['Discrete Trial Training - Tacting', 'Tact objects (discrete trial training)'],
  ['Discrete Trials - 5 Trials', 'Respond to a targeted skill (5 discrete trials)'],
  ['GLP: Use language for a variety of communicative functions', 'Use language (including scripted phrases) for a variety of communicative functions'],
  ['GLP: Combine single words into two-word phrases', 'Combine single words into two-word phrases'],
  ['GLP: Spontaneously use a self-generated phrase', 'Spontaneously use a self-generated phrase'],
  ['GLP: Use grammar in self-generated sentences', 'Use grammar in self-generated sentences'],
  ['GLP: Increase inventory of mitigable gestalts', 'Expand repertoire of functional scripts and phrases'],
  ['GLP: Mitigate gestalts into smaller units', 'Modify familiar scripts or phrases into flexible combinations'],
]);

function templateRename(name: string, type: string | undefined): TemplateRename | null {
  const bank = BANK_RENAMES.get(name) ?? BUILT_IN_RENAMES.get(name);
  if (bank) return { to: bank, isOriginalText: () => false };
  const articulation = ARTICULATION_TEMPLATE_RENAMES.find(r => r.from === name);
  if (articulation) return { to: articulation.to, isOriginalText: text => text === articulation.fromPrompt };
  if (type !== 'STORY_ELEMENTS' || name.startsWith(STORY_NAME_PREFIX)) return null;
  const rest = /^[^:]+: (.+)$/.exec(name)?.[1];
  const current = rest && STORY_ELEMENTS_TEMPLATES.find(t => t.name === STORY_NAME_PREFIX + rest);
  if (!current) return null;
  return { to: current.name, isOriginalText: text => text !== current.smartGoalPrompt && withoutProgramName(text) === current.smartGoalPrompt };
}

/**
 * Renames stored copies of built-in templates whose names changed (see templateRename).
 * Runs before missing default templates are added, so a renamed template is not added a second time.
 * Description text is only replaced where it is still the original built-in wording.
 */
export function applyDefaultTemplateRenames<T extends GoalTemplate>(templates: T[]): { templates: T[]; changed: boolean } {
  let changed = false;
  const defaultNames = new Set(templates.filter(t => t.isDefault).map(defaultTemplateKey));
  const renamed = templates.flatMap(template => {
    const key = defaultTemplateKey(template);
    const rename = template.isDefault ? templateRename(key, template.type) : null;
    if (!rename) return [template];
    changed = true;
    // Already there under the new name (e.g. restored from a backup): drop the old copy.
    if (defaultNames.has(rename.to)) return [];
    const current = DEFAULT_GOAL_TEMPLATES.find(t => t.name === rename.to);
    // A template the user renamed keeps their name; only the built-in key moves to the new name.
    return [{
      ...template,
      name: template.name === key ? rename.to : template.name,
      defaultKey: rename.to,
      smartGoalPrompt: rename.isOriginalText(template.smartGoalPrompt) && current ? current.smartGoalPrompt : template.smartGoalPrompt,
    }];
  });
  return { templates: renamed, changed };
}

/** Renames goals assigned to students from a renamed built-in template (their sessions keep the goal id). */
export function applyAssignedGoalRenames<T extends Student>(students: T[]): { students: T[]; changed: boolean } {
  let changed = false;
  const renameGoal = (goal: Goal): Goal => {
    const rename = templateRename(goal.name, goal.type);
    if (!rename) return goal;
    changed = true;
    const current = DEFAULT_GOAL_TEMPLATES.find(t => t.name === rename.to);
    return {
      ...goal,
      name: rename.to,
      smartGoal: rename.isOriginalText(goal.smartGoal) && current ? current.smartGoalPrompt : goal.smartGoal,
    };
  };
  const updated = students.map(student => ({ ...student, goals: (student.goals || []).map(renameGoal) }));
  return { students: changed ? updated : students, changed };
}
