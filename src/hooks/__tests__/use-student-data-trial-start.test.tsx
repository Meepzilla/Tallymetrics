// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Student } from '@/lib/types';

// With licensing on, a device with no stored trial start starts its trial from its earliest student. When the students
// could not be loaded (hydration threw, or the list couldn't be read), the provider used to report an empty list, so
// the trial start was stored as today: a fresh 60-day free trial on a device that may have years of data. Now nothing is
// reported then, so the trial counts from today without being stored, and is fixed once the students do load.

const flags = vi.hoisted(() => ({ hydrateThrows: false, studentsUnreadable: false }));
vi.mock('@/lib/licensing/config', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/config')>()),
  licensingEnabled: () => true,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const KEYS = { students: 'students_u1', templates: 'templates_u1', sessions: 'sessions_u1' };
const student: Student = { id: 's1', name: 'Jonathan Smith', goals: [], createdAt: '2026-01-15T12:00:00Z', updatedAt: '2026-01-01', userId: 'u1', isArchived: false } as Student;

vi.mock('@/hooks/use-data-storage', async () => {
  const { useCallback } = await import('react');
  return {
    useDataStorage: () => ({
      keys: KEYS,
      save: useCallback(async () => true, []),
      read: useCallback(<T,>(key: string | null): T[] => {
        if (key === KEYS.students) return (flags.studentsUnreadable ? [] : [student]) as T[];
        return [];
      }, []),
      resetUnreadable: useCallback(() => {}, []),
      isUnreadable: useCallback((key: string | null) => flags.studentsUnreadable && key === KEYS.students, []),
      unmark: useCallback(() => {}, []),
      mark: useCallback(() => {}, []),
      hydrate: useCallback(async () => {
        if (flags.hydrateThrows) throw new Error('Connection to Indexed Database server lost');
        return [];
      }, []),
    }),
  };
});
vi.mock('@/lib/secure-store', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/secure-store')>()),
  isListReadFailed: () => false,
}));
vi.mock('@/lib/storage-size', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/storage-size')>()),
  requestPersistentStorage: () => {},
}));
vi.mock('@/lib/data-migrations', () => ({
  prepareLoadedData: (students: Student[], templates: unknown[]) => ({
    students, templates, templatesChanged: false, studentsChanged: false, linkedStudents: null,
  }),
}));
const auth = { currentUser: { uid: 'u1' }, loading: false };
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => auth }));
const toaster = { toast: vi.fn() };
vi.mock('@/hooks/use-toast', () => ({ useToast: () => toaster }));
const errorLog = { addErrorLog: () => {} };
vi.mock('@/hooks/use-error-log', () => ({ useErrorLog: () => errorLog }));

import { StudentDataProvider, useStudentData } from '@/hooks/use-student-data';
import { TRIAL_START_KEY } from '@/lib/licensing/client';
import { earliestRecordAt, resetTrialDataForTests } from '@/lib/licensing/trial-data';
import { resetEntitlementForTests } from '@/lib/licensing/entitlement-store';

let api: ReturnType<typeof useStudentData>;
function Probe() {
  api = useStudentData();
  return null;
}

async function mount() {
  const root = createRoot(document.createElement('div'));
  await act(async () => { root.render(<StudentDataProvider><Probe /></StudentDataProvider>); });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
  expect(api.loading).toBe(false);
  return root;
}

beforeEach(() => {
  flags.hydrateThrows = false;
  flags.studentsUnreadable = false;
  localStorage.clear();
  resetEntitlementForTests();
  resetTrialDataForTests();
});
afterEach(() => resetEntitlementForTests());

describe('trial start when the students could not be loaded', () => {
  it('starts the trial from the earliest student when the students load', async () => {
    const root = await mount();
    expect(earliestRecordAt()).toBe(Date.parse('2026-01-15T12:00:00Z'));
    expect(localStorage.getItem(TRIAL_START_KEY)).toBe('2026-01-15');
    await act(async () => root.unmount());
  });

  it('stores no trial start when loading the data threw', async () => {
    flags.hydrateThrows = true;
    const root = await mount();
    expect(earliestRecordAt()).toBeUndefined();
    expect(localStorage.getItem(TRIAL_START_KEY)).toBeNull();
    await act(async () => root.unmount());
  });

  it('stores no trial start when the students list could not be read', async () => {
    flags.studentsUnreadable = true;
    const root = await mount();
    expect(earliestRecordAt()).toBeUndefined();
    expect(localStorage.getItem(TRIAL_START_KEY)).toBeNull();
    await act(async () => root.unmount());
  });
});
