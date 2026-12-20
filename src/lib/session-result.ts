// The whole-session note: one note per session per student, written from the data recorded in that session, covering
// every goal worked on (in session order) with the session's General Notes at the end. Like the Communication Trials
// note (session-note.ts), it is generated each time it is shown and never stored; only the typed parts are stored
// (the goal's notes, its optional next step and the session's General Notes), and those are quoted as typed.
//
// Rules for every goal type:
// - Numbers come only from the recorded data. A goal with nothing recorded has no lines, never blank ones.
// - Access barriers are never part of a goal's lines (they belong to the session, apart from any result).
// - Declined, refused and inaccessible responses are recorded, never scored or worded as failures.
// - Lines say what the student did and the support given, never compliance.
// - Support and prompt levels appear only where the goal type recorded them; nothing is inferred.
// - The target line uses the goal's own target wording and only says whether this session met it: one session
//   never makes a goal mastered.
// Where the progress report already words the same data (report-narrative.ts), the note uses that sentence, so a
// session note and a report never describe the same session two different ways.

import type { Goal, SessionData, Student } from './types';
import { commSessionNote, nextStepOf, NOTE_PART_LABELS, type NotePart } from './session-note';
import { goalMeasure, goalMeasureInfo, goalNotes, goalResponses, isLatencyGoal, sessionMeetsTarget, meetsTarget } from './goal-measures';
import { getGoalTypeDef } from './goal-types';
import {
  captureTypeOf, commCountedUses, commUsesMinimum, goalDirection, incidentChoices, summarizeAbc, summarizeCommunicationFunctions,
  summarizeLatency, toolTypeOf, type AbcIncident,
} from './goal-constants';
import { studentModes, type CommMode } from './communication-trials';
import {
  abcIncidentsSentence, commDurationSupportsSentence, commFunctionsSentences, durationSentences, fluencySentence, frequencyRateSentence,
  intervalSentence, latencySentence, promptsSentence, responsesSentence, storySentences,
} from './report-narrative';
import { intelligibilityResultText } from './intelligibility';
import { taskAnalysisSummary, STEP_LEVEL_LABELS, type TaskStepScore } from './task-analysis';
import { itemScores, itemMasterySummary } from './item-mastery';
import { goalWordCategory, vocabUnitWord, vocabularySessionSummary } from './vocabulary-growth';
import { formatSampleLength, languageSampleSummary, sessionSampleUnit } from './language-sample';
import { gasLevelText, isGasLevel } from './gas';
import { compareSessionsOldestFirst, formatDate, formatGoalTarget, plural } from './helpers';
import { fillNameBlanks } from './goal-blanks';
import { MISSED_REASONS, MISSED_REASON_SHORT } from './attendance';
import { collectSessionNotes, formatSessionTime, notesAsText, type NotesFilter, type SessionNotesEntry } from './report-notes';

/** The parts of a goal's lines: the Communication Trials note's parts, plus the target and the goal's typed notes. */
export type ResultPart = NotePart | 'target' | 'notes';
export const RESULT_PART_LABELS: Record<ResultPart, string> = { ...NOTE_PART_LABELS, target: 'Target', notes: 'Notes' };

/** One labelled line of a goal's note: the same shape as a Communication Trials note line. */
export interface GoalNoteLine { part: ResultPart; label: string; text: string }

