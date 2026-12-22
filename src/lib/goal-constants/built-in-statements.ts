import type { GoalTemplate, GoalType } from '../types';

// The original built-in templates were written as a short sentence ("Student will produce /p/ in the initial
// position of words.") with no goal statement, so goals assigned from them had none. Their goal statements are
// written here in the goal bank's form: "By [date], [student] will … with [target] accuracy across [sessions]
// consecutive sessions, as measured by SLP or teacher observation and data collection." The tags are filled in from
// the goal's settings once assigned (goal-placeholders.ts).

type BuiltInTemplate = Omit<GoalTemplate, 'id' | 'createdAt' | 'userId'>;

const MEASURED_BY = 'as measured by SLP or teacher observation and data collection';
const MEASURED_BY_STAFF = 'as measured by teacher or staff observation and data collection';
const MASTERY = 'across [sessions] consecutive sessions';

/** How the target is stated, for templates whose sentence doesn't state it (a leading comma joins it to the sentence). */
function criterion(type: GoalType, target: number | undefined): string {
  switch (type) {
    case 'AAC':
    case 'FEEDING_SWALLOWING':
    case 'COMMUNICATION_OPPORTUNITIES':
      return 'in [target] of opportunities';
    case 'COMMUNICATION_TRIALS':
      return 'in [target] of scored opportunities, in any mode';
    case 'STORY_ELEMENTS':
      return ', with a story score of [target],';
    case 'QUALITATIVE_OBSERVATION':
    case 'COGNITIVE':
      return ', with a rating of at least [target] out of 5,';
    case 'GOAL_ATTAINMENT_SCALE':
      // The target is a level, not a percentage: 0 is the expected outcome, as the words after it say.
      return `, with an attainment level of at least ${target ?? 0} (the expected outcome),`;
    case 'COMMUNICATION_FUNCTIONS':
    case 'COMMUNICATION_COUNT':
    case 'COMMUNICATION_DURATION':
    case 'RESPONSE_TIME':
    case 'BEHAVIOR_FREQUENCY':
    case 'BEHAVIOR_DURATION':
    case 'BEHAVIOR_INTERVAL':
    case 'BEHAVIOR_LATENCY':
    case 'BEHAVIOR_ABC':
    case 'TASK_ANALYSIS':
    case 'LANGUAGE_SAMPLE':
    case 'VOCABULARY_GROWTH':
    case 'INTELLIGIBILITY':
      return ''; // stated in the sentence itself
    default:
      return 'with [target] accuracy';
  }
}

/**
 * Sentences that don't fit the pattern, or whose criterion has to be restated so it matches the goal's measure
 * (fluency is measured as % fluent syllables, so "stuttering on less than 5%" becomes "at least 95% fluent").
 */
