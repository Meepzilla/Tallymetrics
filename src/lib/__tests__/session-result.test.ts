import { describe, expect, it } from 'vitest';
import {
  NO_SESSION_NOTE, collectNotesTab, goalSessionLine, notesTabAsText, targetLine, wholeSessionNote, wholeSessionNoteText,
  type GoalNoteLine,
} from '../session-result';
import { commSessionNote } from '../session-note';
import { studentModes, type CommTrial } from '../communication-trials';
import type { CustomGoalType, Goal, SessionData } from '../types';
import { goal, session } from './helpers';

const ctx = { name: 'Ava', modes: studentModes() };
const text = (lines: GoalNoteLine[] | null) => (lines ?? []).map(l => `${l.label}: ${l.text}`);
const row = (outcome: CommTrial['outcome'], support: CommTrial['support'] = 'I', mode = 'aac'): CommTrial => ({ mode, support, outcome, at: null });

describe('goal lines, family A: trials and accuracy', () => {
  it('states correct of total, the percent, the prompts used and the target result', () => {
    const g = goal({ type: 'DISCRETE_TRIALS', sessionTargetValue: 80 });
    const data = { trials: ['correct', 'correct', 'incorrect', 'approximate', 'correct'], Independent: 3, Verbal: 2 };
    expect(text(goalSessionLine(g, data, ctx))).toEqual([
      'Result: Accuracy: 60%. Across all trials, Ava gave 3 correct responses, 1 incorrect response and 1 approximation out of 5 opportunities.',
      'Support: 60% of recorded responses were independent; the most frequent prompt was verbal (2).',
      'Target: 20 percentage points short of the session target (80%).',
    ]);
  });

  it('leaves out support when no prompt counters were used', () => {
    const g = goal({ type: 'ARTICULATION', sessionTargetValue: 75 });
    expect(text(goalSessionLine(g, { correct: 4, incorrect: 1 }, ctx))).toEqual([
      'Result: Accuracy: 80%. Across all trials, Ava gave 4 correct responses and 1 incorrect response out of 5 opportunities.',
      'Target: Met the session target (75%).',
    ]);
  });
});

describe('goal lines, family B: counts', () => {
  it('a frequency count with its rate over the observed minutes; a decrease goal reads "above" the target', () => {
    const g = goal({ type: 'BEHAVIOR_FREQUENCY', sessionTargetValue: 3 });
    expect(text(goalSessionLine(g, { count: 5, observationMinutes: 30 }, ctx))).toEqual([
      'Result: Occurrences: 5. Over 30 observed minutes, this is a rate of 10 per hour.',
      'Target: 2 above the session target (≤ 3 per session).',
    ]);
  });

  it('communication functions keep spontaneous, emerging and prompted apart, and name uses whose function is unknown', () => {
    const g = goal({ type: 'COMMUNICATION_FUNCTIONS', sessionTargetValue: 2 });
    const data = { requestingItemsSpontaneous: 3, commentingPrompted: 1, greetingEmerging: 2, unknownSpontaneous: 1 };
    const [result, target] = text(goalSessionLine(g, data, ctx));
    expect(result).toContain('Functions used spontaneously: 1.');
    expect(result).toContain('3 times spontaneously, 2 times in an emerging form without a prompt, and 1 time with a prompt');
    expect(result).toContain("Ava also communicated 1 time where the function couldn't be determined (1 spontaneous); these were recorded but not counted toward the goal.");
    expect(target).toBe('Target: 1 short of the session target (2 functions).');
  });
});

