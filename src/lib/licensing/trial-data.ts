// When the earliest student on this device was created, for the free trial (client.ts currentTrial): a device that
// already has data starts a missing trial from that day, not today, and a stored start later than it moves back to it. Sessions aren't used: they carry only the day the
// session was held, which can be long before it was recorded (imported or backdated history).
//
// The data provider (use-student-data.tsx) reports what it loaded; nothing here reads storage. While licensing is off
// (config.ts) nothing is kept.

import { licensingEnabled } from './config';

type Dated = { createdAt?: string | Date | null };

/** undefined until the data has loaded; then the earliest creation time (ms), or null for a device with no data. */
let earliest: number | null | undefined;

function createdMs(record: Dated): number | null {
  const value = record.createdAt;
  if (value === undefined || value === null || value === '') return null;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** The earliest creation time among these records (ms), or null when none has one. */
export function earliestCreatedAt(records: readonly Dated[]): number | null {
  let min: number | null = null;
  for (const record of records) {
    const ms = createdMs(record);
    if (ms !== null && (min === null || ms < min)) min = ms;
  }
  return min;
}

/** Called by the data provider once the students have loaded, and after a backup is restored. Does nothing while licensing is off. */
export function noteLoadedStudents(students: readonly Dated[], enabled: boolean = licensingEnabled()): void {
  if (!enabled) return;
  earliest = earliestCreatedAt(students);
}

/** undefined until the data has loaded; then the earliest creation time (ms), or null for a device with no data. */
export function earliestRecordAt(): number | null | undefined {
  return earliest;
}

/** For tests only: back to "not loaded yet". */
export function resetTrialDataForTests(): void {
  earliest = undefined;
}