export interface GoalLineContext {
  /** The student's first name, as the progress report refers to them. */
  name: string;
  /** The student's communication modes (Communication Trials). */
  modes: CommMode[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const quoteList = (items: string[]) => items.map(i => `"${i}"`).join(', ');

/** The student's first name, as the narrative uses it. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** "Accuracy: 72%", "Occurrences: 4": the goal's measure label with the session's value, worded as reports word it. */
function measureText(goal: Goal, value: number): string {
  const label = goalMeasureInfo(goal).label;
  return `${label}: ${getGoalTypeDef(goal).formatValue(goal, value)}.`;
}

/** How far a value is from the target, in the goal's units. */
function distanceText(goal: Goal, distance: number): string {
  const d = round1(distance);
  const info = goalMeasureInfo(goal);
  if (info.unit === '%') return `${d} percentage ${d === 1 ? 'point' : 'points'}`;
  if (captureTypeOf(goal) === 'GOAL_ATTAINMENT_SCALE' || (captureTypeOf(goal) === 'CUSTOM' && goal.customType?.kind === 'gas')) return plural(d, 'level');
  if (info.label.startsWith('Rating')) return plural(d, 'point');
  return getGoalTypeDef(goal).formatValue(goal, d);
}

/**
 * Whether this session met the goal's session target, in the goal's own target wording. Null when the goal has no
 * target or no measure in the session. Vocabulary growth is left out: its target is a running total across
 * sessions, which one session's words can't be compared to.
 */
export function targetLine(goal: Goal, data: Record<string, any>): string | null {
  const target = goal.sessionTargetValue;
  if (target === undefined || target === null || !Number.isFinite(Number(target))) return null;
  if (captureTypeOf(goal) === 'VOCABULARY_GROWTH') return null;
  const value = goalMeasure(goal, data);
  const wording = formatGoalTarget(goal, target, goal.targetDirection, goal.sessionTargetUses);
  if (value === null) {
    // A latency session with trials and no response has no time, so the target could not be met in it.
    return isLatencyGoal(goal) && summarizeLatency(data).trialCount > 0 ? `No response time to compare with the session target (${wording}).` : null;
  }
  if (sessionMeetsTarget(goal, data, target)) return `Met the session target (${wording}).`;
  if (meetsTarget(goal, value, target)) {
    // Communication Functions: the functions target was reached, the minimum of uses was not.
    const uses = commCountedUses(summarizeCommunicationFunctions(data), goal);
    const short = commUsesMinimum(goal) - uses;
    return `${plural(short, 'use')} short of the session target (${wording}).`;
  }
  const over = goalDirection(goal) === 'decrease';
  return `${distanceText(goal, Math.abs(round1(value) - target))} ${over ? 'above' : 'short of'} the session target (${wording}).`;
}

/** ABC: the antecedents and consequences recorded, with how many incidents had each, as recorded (no reading of them). */
function abcRecordedSentences(data: Record<string, any>): string[] {
  const incidents = (Array.isArray(data.incidents) ? data.incidents : []).filter((i: unknown) => !!i && typeof i === 'object') as AbcIncident[];
  const tally = (values: string[]) => {
    const counts = new Map<string, number>();
    for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    return [...counts].map(([v, n]) => `${v} (${n})`).join(', ');
  };
  const lines: string[] = [];
  const antecedents = tally(incidents.flatMap(i => incidentChoices(i).antecedents));
  const consequences = tally(incidents.flatMap(i => incidentChoices(i).consequences));
  if (antecedents) lines.push(`Antecedents recorded: ${antecedents}.`);
  if (consequences) lines.push(`Consequences recorded: ${consequences}.`);
  return lines;
}

/** Whether anything was recorded for the goal in the session (beyond its typed notes and next step). */
function hasRecordedData(goal: Goal, data: Record<string, any>): boolean {
  if (goalMeasure(goal, data) !== null) return true;
  const type = captureTypeOf(goal);
  if (isLatencyGoal(goal)) return summarizeLatency(data).trialCount > 0;
  if (type === 'BEHAVIOR_ABC') return summarizeAbc(data).incidentCount > 0;
  if (type === 'COMMUNICATION_FUNCTIONS') return summarizeCommunicationFunctions(data).anyTallied;
  return false;
}

/** The result and support sentences for one goal's session data, by goal type family. */
function resultSentences(goal: Goal, data: Record<string, any>, ctx: GoalLineContext): { context: string[]; result: string[]; support: string[] } {
  const type = captureTypeOf(goal);
  const tool = toolTypeOf(type);
  const value = goalMeasure(goal, data);
  const measured = value === null ? [] : [measureText(goal, value)];
  const one = [data];
  const out = { context: [] as string[], result: [] as string[], support: [] as string[] };
  const push = (list: string[], ...lines: (string | null | undefined)[]) => { for (const l of lines) if (l) list.push(l); };
  const prompts = () => push(out.support, promptsSentence(goal, one));

  // Family E: user-made goal types. Only the measure, in the type's own label; nothing else is worded.
  if (type === 'CUSTOM') {
    push(out.result, ...measured);
    prompts();
    return out;
  }

  switch (type) {
    // Family D: types with their own summary helpers.
    case 'ITEM_MASTERY': {
      const s = itemMasterySummary(data);
      const scores = itemScores(data, []);
      const correct = scores.filter(i => i.result === 'correct').map(i => i.label);
      const incorrect = scores.filter(i => i.result === 'incorrect').map(i => i.label);
      push(out.result, ...measured, s.tried ? `${s.correct} of ${plural(s.tried, 'item')} tried ${s.correct === 1 ? 'was' : 'were'} correct.` : null);
      push(out.result, correct.length ? `Correct: ${quoteList(correct)}.` : null, incorrect.length ? `Incorrect: ${quoteList(incorrect)}.` : null);
      return out;
    }
    case 'TASK_ANALYSIS': {
      const s = taskAnalysisSummary(data);
      // Saved data can come from a file: only steps with a level this version knows are worded.
      const steps = (Array.isArray(data.steps) ? data.steps as TaskStepScore[] : [])
        .filter(st => st && typeof st === 'object' && Object.hasOwn(STEP_LEVEL_LABELS, String(st.level)))
        .map(st => ({ label: String(st.label ?? ''), level: st.level as keyof typeof STEP_LEVEL_LABELS }));
      push(out.result, ...measured, s.scored ? `${s.independent} of ${plural(s.scored, 'step')} scored ${s.independent === 1 ? 'was' : 'were'} done independently.` : null);
      const supported = steps.filter(st => st.level !== 'Independent' && st.level !== 'NotDone').map(st => `${st.label} (${STEP_LEVEL_LABELS[st.level].toLowerCase()})`);
      const notDone = steps.filter(st => st.level === 'NotDone').map(st => st.label);
      push(out.support, supported.length ? `Steps done with support: ${supported.join(', ')}.` : null);
      push(out.result, notDone.length ? `Steps not done: ${notDone.join(', ')}.` : null);
      return out;
    }
    case 'VOCABULARY_GROWTH': {
      const s = vocabularySessionSummary(goal, data);
      const cat = goalWordCategory(goal);
      push(out.result,
        s.unpromptedCount ? `${s.unpromptedCount} unprompted ${vocabUnitWord(cat, s.unpromptedCount)} logged: ${quoteList(s.unprompted.map(w => w.word))}.` : null,
        s.promptedCount ? `${s.promptedCount} ${vocabUnitWord(cat, s.promptedCount)} used with a prompt: ${quoteList(s.prompted.map(w => w.word))}.` : null);
      if (!s.unpromptedCount && !s.promptedCount && value !== null) push(out.result, `No ${vocabUnitWord(cat, 2)} logged.`);
      return out;
    }
    case 'LANGUAGE_SAMPLE': {
      const s = languageSampleSummary(data);
      const unit = sessionSampleUnit(data, goal);
      push(out.result, ...measured, s.utterances ? `${plural(s.utterances, 'utterance')} ${s.utterances === 1 ? 'was' : 'were'} sampled; the longest utterance was ${formatSampleLength(s.longest, unit)}.` : null);
      return out;
    }
    case 'INTELLIGIBILITY':
      push(out.result, value === null ? null : intelligibilityResultText(data, goal));
      return out;
    case 'GOAL_ATTAINMENT_SCALE':
      push(out.result, isGasLevel(data.gasLevel) ? `Attainment level: ${gasLevelText(goal, data.gasLevel)}` : null);
      return out;
    case 'FLUENCY_SYLLABLE_STUTTER': {
      push(out.result, ...measured, value === null ? null : fluencySentence(one));
      const secondary = String(data.secondaryBehaviors ?? '').trim();
      push(out.result, secondary ? `Secondary behaviors: ${secondary}` : null);
      prompts();
      return out;
    }
    case 'FEEDING_SWALLOWING': {
      // Refusals are recorded as the student's response, never worded as failures.
      const r = goalResponses(goal, data)!;
      const offered = r.correct + r.incorrect;
      push(out.context, [String(data.foodOrLiquidName ?? '').trim(), String(data.textureOrConsistency ?? '').trim()].filter(Boolean).join(', '));
      push(out.result, offered ? `${r.correct} of ${plural(offered, 'trial')} offered accepted${r.incorrect ? `; ${r.incorrect} refused` : ''}.` : null);
      prompts();
      return out;
    }
    case 'BEHAVIOR_ABC':
      push(out.result, ...measured, abcIncidentsSentence(ctx.name, one), ...abcRecordedSentences(data));
      return out;
    case 'QUALITATIVE_OBSERVATION':
    case 'COGNITIVE':
      push(out.result, ...measured);
      prompts();
      return out;
    case 'STORY_ELEMENTS':
      push(out.result, ...measured, ...(value === null ? [] : storySentences(ctx.name, one)));
      return out;
    // Family B: counts.
    case 'COMMUNICATION_FUNCTIONS':
      push(out.result, ...measured, ...commFunctionsSentences(ctx.name, goal, one));
      return out;
  }

  if (tool === 'BEHAVIOR_FREQUENCY') {
    push(out.result, ...measured, frequencyRateSentence(one));
    return out;
  }
  // Family C: time.
  if (tool === 'BEHAVIOR_DURATION') {
    push(out.result, ...measured, ...durationSentences(goal, one));
    push(out.support, type === 'COMMUNICATION_DURATION' ? commDurationSupportsSentence(one) : null);
    return out;
  }
  if (tool === 'BEHAVIOR_INTERVAL') {
    push(out.result, ...measured, intervalSentence(one));
    return out;
  }
  if (isLatencyGoal(goal)) {
    push(out.result, ...measured, latencySentence(ctx.name, one));
    return out;
  }
  // Family A: trials and accuracy (Discrete and Sequenced Trials, Articulation, Phonological Processes, Language
  // Comprehension and Expression, AAC, Communication Opportunities, Prompting).
  push(out.result, ...measured, responsesSentence(ctx.name, goal, one));
  prompts();
  return out;
}

/**
 * One goal's lines for one session, in order: context, result, support, target, notes, next step. Null when nothing
 * was recorded for the goal and nothing typed for it. Communication Trials goals use their own note unchanged.
 */
export function goalSessionLine(goal: Goal, data: Record<string, any> | undefined, ctx: GoalLineContext): GoalNoteLine[] | null {
  const d = data ?? {};
  if (captureTypeOf(goal) === 'COMMUNICATION_TRIALS') return commSessionNote(goal, d, ctx.modes);

  const lines: GoalNoteLine[] = [];
  const add = (part: ResultPart, texts: (string | null | undefined)[]) => {
    const text = texts.filter(Boolean).join(' ');
    if (text) lines.push({ part, label: RESULT_PART_LABELS[part], text });
  };
  if (hasRecordedData(goal, d)) {
    const s = resultSentences(goal, d, ctx);
    add('context', s.context);
    add('result', s.result);
    add('support', s.support);
    add('target', [targetLine(goal, d)]);
  }
  add('notes', [goalNotes(d)]);
  add('next', [nextStepOf(d)]);
  return lines.length ? lines : null;
}

// ---- The whole session ----

export interface GoalNoteBlock { goalId: string; goalName: string; lines: GoalNoteLine[] }

export interface WholeSessionNote {
  /** Date and time, then the activity where recorded. */
  header: string[];
  /** One block per goal with lines, in the order the goals appear in the session. */
  goals: GoalNoteBlock[];
  /** The session's General Notes, as typed. */
  general: string;
  /** A missed session's line, e.g. "Missed: Student absent" (no goal blocks). */
  attendance?: string;
}

type NoteSession = Pick<SessionData, 'date' | 'time' | 'activity' | 'notes' | 'goals' | 'originalGoalHeaders' | 'missed'> & Partial<Pick<SessionData, 'endTime'>>;

/** The goal a session's data was recorded for: its header saved with the session, else the student's goal, else the name saved with the data. */
function goalFor(session: NoteSession, entry: SessionData['goals'][number], goals: Goal[]): Goal {
  return session.originalGoalHeaders?.find(g => g.id === entry.goalId)
    ?? goals.find(g => g.id === entry.goalId)
    ?? ({ id: entry.goalId, name: entry.goalName, type: entry.goalType, smartGoal: '' } as Goal);
}

/**
 * The note for one session of one student. Null when it has nothing to say: no goal with lines and no General Notes
 * (a missed session always has its attendance line).
 */
export function wholeSessionNote(session: NoteSession, student: Pick<Student, 'name'> & Partial<Pick<Student, 'commModes'>>, goals: Goal[] = []): WholeSessionNote | null {
  const time = [formatSessionTime(session.time), session.endTime ? formatSessionTime(session.endTime) : ''].filter(Boolean).join(' – ');
  const header = [[formatDate(session.date), time].filter(Boolean).join(', ')];
  if (session.missed) {
    return {
      header,
      goals: [],
      general: String(session.missed.note ?? '').trim(),
      // The reason's short label, as Reports name it; an unknown reason reads as Other, as attendance counts it.
      attendance: `Missed: ${MISSED_REASON_SHORT[(MISSED_REASONS as readonly string[]).includes(session.missed.reason) ? session.missed.reason : 'other']}`,
    };
  }
  const activity = String(session.activity ?? '').trim();
  if (activity) header.push(`Activity: ${activity}`);
  const ctx: GoalLineContext = { name: firstName(student.name), modes: studentModes(student) };
  const blocks: GoalNoteBlock[] = [];
  for (const entry of session.goals ?? []) {
    const goal = goalFor(session, entry, goals);
    const lines = goalSessionLine(goal, entry.data, ctx);
    if (lines) blocks.push({ goalId: entry.goalId, goalName: fillNameBlanks(goal) || goal.name || entry.goalName, lines });
  }
  const general = String(session.notes ?? '').trim();
  if (!blocks.length && !general) return null;
  return { header, goals: blocks, general };
}

/** What the UI says when a session has no note. */
export const NO_SESSION_NOTE = 'No note can be written from this session yet.';

/** The note as plain text: no markup, one line per part, a blank line between blocks. */
export function wholeSessionNoteText(note: WholeSessionNote): string {
  const sections = [note.header.join('\n')];
  if (note.attendance) sections.push(note.attendance);
  for (const block of note.goals) sections.push([block.goalName, ...block.lines.map(l => `${l.label}: ${l.text}`)].join('\n'));
  if (note.general) sections.push(`${note.attendance ? 'Note' : 'General notes'}: ${note.general}`);
  return sections.join('\n\n');
}

/** One goal's lines as plain text. */
export function goalLinesText(lines: GoalNoteLine[]): string {
  return lines.map(l => `${l.label}: ${l.text}`).join('\n');
}

// ---- Reports → Notes tab ----

/** Which notes the Notes tab lists: generated session notes, typed notes, or both (the default). */
export type NoteSource = 'both' | 'generated' | 'typed';

export interface NotesTabEntry extends SessionNotesEntry {
  /** The generated lines per goal (typed goal notes left out: they are listed with the typed notes). */
  generated: GoalNoteBlock[];
}

/**
 * The Notes tab's entries: the typed notes (collectSessionNotes) with each session's generated goal lines beside
 * them, newest first. The goal filter and search apply to both; "General Notes only" shows no generated lines.
 */
export function collectNotesTab(
  sessions: SessionData[],
  goals: Goal[],
  student: Pick<Student, 'name'> & Partial<Pick<Student, 'commModes'>>,
  filter: NotesFilter = 'all',
  query = '',
  source: NoteSource = 'both',
): NotesTabEntry[] {
  const typed = source === 'generated' ? [] : collectSessionNotes(sessions, goals, filter, query);
  const typedById = new Map(typed.map(e => [e.sessionId, e]));
  const q = query.trim().toLowerCase();
  const goalId = typeof filter === 'object' ? filter.goalId : null;
  const ctx: GoalLineContext = { name: firstName(student.name), modes: studentModes(student) };
  const out: NotesTabEntry[] = [];
  for (const session of [...sessions].sort(compareSessionsOldestFirst).reverse()) {
    const generated: GoalNoteBlock[] = [];
    if (source !== 'typed' && filter !== 'general' && !session.missed) {
      for (const entry of session.goals ?? []) {
        if (goalId !== null && entry.goalId !== goalId) continue;
        const goal = goalFor(session, entry, goals);
        const lines = (goalSessionLine(goal, entry.data, ctx) ?? []).filter(l => l.part !== 'notes');
        if (!lines.length) continue;
        // The goal's current name, as the typed notes show it; the name it was saved with for a goal since removed.
        const current = goals.find(g => g.id === entry.goalId);
        const goalName = current ? fillNameBlanks(current) || current.name : fillNameBlanks(goal) || entry.goalName;
        if (q && !goalName.toLowerCase().includes(q) && !lines.some(l => l.text.toLowerCase().includes(q))) continue;
        generated.push({ goalId: entry.goalId, goalName, lines });
      }
    }
    const t = typedById.get(session.sessionId);
    if (!t && !generated.length) continue;
    out.push(t ? { ...t, generated } : {
      sessionId: session.sessionId, date: session.date, time: session.time, general: '', goals: [], generated,
    });
  }
  return out;
}

/** The Notes tab's entries as plain text, for Copy notes: what is shown, generated lines marked as such. */
export function notesTabAsText(entries: NotesTabEntry[]): string {
  return entries.map(e => {
    const typed = notesAsText([e]);
    const generated = e.generated.map(b => [`${b.goalName} (generated):`, ...b.lines.map(l => `${l.label}: ${l.text}`)].join('\n'));
    return [typed, ...generated].join('\n');
  }).join('\n\n');
}

// ---- SOAP form (Copy as SOAP) ----

/**
 * The SOAP form of a whole-session note: the generated note goes under Objective; Subjective, Assessment and Plan
 * are the clinician's, typed when copying and never stored. Plan starts from the goals' typed next steps, as
 * written, until the clinician changes it. The next steps are not repeated under Objective.
 */
export const SOAP_SECTIONS = [
  { key: 'subjective', label: 'Subjective' },
  { key: 'objective', label: 'Objective' },
  { key: 'assessment', label: 'Assessment' },
  { key: 'plan', label: 'Plan' },
] as const;

export interface SoapTyped { subjective: string; assessment: string; plan: string }

/** The Plan's starting text: each goal's typed next step, one per line, under the goal's name. */
export function soapPlanStart(note: WholeSessionNote | null): string {
  if (!note) return '';
  return note.goals
    .flatMap(b => b.lines.filter(l => l.part === 'next').map(l => `${b.goalName}: ${l.text}`))
    .join('\n');
}

/** The Objective section: the generated note without its header (shown above the sections) and next steps (in Plan). */
export function soapObjectiveText(note: WholeSessionNote): string {
  const sections: string[] = [];
  if (note.attendance) sections.push(note.attendance);
  for (const block of note.goals) {
    const lines = block.lines.filter(l => l.part !== 'next');
    if (lines.length) sections.push([block.goalName, ...lines.map(l => `${l.label}: ${l.text}`)].join('\n'));
  }
  if (note.general) sections.push(`${note.attendance ? 'Note' : 'General notes'}: ${note.general}`);
  return sections.join('\n\n');
}

/** The note as plain-text SOAP: the session header, then the four headed sections; a section left blank keeps its heading. */
export function soapNoteText(note: WholeSessionNote, typed: SoapTyped): string {
  const body: Record<(typeof SOAP_SECTIONS)[number]['key'], string> = {
    subjective: typed.subjective.trim(),
    objective: soapObjectiveText(note),
    assessment: typed.assessment.trim(),
    plan: typed.plan.trim(),
  };
  return [note.header.join('\n'), ...SOAP_SECTIONS.map(s => `${s.label}:\n${body[s.key]}`)].join('\n\n');
}