describe('goal lines, family C: time', () => {
  it('duration in minutes with episodes and share of observation', () => {
    const g = goal({ type: 'BEHAVIOR_DURATION', sessionTargetValue: 5 });
    expect(text(goalSessionLine(g, { episodeSeconds: [60, 120], observationMinutes: 20 }, ctx))).toEqual([
      'Result: Total minutes: 3 min. 2 episodes were timed, averaging 1.5 min each (longest 2 min). The behavior took up 15% of 20 observed minutes.',
      'Target: Met the session target (≤ 5 min).',
    ]);
  });

  it('communication duration notes the supports present', () => {
    const g = goal({ type: 'COMMUNICATION_DURATION' });
    expect(text(goalSessionLine(g, { episodeSeconds: [360], supportsPresent: ['V'] }, ctx))).toEqual([
      'Result: Total minutes: 6 min. 1 period was timed, lasting 6 min.',
      'Support: Supports present while engaged: visual or environmental support (1 session).',
    ]);
  });

  it('latency with no response in any trial still reports the trials, and the target cannot be compared', () => {
    const g = goal({ type: 'RESPONSE_TIME', sessionTargetValue: 5 });
    expect(text(goalSessionLine(g, { latencies: [null, null] }, ctx))).toEqual([
      'Result: Ava did not respond in any of the 2 trials.',
      'Target: No response time to compare with the session target (≤ 5 s average).',
    ]);
  });
});

describe('goal lines, family D: structured types', () => {
  it('task analysis: steps independent, steps with support and steps not done', () => {
    const g = goal({ type: 'TASK_ANALYSIS', sessionTargetValue: 80 });
    const data = { steps: [{ label: 'Wet hands', level: 'Independent' }, { label: 'Soap', level: 'Verbal' }, { label: 'Dry', level: 'NotDone' }] };
    expect(text(goalSessionLine(g, data, ctx))).toEqual([
      'Result: % of steps independent: 33.3%. 1 of 3 steps scored was done independently. Steps not done: Dry.',
      'Support: Steps done with support: Soap (verbal).',
      'Target: 46.7 percentage points short of the session target (80%).',
    ]);
  });

  it('GAS uses the level reached and the goal\'s own description of it', () => {
    const g = goal({ type: 'GOAL_ATTAINMENT_SCALE', sessionTargetValue: 0, gasLevelDescriptions: ['', '', '', 'Uses 3-word phrases', ''] });
    expect(text(goalSessionLine(g, { gasLevel: 1 }, ctx))).toEqual([
      'Result: Attainment level: +1 (Uses 3-word phrases)',
      'Target: Met the session target (level 0 (expected outcome)).',
    ]);
  });

  it('ABC: the incident count, and the antecedents and consequences as recorded, with no function read into them', () => {
    const g = goal({ type: 'BEHAVIOR_ABC', sessionTargetValue: 1 });
    const data = { incidents: [
      { time: '', antecedent: 'Transition', behavior: 'Yelling', consequence: 'Break given' },
      { time: '', antecedent: 'Demand', behavior: 'Used replacement skill', consequence: 'Praise' },
    ] };
    const lines = text(goalSessionLine(g, data, ctx));
    expect(lines[0]).toBe('Result: Problem behavior incidents: 1. 2 incidents were recorded: 1 with problem behavior and 1 where Ava used the replacement skill. Antecedents recorded: Transition (1), Demand (1). Consequences recorded: Break given (1), Praise (1).');
    expect(lines.join(' ')).not.toMatch(/function|escape|attention|tangible|sensory/i);
  });

  it('qualitative observation: the rating, the typed notes verbatim and the next step', () => {
    const g = goal({ type: 'QUALITATIVE_OBSERVATION', sessionTargetValue: 4 });
    expect(text(goalSessionLine(g, { rating: 4, notes: 'Engaged with peers at the sand table', nextStep: 'Add a peer model' }, ctx))).toEqual([
      'Result: Rating (1-5): 4 out of 5.',
      'Target: Met the session target (4 out of 5).',
      'Notes: Engaged with peers at the sand table',
      'Next step: Add a peer model',
    ]);
  });

  it('item mastery, language sample, intelligibility and vocabulary use their own summaries', () => {
    expect(text(goalSessionLine(goal({ type: 'ITEM_MASTERY' }), { items: [{ label: 'cat', result: 'correct' }, { label: 'dog', result: 'incorrect' }, { label: 'sun', result: '' }] }, ctx)))
      .toEqual(['Result: % of items correct: 50%. 1 of 2 items tried was correct. Correct: "cat". Incorrect: "dog".']);
    expect(text(goalSessionLine(goal({ type: 'LANGUAGE_SAMPLE' }), { utterances: [2, 3, 5], unit: 'words' }, ctx)))
      .toEqual(['Result: MLU (words): 3.33 words. 3 utterances were sampled; the longest utterance was 5 words.']);
    expect(text(goalSessionLine(goal({ type: 'INTELLIGIBILITY' }), { understood: 8, partlyUnderstood: 1, notUnderstood: 1 }, ctx)))
      .toEqual(['Result: 80.0% of utterances understood (8/10, 1 partly) · familiar listener, conversation']);
    // Vocabulary growth's target is a running total, so one session is never compared to it.
    expect(text(goalSessionLine(goal({ type: 'VOCABULARY_GROWTH', sessionTargetValue: 20 }), { words: [{ word: 'ball', category: 'nouns' }, { word: 'go', category: 'verbs', prompted: true }] }, ctx)))
      .toEqual(['Result: 1 unprompted word logged: "ball". 1 word used with a prompt: "go".']);
  });
});

