import type { ServiceType, SessionData } from './types';
import { SERVICE_TYPES } from './types';
import { sessionMinutes } from './helpers';

/**
 * How one session's minutes divide across service types. An explicit split on the session wins (after
 * sanitizing: known types only, finite numbers over 0, rounded). Without one, the whole timed session
 * counts as Related Service. Missed and untimed sessions contribute nothing.
 */
export function sessionServiceMinutes(session: Pick<SessionData, 'time' | 'endTime' | 'missed' | 'serviceMinutes'>): Partial<Record<ServiceType, number>> {
  if (session.missed) return {};
  if (session.serviceMinutes) {
    const clean: Partial<Record<ServiceType, number>> = {};
    let total = 0;
    for (const type of SERVICE_TYPES) {
      const value = session.serviceMinutes[type];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        clean[type] = Math.round(value);
        total += clean[type];
      }
    }
    if (total > 0) return clean;
  }
  const duration = sessionMinutes(session);
  return duration !== null ? { related: duration } : {};
}

/**
 * A held session's service minutes in total: its split by service type when it has one, otherwise its start to end
 * time. The totals use this, the same minutes as the per-type rows, so the two always add up.
 */
export function sessionServiceTotal(session: Pick<SessionData, 'time' | 'endTime' | 'missed' | 'serviceMinutes'>): number {
  return Object.values(sessionServiceMinutes(session)).reduce((sum, value) => sum + (value ?? 0), 0);
}
