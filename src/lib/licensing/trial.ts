// The 60-day free trial: full access, no card and no sign-up. It starts on this device the first time the app
// checks its license with licensing on, and is kept as that day (YYYY-MM-DD) in local storage.
//
// Without a server a trial can't be tied to a person. If the stored day is missing but the device already has students,
// the trial counts from the day the earliest of them was created (client.ts, trial-data.ts), so removing
// that one value doesn't start a new trial. A stored day later than that is moved back to it, so clearing the app's
// storage (or reinstalling) and restoring a backup continues the old trial. Delete All Data keeps the stored
// day (DeleteDataCard.tsx). Clearing the browser's storage and starting over with no data does start a new one: that is
// the practical limit. Moving every record's creation date, on the device or in
// a backup file, isn't detected. A start day in the future (a clock set back, or an edited value) counts as an ended trial, so it
// can't be used to stretch the trial out.

export const TRIAL_DAYS = 60;

export interface TrialStatus {
  state: 'active' | 'ended';
  /** The day the trial started (YYYY-MM-DD). */
  startedOn: string;
  /** The first day after the trial (YYYY-MM-DD): read-only from this day without a license. */
  endsOn: string;
  /** Days of trial left, counting today (0 once ended). */
  daysLeft: number;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** A YYYY-MM-DD day as a day number (days since 1970), or null if it isn't one. */
function dayNumber(day: string): number | null {
  if (!DAY_KEY.test(day)) return null;
  const [y, m, d] = day.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return Math.round(ms / 86400000);
}

function dayKey(dayNum: number): string {
  return new Date(dayNum * 86400000).toISOString().slice(0, 10);
}

export const isTrialDay = (value: string | null): value is string => value !== null && dayNumber(value) !== null;

/** The trial's status on `today` (YYYY-MM-DD, the device's local day), given the day it started. */
export function trialStatus(startedOn: string, today: string): TrialStatus {
  const start = dayNumber(startedOn);
  const now = dayNumber(today);
  if (start === null || now === null) throw new Error('trialStatus needs YYYY-MM-DD days');
  const endsOn = dayKey(start + TRIAL_DAYS);
  const elapsed = now - start;
  // A start in the future can only come from a changed clock or an edited value.
  if (elapsed < 0 || elapsed >= TRIAL_DAYS) return { state: 'ended', startedOn, endsOn, daysLeft: 0 };
  return { state: 'active', startedOn, endsOn, daysLeft: TRIAL_DAYS - elapsed };
}