describe('goal lines, family E: custom goal types', () => {
  const customType: CustomGoalType = {
    id: 'peer', version: 1, name: 'Peer bids', color: '#2b6cb0', kind: 'counter', counter: { label: 'Peer bids', perMinute: false },
    direction: 'increase', extras: { promptLevel: false, notes: true }, createdAt: '2026-01-01',
  };
  it('the measure in the type\'s own label, the target, and the typed notes verbatim; nothing else', () => {
    const g = goal({ type: 'CUSTOM', customType, sessionTargetValue: 5 });
    expect(text(goalSessionLine(g, { count: 3, notes: 'At recess, with two peers' }, ctx))).toEqual([
      'Result: Peer bids: 3.',
      'Target: 2 short of the session target (≥ 5 per session).',
      'Notes: At recess, with two peers',
    ]);
  });
});

describe('Communication Trials', () => {
  it('uses its own note exactly as before', () => {
    const g = goal({ type: 'COMMUNICATION_TRIALS', name: 'Request help', plan: { routine: 'Centers', response: 'Requests help' } });
    const data = { trials: [row('correct', 'V'), row('declined'), row('incorrect', 'M')], nextStep: 'Try at snack' };
    expect(goalSessionLine(g, data, ctx)).toEqual(commSessionNote(g, data, ctx.modes));
  });
});

describe('empty data', () => {
  it('a goal with nothing recorded has no lines', () => {
    expect(goalSessionLine(goal({ type: 'DISCRETE_TRIALS' }), { numberOfTrials: 5, trials: Array(5).fill('untouched') }, ctx)).toBeNull();
    expect(goalSessionLine(goal({ type: 'BEHAVIOR_FREQUENCY' }), { count: 0 }, ctx)).toBeNull();
    expect(goalSessionLine(goal({ type: 'QUALITATIVE_OBSERVATION' }), { rating: 3 }, ctx)).toBeNull();
    expect(goalSessionLine(goal({ type: 'COMMUNICATION_TRIALS' }), { trials: [] }, ctx)).toBeNull();
    expect(goalSessionLine(goal({ type: 'GOAL_ATTAINMENT_SCALE' }), {}, ctx)).toBeNull();
  });

  it('a session with no goal data and no General Notes has no note', () => {
    const s = session({ goals: [{ goalId: 'g1', goalName: 'Goal', goalType: 'ARTICULATION', data: { correct: 0, incorrect: 0 } }] });
    expect(wholeSessionNote(s, { name: 'Ava' })).toBeNull();
    expect(NO_SESSION_NOTE).toBe('No note can be written from this session yet.');
  });
});

