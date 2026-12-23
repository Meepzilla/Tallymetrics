// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { AppBackup } from '@/lib/backup';
import type { Goal, SessionData, Student } from '@/lib/types';

// Read-only enforcement in the data provider (use-student-data.tsx), with licensing switched on for these tests only
// (the shipped switch in lib/licensing/config.ts stays off; license-entitlement.test.ts checks that). When the trial
// has ended and there is no license, adding and changing are refused with a notice and nothing is written, while
// deleting is still allowed. With licensing off, the same actions save exactly as before.

const flags = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/lib/licensing/config', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/licensing/config')>()),
  licensingEnabled: () => flags.enabled,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const stored = new Map<string, unknown>();
const copy = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const KEYS = { students: 'students_u1', templates: 'templates_u1', sessions: 'sessions_u1' };
// Lists that couldn't be read: the real save refuses to write over them.
const unreadable = new Set<string>();
const writes: string[] = [];

vi.mock('@/hooks/use-data-storage', async () => {
  const { useCallback } = await import('react');
  return {
    useDataStorage: () => ({
      keys: KEYS,
      save: useCallback(async (key: string | null, data: unknown) => {
        if (!key || unreadable.has(key)) return false;
        writes.push(key);
        stored.set(key, copy(data));
        return true;
      }, []),
      read: useCallback(<T,>(key: string | null): T[] => (key ? (copy(stored.get(key)) as T[]) ?? [] : []), []),
      resetUnreadable: useCallback(() => {}, []),
      isUnreadable: useCallback(() => false, []),
      unmark: useCallback(() => {}, []),
      mark: useCallback(() => {}, []),
      hydrate: useCallback(async () => [], []),
    }),
  };
});
vi.mock('@/lib/secure-store', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/secure-store')>()),
  snapshotItemAsync: async (key: string) => copy(stored.get(key)),
  restoreItemAsync: async (key: string, snapshot: unknown) => { stored.set(key, copy(snapshot)); },
  readDurableList: async (key: string) => copy(stored.get(key)),
  verifyStoredList: async (key: string, expected: unknown) => JSON.stringify(stored.get(key)) === JSON.stringify(expected),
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
const toast = vi.fn();
const toaster = { toast };
vi.mock('@/hooks/use-toast', () => ({ useToast: () => toaster }));
const errorLog = { addErrorLog: () => {} };
vi.mock('@/hooks/use-error-log', () => ({ useErrorLog: () => errorLog }));


import { StudentDataProvider, useStudentData } from '@/hooks/use-student-data';
import { TRIAL_START_KEY } from '@/lib/licensing/client';
import { localDayKey } from '@/lib/helpers';
import { resetTrialDataForTests } from '@/lib/licensing/trial-data';
import { READ_ONLY_MESSAGE, canEditNow, refreshEntitlement, resetEntitlementForTests } from '@/lib/licensing/entitlement-store';

const goal: Goal = { id: 'g1', name: 'Follow directions', type: 'DISCRETE_TRIALS', smartGoal: 'Student will follow 2-step directions.' } as Goal;
const student: Student = { id: 's1', name: 'Jonathan Smith', goals: [goal], createdAt: '2026-01-01', updatedAt: '2026-01-01', userId: 'u1', isArchived: false } as Student;
const session: SessionData = ({ sessionId: 'a', studentId: 's1', studentName: 'Jonathan Smith', date: '2026-03-01', goals: [], userId: 'u1' }) as unknown as SessionData;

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

/** Licensing on, no license, and a trial that ended long ago: read-only. */
async function lapse() {
  flags.enabled = true;
  localStorage.setItem(TRIAL_START_KEY, '2020-01-01');
  const entitlement = await refreshEntitlement();
  expect(entitlement.level).toBe('limited');
}

beforeEach(() => {
  flags.enabled = false;
  localStorage.clear();
  resetEntitlementForTests();
  resetTrialDataForTests();
  stored.clear();
  toast.mockClear();
  writes.length = 0;
  stored.set(KEYS.students, copy([student]));
  stored.set(KEYS.templates, []);
  stored.set(KEYS.sessions, copy([session]));
});
afterEach(() => {
  flags.enabled = false;
  resetEntitlementForTests();
});

const readOnlyNotice = () => toast.mock.calls.some(([t]) => t?.description === READ_ONLY_MESSAGE);

describe('licensing off (as shipped)', () => {
  it('allows edits whatever is stored, and reads and writes no trial', async () => {
    localStorage.setItem(TRIAL_START_KEY, '2020-01-01');
    expect(await refreshEntitlement()).toMatchObject({ level: 'unrestricted', canEdit: true });
    expect(canEditNow()).toBe(true);
    const root = await mount();
    let ok = false;
    await act(async () => { ok = await api.updateStudent('s1', { name: 'J.S.' }); });
    expect(ok).toBe(true);
    expect(readOnlyNotice()).toBe(false);
    act(() => root.unmount());
  });
});

describe('licensing on, trial ended, no license', () => {
  it('refuses adding and changing, with a notice, and writes nothing', async () => {
    await lapse();
    const root = await mount();
    let added: unknown = 'unset';
    let updated: unknown = 'unset';
    let newSession: unknown = 'unset';
    let imported: unknown = 'unset';
    await act(async () => {
      added = await api.addStudent({ name: 'New Kid' } as never);
      updated = await api.updateStudent('s1', { name: 'J.S.' });
      newSession = await api.addSession({ studentId: 's1', studentName: 'Jonathan Smith', date: '2026-04-01', goals: [], userId: 'u1' } as never);
      imported = await api.importSessions([]);
    });
    expect(added).toBeNull();
    expect(updated).toBe(false);
    expect(newSession).toBeNull();
    expect(imported).toEqual({ newCount: 0, duplicateCount: 0, unmatchedCount: 0, addedGoalCount: 0 });
    expect(writes).toEqual([]);
    expect(readOnlyNotice()).toBe(true);
    expect((stored.get(KEYS.students) as Student[])[0].name).toBe('Jonathan Smith');
    act(() => root.unmount());
  });

  it('still allows deleting', async () => {
    await lapse();
    const root = await mount();
    await act(async () => { await api.deleteSession('a'); });
    expect(stored.get(KEYS.sessions)).toEqual([]);
    expect(readOnlyNotice()).toBe(false);
    act(() => root.unmount());
  });

  it('doesn\'t start a new trial when only the stored start is removed from a device with data', async () => {
    flags.enabled = true;
    // Before the data loads, the trial counts from today but nothing is stored.
    expect((await refreshEntitlement()).level).toBe('trial');
    expect(localStorage.getItem(TRIAL_START_KEY)).toBeNull();
    const root = await mount();
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    // The earliest student was created on 2026-01-01 (UTC), so the trial counts from that local day, and has ended.
    expect(localStorage.getItem(TRIAL_START_KEY)).toBe(localDayKey(new Date(student.createdAt)));
    expect(canEditNow()).toBe(false);
    let ok = true;
    await act(async () => { ok = await api.updateStudent('s1', { name: 'J.S.' }); });
    expect(ok).toBe(false);
    act(() => root.unmount());
  });

  it.each(['replace', 'merge'] as const)('continues the old trial when a backup is restored after a reinstall (%s)', async mode => {
    flags.enabled = true;
    stored.set(KEYS.students, []);
    stored.set(KEYS.sessions, []);
    const root = await mount();
    // The empty device starts a new trial.
    expect(localStorage.getItem(TRIAL_START_KEY)).toBe(localDayKey(new Date()));
    expect(canEditNow()).toBe(true);
    const backup = { data: { students: [student], goalTemplates: [], sessions: [session] } } as unknown as AppBackup;
    await act(async () => { await api.restoreBackup(backup, mode); });
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    // The data is restored, and the trial counts from the restored student without reloading the app.
    expect(api.students).toHaveLength(1);
    expect(localStorage.getItem(TRIAL_START_KEY)).toBe(localDayKey(new Date(student.createdAt)));
    expect(canEditNow()).toBe(false);
    act(() => root.unmount());
  });

  it('allows edits again once the trial is active', async () => {
    flags.enabled = true;
    // Started today, with a student added today. (An older student would move the start back to its own day.)
    stored.set(KEYS.students, copy([{ ...student, createdAt: new Date().toISOString() }]));
    localStorage.setItem(TRIAL_START_KEY, localDayKey(new Date()));
    expect((await refreshEntitlement()).level).toBe('trial');
    const root = await mount();
    let ok = false;
    await act(async () => { ok = await api.updateStudent('s1', { name: 'J.S.' }); });
    expect(ok).toBe(true);
    act(() => root.unmount());
  });
});
