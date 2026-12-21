// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

// Save All while the app is read-only (trial over, no license). The one reason is shown ("Read-only ..."), not the
// generic "Failed to save N session(s)" that every refused save used to add on top; nothing is attempted and the
// entries stay in the draft.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const goal = { id: 'g1', name: 'Goal', type: 'ARTICULATION', smartGoal: 'Student will do it.' };
const students = [
  { id: 'ava', name: 'Ava', goals: [goal] },
  { id: 'ben', name: 'Ben', goals: [{ ...goal, id: 'g2' }] },
];

// Each save waits until the test says how it went (true: stored, false: storage full).
let pendingSaves: ((saved: boolean) => void)[] = [];
const heldSave = (session: { studentId: string }) =>
  new Promise(resolve => { pendingSaves.push(saved => resolve(saved ? { ...session, sessionId: `s-${session.studentId}` } : null)); });
const addSession = vi.fn(heldSave);

vi.mock('@/hooks/use-student-data', () => ({
  useStudentData: () => ({
    students, studentFromContext: null, openEditStudentModal: () => {}, openAddStudentModal: () => {}, addSession, addErrorLog: () => {},
  }),
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ currentUser: { uid: 'u1' } }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {} }), useSearchParams: () => new URLSearchParams() }));
// The save bar is where Save / Save All is tapped: the test calls them directly.
let saveBar: { onSave: () => Promise<void>; onSaveAll: () => Promise<void> } | null = null;
vi.mock('@/components/data-entry/DataEntrySaveBar', () => ({
  default: (props: { onSave: () => Promise<void>; onSaveAll: () => Promise<void> }) => {
    saveBar = props;
    return null;
  },
}));
vi.mock('@/components/data-entry/DataEntryHeaderCard', () => ({ default: () => null }));
type CardsListProps = {
  dataEntryStudentSessionStates: Record<string, { activity: string; notes: string; goalData: Record<string, Record<string, unknown>> }>;
  handleInputChange: (studentId: string, field: 'activity' | 'notes', value: string) => void;
  handleGoalDataChange: (studentId: string, goalId: string, field: string, updater: Record<string, unknown>) => void;
};
let cardsList: CardsListProps | null = null;
vi.mock('@/components/data-entry/StudentCardsList', () => ({
  default: (props: CardsListProps) => { cardsList = props; return null; },
}));
vi.mock('@/components/data-entry/GoalFocusManager', () => ({ default: () => null }));
vi.mock('@/components/data-entry/AccessLockDialog', () => ({ default: () => null }));
vi.mock('@/components/modals/selection-modal', () => ({ default: () => null }));
vi.mock('@/components/student-groups/LoadGroupMenu', () => ({ default: () => null }));
vi.mock('@/hooks/use-data-entry-layout', () => ({
  useDataEntryLayout: () => ({
    rootRef: { current: null }, headerRef: { current: null }, cardsRegionRef: { current: null }, saveBarRef: { current: null },
    viewportProbeRef: { current: null }, cardScroll: { left: false, right: false }, scrollCards: () => {},
  }),
}));
vi.mock('@/components/ui/scroll-area', () => ({ ScrollArea: ({ children }: { children: React.ReactNode }) => <div>{children}</div>, ScrollBar: () => null }));


const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/licensing/entitlement-store', () => ({
  canEditNow: () => false,
  READ_ONLY_MESSAGE: 'READ ONLY TEXT',
}));

import DataEntryContent from '@/components/data-entry/DataEntryContent';

const DRAFT_KEY = 'tallymetrics_data_entry_draft_v1_u1';

beforeEach(() => {
  localStorage.clear();
  toast.mockClear();
  addSession.mockClear();
  pendingSaves = [];
  saveBar = null;
  localStorage.setItem(DRAFT_KEY, JSON.stringify({
    savedAt: new Date().toISOString(), sessionDate: new Date().toISOString(), sessionTime: '09:00', sessionEndTime: '09:30',
    selectedStudentIds: ['ava', 'ben'], focusedStudentSlotIndex: 0, focusedGoalIndexByStudentId: {},
    isStudentAccessLocked: false, isHeaderCardCollapsed: false,
    students: {
      ava: { activity: 'Cards', notes: '', goalData: { g1: { correct: 3, incorrect: 1, approximate: 0, recorded: true } } },
      ben: { activity: 'Game', notes: '', goalData: { g2: { correct: 2, incorrect: 0, approximate: 0, recorded: true } } },
    },
  }));
});

describe('Save All while read-only', () => {
  it('says the app is read-only once, saves nothing and keeps the entries', async () => {
    const root = createRoot(document.createElement('div'));
    act(() => root.render(<DataEntryContent />));
    toast.mockClear(); // the "Unsaved data restored" notice at opening
    await act(async () => { await saveBar!.onSaveAll(); });
    expect(addSession).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Read-only', description: 'READ ONLY TEXT' }));
    expect(Object.keys(JSON.parse(localStorage.getItem(DRAFT_KEY)!).students)).toEqual(['ava', 'ben']);
    act(() => root.unmount());
  });
});