describe('the whole session', () => {
  const art = goal({ id: 'a', name: 'Produce /s/', type: 'ARTICULATION', sessionTargetValue: 80 });
  const freq = goal({ id: 'f', name: 'Raise hand', type: 'COMMUNICATION_COUNT' });
  const idle = goal({ id: 'i', name: 'Untouched', type: 'DISCRETE_TRIALS' });
  const held = session({
    date: '2026-12-15T17:00:00.000Z', time: '09:00', endTime: '09:30', activity: 'Board game', notes: 'Tired after recess',
    accessBarriers: ['fatigue'],
    // Session order, which differs from the goal list order below.
    goals: [
      { goalId: 'f', goalName: 'Raise hand', goalType: 'COMMUNICATION_COUNT', data: { count: 4 } },
      { goalId: 'i', goalName: 'Untouched', goalType: 'DISCRETE_TRIALS', data: { trials: ['untouched'] } },
      { goalId: 'a', goalName: 'Produce /s/', goalType: 'ARTICULATION', data: { correct: 8, incorrect: 2 } },
    ],
    originalGoalHeaders: [art, freq, idle],
  });

  it('has a header, one block per goal with data in session order, and the General Notes last', () => {
    const note = wholeSessionNote(held, { name: 'Ava Lee' }, [art, freq, idle])!;
    expect(note.goals.map(b => b.goalName)).toEqual(['Raise hand', 'Produce /s/']);
    expect(wholeSessionNoteText(note)).toBe([
      `${note.header[0]}\nActivity: Board game`,
      'Raise hand\nResult: Times: 4.',
      'Produce /s/\nResult: Accuracy: 80%. Across all trials, Ava gave 8 correct responses and 2 incorrect responses out of 10 opportunities.\nTarget: Met the session target (80%).',
      'General notes: Tired after recess',
    ].join('\n\n'));
    expect(note.header[0]).toMatch(/2026, 9:00 AM – 9:30 AM$/);
  });

  it('is plain text with no markup', () => {
    expect(wholeSessionNoteText(wholeSessionNote(held, { name: 'Ava' })!)).not.toMatch(/[<>*#`]|\*\*/);
  });

  it('access barriers change no line', () => {
    const { accessBarriers: _barriers, ...noBarriers } = held;
    const without = wholeSessionNote(noBarriers, { name: 'Ava' });
    const withBarriers = wholeSessionNote(held, { name: 'Ava' });
    expect(withBarriers).toEqual(without);
    expect(wholeSessionNoteText(withBarriers!)).not.toMatch(/fatigue/i);
  });

  it('a missed session has the missed line only, and its note', () => {
    const note = wholeSessionNote(session({ missed: { reason: 'student-absent', note: 'Field trip' }, goals: [] }), { name: 'Ava' })!;
    expect(note.goals).toEqual([]);
    expect(note.attendance).toBe('Missed: Student absent');
    expect(wholeSessionNoteText(note).split('\n\n').slice(1)).toEqual(['Missed: Student absent', 'Note: Field trip']);
  });
});

describe('declined, refused and inaccessible are never failures', () => {
  const failure = /fail|wrong|non-?complian|complied|obey|behaved/i;
  it('in Communication Trials', () => {
    const g = goal({ type: 'COMMUNICATION_TRIALS', sessionTargetValue: 80 });
    const lines = text(goalSessionLine(g, { trials: [row('declined'), row('inaccessible'), row('declined')] }, ctx));
    expect(lines.join(' ')).not.toMatch(failure);
    expect(lines.join(' ')).not.toMatch(/incorrect/i);
  });
  it('in Feeding and Swallowing (refused trials)', () => {
    const g = goal({ type: 'FEEDING_SWALLOWING' });
    const lines = text(goalSessionLine(g, { foodOrLiquidName: 'Applesauce', textureOrConsistency: 'Puree', trialsAccepted: 4, trialsRefused: 2 }, ctx));
    expect(lines).toEqual(['Context: Applesauce, Puree', 'Result: 4 of 6 trials offered accepted; 2 refused.']);
    expect(lines.join(' ')).not.toMatch(failure);
    expect(lines.join(' ')).not.toMatch(/incorrect|accuracy/i);
  });
});

describe('the target line', () => {
  it('uses the goal\'s own target wording for met and not met, and never calls a goal mastered', () => {
    const trials = goal({ type: 'COMMUNICATION_TRIALS', plan: { criterion: 'frequency' } });
    expect(targetLine({ ...trials, sessionTargetValue: 2 }, { trials: [row('correct'), row('correct')] })).toBe('Met the session target (2 successful opportunities).');
    expect(targetLine({ ...trials, sessionTargetValue: 5 }, { trials: [row('correct'), row('correct')] })).toBe('3 short of the session target (5 successful opportunities).');
    const items = goal({ type: 'ITEM_MASTERY', sessionTargetValue: 90 });
    expect(targetLine(items, { items: [{ label: 'a', result: 'correct' }] })).toBe('Met the session target (90% of items correct).');
    expect(targetLine(goal({ type: 'ARTICULATION' }), { correct: 1 })).toBeNull();
    const all = [targetLine(items, { items: [{ label: 'a', result: 'correct' }] }), targetLine({ ...trials, sessionTargetValue: 5 }, { trials: [row('correct')] })];
    expect(all.join(' ')).not.toMatch(/master/i);
  });

  it('a functions goal that reached its functions but not its minimum of uses says so', () => {
    const g = goal({ type: 'COMMUNICATION_FUNCTIONS', sessionTargetValue: 1, sessionTargetUses: 5 });
    expect(targetLine(g, { requestingItemsSpontaneous: 2 })).toBe('3 uses short of the session target (1 function and at least 5 uses).');
  });
});

describe('Reports Notes tab', () => {
  const art = goal({ id: 'a', name: 'Produce /s/', type: 'ARTICULATION' });
  const sessions: SessionData[] = [
    session({ sessionId: 'old', date: '2026-12-01', time: '09:00', notes: 'Typed general', goals: [{ goalId: 'a', goalName: 'Produce /s/', goalType: 'ARTICULATION', data: { correct: 3, incorrect: 1, notes: 'Mirror helped' } }], originalGoalHeaders: [art] }),
    session({ sessionId: 'new', date: '2026-12-08', time: '09:00', goals: [{ goalId: 'a', goalName: 'Produce /s/', goalType: 'ARTICULATION', data: { correct: 1, incorrect: 1 } }], originalGoalHeaders: [art] }),
  ];

  it('lists generated notes beside typed ones by default, newest first, without repeating the typed goal notes', () => {
    const entries = collectNotesTab(sessions, [art], { name: 'Ava' });
    expect(entries.map(e => e.sessionId)).toEqual(['new', 'old']);
    expect(entries[1].goals.map(g => g.text)).toEqual(['Mirror helped']);
    expect(entries[1].generated[0].lines.map(l => l.part)).toEqual(['result']);
  });

  it('shows only generated or only typed notes when chosen', () => {
    expect(collectNotesTab(sessions, [art], { name: 'Ava' }, 'all', '', 'typed').every(e => e.generated.length === 0)).toBe(true);
    const generated = collectNotesTab(sessions, [art], { name: 'Ava' }, 'all', '', 'generated');
    expect(generated.map(e => [e.sessionId, e.general, e.goals.length, e.generated.length])).toEqual([['new', '', 0, 1], ['old', '', 0, 1]]);
    expect(collectNotesTab(sessions, [art], { name: 'Ava' }, 'general', '', 'generated')).toEqual([]);
  });

  it('copies what is shown as plain text, generated notes marked', () => {
    const copied = notesTabAsText(collectNotesTab(sessions, [art], { name: 'Ava' }));
    expect(copied).toContain('General: Typed general\nProduce /s/: Mirror helped\nProduce /s/ (generated):\nResult: Accuracy: 75%.');
  });
});

describe('Data Entry preview matches Session Details', () => {
  it('builds the same note from the state Save builds the session from', async () => {
    const { sessionFromState } = await import('../data-entry-session');
    const g1 = goal({ id: 'a', name: 'Produce /s/', type: 'ARTICULATION' });
    const g2 = goal({ id: 'b', name: 'Request', type: 'COMMUNICATION_TRIALS' });
    const g3 = goal({ id: 'c', name: 'Raise hand', type: 'BEHAVIOR_FREQUENCY' });
    const state = {
      studentId: 'st1', studentName: 'Ava Lee', activity: 'Snack', notes: 'Good focus', originalGoalHeaders: [g1, g2, g3] as Goal[],
      goalData: { a: { correct: 2, incorrect: 1, recorded: true }, b: { trials: [row('correct')], recorded: true }, c: { count: 2, recorded: true } },
    };
    const when = { date: new Date('2026-12-20T17:00:00.000Z'), time: '09:00', endTime: '09:20' };
    const preview = wholeSessionNoteText(wholeSessionNote(sessionFromState(state, when), { name: 'Ava Lee' })!);
    const saved: SessionData = { ...sessionFromState(state, when), sessionId: 'x' };
    // What Session Details shows for the saved session (round-tripped through storage as JSON).
    expect(wholeSessionNoteText(wholeSessionNote(JSON.parse(JSON.stringify(saved)), { name: 'Ava Lee' }, [g1, g2, g3])!)).toBe(preview);
    expect(preview.split('\n\n')).toHaveLength(5);
  });
});

describe('SOAP form', () => {
  const g1 = goal({ id: 'a', name: 'Produce /s/', type: 'ARTICULATION' });
  const g2 = goal({ id: 'b', name: 'Raise hand', type: 'BEHAVIOR_FREQUENCY' });
  const s = session({
    date: '2026-12-15T17:00:00.000Z', time: '09:00', endTime: '09:30', activity: 'Board game', notes: 'Tired after recess',
    goals: [
      { goalId: 'a', goalName: 'Produce /s/', goalType: 'ARTICULATION', data: { correct: 3, incorrect: 1, nextStep: 'Move to phrases' } },
      { goalId: 'b', goalName: 'Raise hand', goalType: 'BEHAVIOR_FREQUENCY', data: { count: 2 } },
    ],
    originalGoalHeaders: [g1, g2],
  });

  it('starts the Plan from the goals\' next steps, as typed', async () => {
    const { soapPlanStart } = await import('../session-result');
    expect(soapPlanStart(wholeSessionNote(s, { name: 'Ava' }))).toBe('Produce /s/: Move to phrases');
    expect(soapPlanStart(null)).toBe('');
  });

  it('puts the generated note under Objective, without next steps, and keeps blank sections headed', async () => {
    const { soapNoteText } = await import('../session-result');
    const note = wholeSessionNote(s, { name: 'Ava' })!;
    const out = soapNoteText(note, { subjective: '', assessment: '  ', plan: 'Produce /s/: Move to phrases' });
    expect(out).toBe([
      note.header.join('\n'),
      'Subjective:\n',
      'Objective:\nProduce /s/\nResult: Accuracy: 75%. Across all trials, Ava gave 3 correct responses and 1 incorrect response out of 4 opportunities.\n\nRaise hand\nResult: Occurrences: 2.\n\nGeneral notes: Tired after recess',
      'Assessment:\n',
      'Plan:\nProduce /s/: Move to phrases',
    ].join('\n\n'));
    expect(out.match(/Move to phrases/g)).toHaveLength(1);
  });

  it('uses what the clinician typed', async () => {
    const { soapNoteText } = await import('../session-result');
    const out = soapNoteText(wholeSessionNote(s, { name: 'Ava' })!, { subjective: 'Reported a headache', assessment: 'Steady accuracy', plan: 'Phrases next week' });
    expect(out).toContain('Subjective:\nReported a headache');
    expect(out).toContain('Assessment:\nSteady accuracy');
    expect(out).toContain('Plan:\nPhrases next week');
    expect(out).not.toMatch(/[<>*#`]/);
  });
});
