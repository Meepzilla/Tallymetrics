// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { SessionData, Student, StudentSessionState } from '@/lib/types';

// Student names in Sessions, Session Details and the Data Entry cards open that student's profile.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const student = { id: 'ava', name: 'Ava Lee', goals: [] } as unknown as Student;
const session = (id: string, studentId: string, studentName: string) => ({
  sessionId: id, studentId, studentName, date: '2026-12-01T15:00:00.000Z', time: '09:00', endTime: '09:30',
  activity: 'Snack', notes: '', originalGoalHeaders: [], goals: [],
}) as unknown as SessionData;
const data = {
  students: [student], sessions: [session('s1', 'ava', 'Ava Lee'), session('s2', 'gone', 'Ben Ortiz')],
  loading: false, sessionsLoading: false,
};
vi.mock('@/hooks/use-student-data', () => ({ useStudentData: () => data }));

import ManageSessionsPage from '@/app/(app)/manage-sessions/page';
import ViewSessionDetailsModal from '@/components/modals/view-session-details-modal';
import StudentDataCard from '@/components/forms/StudentDataCard';
import { openedStudentId, openStudentProfile } from '@/lib/student-nav';

let root: Root | null = null;
async function render(node: React.ReactNode) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root!.render(node); });
}
beforeEach(() => openStudentProfile('someone-else'));
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; });

const links = () => [...document.querySelectorAll<HTMLAnchorElement>('a[href="/student-profile/view"]')];
function expectOpensAva() {
  expect(links()).toHaveLength(1);
  const [link] = links();
  expect(link.textContent).toBe('Ava Lee');
  expect(link.getAttribute('aria-label')).toBe("Open Ava Lee's profile");
  link.focus();
  expect(document.activeElement).toBe(link);
  // Only the handover is checked here: jsdom can't follow the link itself.
  document.addEventListener('click', e => e.preventDefault(), { capture: true, once: true });
  act(() => link.click());
  expect(openedStudentId()).toBe('ava');
}

const card = (locked: boolean) => {
  const noop = () => {};
  return (
    <StudentDataCard
      student={student} slotIndex={0} isStudentFocused={false} availableStudentsForDropdown={[]} isStudentAccessLocked={locked}
      state={{ studentId: 'ava', studentName: 'Ava Lee', activity: '', notes: '', goalData: {}, originalGoalHeaders: [] } as unknown as StudentSessionState}
      dataEntrySelectedStudentIds={['ava']} dataEntryShowArchivedByStudentId={{}} dataEntryVisibleGoalCountByStudentId={{}}
      dataEntryFocusedGoalIndexByStudentId={{}} setDataEntryFocusedGoalIndexByStudentId={noop} setDataEntryFocusedStudentSlotIndex={noop}
      openEditStudentModal={noop} handleStudentSelect={noop} removeStudentSlot={noop} handleInputChange={noop} sessionDuration={null}
      handleServiceMinutesChange={noop} handleAccessBarriersChange={noop} setDataEntryShowArchivedByStudentId={noop}
      setDataEntryVisibleGoalCountByStudentId={noop} handleGoalDataChange={noop} handleMoveGoal={noop} recordMissedSession={async () => true}
    />
  );
};

describe('student names in sessions', () => {
  it('open the profile from the Sessions list, except for a student no longer in the app', async () => {
    await render(<ManageSessionsPage />);
    expect(document.body.textContent).toContain('Ben Ortiz');
    expectOpensAva();
  });

  it('open the profile from Session Details', async () => {
    await render(<ViewSessionDetailsModal session={data.sessions[0]} isOpen onClose={() => {}} />);
    expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe('Session Details: Ava Lee');
    expectOpensAva();
  });

  it('open the profile from a Data Entry card, which keeps its student picker', async () => {
    await render(card(false));
    expect(document.querySelector('[role="combobox"][aria-label="Student in slot 1"]')).not.toBeNull();
    expectOpensAva();
  });

  it('are plain text on a Data Entry card while access is locked', async () => {
    await render(card(true));
    expect(document.body.textContent).toContain('Ava Lee');
    expect(links()).toHaveLength(0);
  });
});