const STATEMENTS: Record<string, string> = {
  'AAC: Use body language to supplement a message':
    'By [date], [student] will use appropriate body language (e.g., nodding, shaking head) in conjunction with their AAC message to add clarity or emphasis in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Pair a vocalization/word approximation with device use':
    'By [date], [student] will pair a vocalization or word approximation with their AAC device selection to create a multimodal message in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Pair a gesture with a selected symbol':
    'By [date], [student] will pair a non-verbal gesture (e.g., pointing, waving) with a corresponding message on their AAC system in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Repair a communication breakdown':
    'By [date], when a communication partner does not understand, [student] will use a strategy to repair the breakdown (e.g., trying the message again, pointing, adding another word) in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Indicate when a vocabulary word is missing':
    'By [date], [student] will use a strategy (e.g., pointing to “word not here,” saying “help”) to indicate when a needed word is not available on their device in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use device to gain attention appropriately':
    'By [date], [student] will use a pre-programmed message (e.g., “excuse me,” “look”) to gain a communication partner’s attention before communicating in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Take a turn in a conversation':
    'By [date], [student] will use their AAC device to take a conversational turn in a structured exchange with a peer or adult in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Express an opinion or feeling':
    'By [date], [student] will use their AAC system to express an opinion or feeling (e.g., “I like that,” “I feel happy”) in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Ask a "Wh-" question to a peer':
    'By [date], [student] will use their AAC system to formulate and ask a “Wh-” question (who, what, where) to a peer in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use device to make a comment':
    'By [date], [student] will use their AAC system to make a relevant, spontaneous comment during a shared activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Navigate to a desired page/folder':
    'By [date], [student] will independently navigate between at least two different pages or folders on their AAC device to locate vocabulary in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use descriptive words (adjectives)':
    'By [date], [student] will use their AAC system to combine an adjective and a noun (e.g., “big ball,” “blue car”) to describe an object in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use fringe vocabulary for specific topics':
    'By [date], [student] will navigate to a folder and select specific (fringe) vocabulary to talk about a preferred topic (e.g., dinosaurs, space) in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use core words in phrases':
    'By [date], [student] will use at least 10 different core vocabulary words in phrases on their AAC device during a structured activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Combine 3+ symbols to form a sentence':
    'By [date], [student] will combine 3 or more symbols to formulate a grammatically correct sentence to comment, request, or ask a question in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Combine 2 symbols to create a message':
    'By [date], [student] will combine 2 symbols (e.g., “want more,” “go play”) to create a functional message on their AAC device in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use device for social greetings':
    'By [date], [student] will use their AAC system to say “hello” and “goodbye” at the beginning and end of a session or interaction in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use device to reject or protest':
    'By [date], [student] will use their AAC system (e.g., selecting “no,” “stop,” or “all done”) to reject or protest an undesired item or activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Make a choice between two options':
    'By [date], when presented with two options on their AAC system, [student] will make a clear choice to indicate a preference in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Activate single message for cause and effect':
    'By [date], [student] will activate a single, pre-programmed message on an AAC device or switch to demonstrate cause and effect (e.g., activating “music” to play a song) during a play activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Spontaneously use a self-generated phrase':
    'By [date], [student] will spontaneously use a novel (self-generated) phrase to communicate a need or want in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Behavior: Increase requests for a break':
    'By [date], [student] will appropriately request a break when needed at least [target] times per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Request for a desired item or activity':
    'By [date], [student] will spontaneously request a desired item or activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Make a comment during a shared activity':
    'By [date], [student] will make a spontaneous, relevant comment during a shared activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Ask "Wh-" questions to gain information':
    'By [date], [student] will ask a “wh-” question to gain information in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use device to make a request':
    'By [date], [student] will use their AAC system to spontaneously request a desired object or activity in [target] of opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use access method (e.g., switch, eye gaze) efficiently':
    'By [date], [student] will use their prescribed access method (e.g., switch scanning, eye gaze) to select a target in [target] of trials across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Reduce stuttering frequency in conversational speech':
    'By [date], [student] will speak with at least [target] fluent syllables during a 3-minute conversational speech sample across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Use easy onsets to begin speech':
    'By [date], [student] will use the “easy onset” strategy to begin sentences in [opportunities] opportunities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Use light articulatory contacts during reading':
    'By [date], [student] will use light articulatory contacts on plosive sounds while reading a short passage, speaking with at least [target] fluent syllables across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Reduce use of interjections (e.g., "um", "uh")':
    'By [date], [student] will use fewer than 3 interjections (e.g., “um,” “uh”) during a 2-minute speech sample, speaking with at least [target] fluent syllables across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Reduce secondary behaviors during moments of disfluency':
    'By [date], [student] will reduce secondary behaviors (e.g., eye blinking, facial tension) during moments of stuttering, speaking with at least [target] fluent syllables across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Respond to a targeted skill (5 discrete trials)':
    'By [date], [student] will respond correctly to a targeted skill with [target] accuracy over 5 discrete trials across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Behavior: ABC data to identify behavior function':
    'By [date], [student] will have no more than [target] incidents of the problem behavior per session across [sessions] consecutive sessions, with the antecedent and consequence of each incident recorded to identify its likely function, as measured by teacher or staff observation and data collection.',
  'Behavior: Increase on-task behavior (interval)':
    'By [date], [student] will be on-task in at least [target] of intervals during independent work, using momentary time sampling, across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease disruptive behavior (interval)':
    'By [date], [student] will engage in disruptive behavior (calling out, noises, leaving seat) in no more than [target] of intervals during instruction, using partial interval recording, across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Increase appropriate play with peers (interval)':
    'By [date], [student] will play appropriately with peers for the whole interval in at least [target] of intervals during recess or centers, using whole interval recording, across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  // Their short sentence states the target as a number; here it is a tag.
  'Use a variety of communicative functions':
    'By [date], [student] will spontaneously use at least [target] different communicative functions (e.g., requesting, commenting, protesting, greeting) per session across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Use communicative functions with peers':
    'By [date], [student] will spontaneously use at least [target] different communicative functions (e.g., greeting, requesting, directing others) with peers during a structured group activity across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'AAC: Use device for a variety of communicative functions':
    'By [date], [student] will use their AAC system to spontaneously communicate for at least [target] different functions (e.g., requesting, protesting, commenting, greeting) per session across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Use language (including scripted phrases) for a variety of communicative functions':
    'By [date], [student] will use language (including scripted phrases) for at least [target] different communicative functions (e.g., commenting, requesting, protesting) during play-based activities across [sessions] consecutive sessions, as measured by SLP or teacher observation and data collection.',
  'Behavior: Decrease elopement':
    'By [date], [student] will leave the assigned area without permission no more than [target] time(s) per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease physical aggression':
    'By [date], [student] will engage in [target] incidents of physical aggression (hitting, kicking, pushing) per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease verbal outbursts':
    'By [date], [student] will have no more than [target] verbal outbursts (yelling, profanity) per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease self-injurious behavior':
    'By [date], [student] will engage in [target] incidents of self-injurious behavior per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease task refusals':
    'By [date], [student] will refuse or avoid assigned tasks no more than [target] times per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Increase hand raising to participate':
    'By [date], [student] will raise a hand and wait to be called on at least [target] times per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease tantrum duration':
    'By [date], [student] will reduce the total time spent in tantrum behavior to [target] minutes or less per session across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Decrease time off-task':
    'By [date], [student] will spend no more than [target] minutes off-task during a 30-minute work period across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Increase time on-task':
    'By [date], [student] will remain on-task for a total of at least [target] minutes during independent work across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Increase time remaining in seat':
    'By [date], [student] will remain seated during instruction for a total of at least [target] minutes across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Use a replacement skill instead of problem behavior':
    'By [date], when a triggering situation occurs, [student] will use the taught replacement skill instead of problem behavior in [target] of incidents across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Begin tasks promptly after directions':
    'By [date], [student] will begin an assigned task within an average of [target] seconds of the direction being given across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Follow transition directions promptly':
    'By [date], [student] will begin moving to the next activity within an average of [target] seconds of a transition direction across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
  'Behavior: Respond to name promptly':
    'By [date], [student] will respond (look, answer, or come) within an average of [target] seconds of hearing their name across [sessions] consecutive sessions, as measured by teacher or staff observation and data collection.',
};

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
// Straight quotes as typographic ones, as in the goal bank.
const curlyQuotes = (s: string) => s.replace(/"([^"]*)"/g, '“$1”').replace(/(\w)'(\w)/g, '$1’$2');

/** The goal statement for a built-in template written as a short sentence. */
export function builtInGoalStatement(template: BuiltInTemplate): string {
  if (STATEMENTS[template.name]) return STATEMENTS[template.name];
  const sentence = template.smartGoalPrompt.trim().replace(/\.$/, '');
  // "Student will …", "When presented with two options …, the student will …", "Given a task, student will …"
  const m = /^(.*?)\b(?:the\s+)?student will\s+(.*)$/i.exec(sentence);
  if (!m) return '';
  const lead = m[1] ? `${lowerFirst(m[1].trim().replace(/,$/, ''))}, ` : '';
  // "… during a session across 3 consecutive sessions" reads better as "… per session across …".
  const action = m[2].replace(/ during a session$/, ' per session');
  const type = template.type;
  const captureType = template.dataCaptureType || template.type;
  const behavior = type.startsWith('BEHAVIOR_');
  const stated = criterion(captureType, template.sessionTargetValue);
  const text = `By [date], ${lead}[student] will ${action}${stated.startsWith(',') || !stated ? stated : ` ${stated}`} ${MASTERY}`;
  return curlyQuotes(`${text}, ${behavior ? MEASURED_BY_STAFF : MEASURED_BY}.`);
}
