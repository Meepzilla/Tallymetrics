// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// A baseline note is written in Edit Goal, saved on that student's goal and shown on the profile's goal card.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const updateStudentGoal = vi.fn(async (_s: string, _g: string, _u: Record<string, unknown>) => true);
vi.mock('@/hooks/use-student-data', () => ({
  useStudentData: () => ({ sessions: [], students: [{ id: 'ava', name: 'Ava', goals: [] }], updateStudentGoal, loading: false }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/goal-templates/GoalTypeSelect', () => ({ default: () => null }));

import EditAssignedGoalModal from '@/components/modals/edit-assigned-goal-modal';
import ProfileGoalCard from '@/components/student-profile/ProfileGoalCard';
import { profileGoalSummary } from '@/lib/profile-goal-summary';
import { MAX_BASELINE_NOTE } from '@/lib/schemas';
import type { Goal, Student } from '@/lib/types';

const goal = { id: 'g1', name: 'Requests', type: 'ARTICULATION', smartGoal: 'Request a break.', sessionTargetValue: 80 } as Goal;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; updateStudentGoal.mockClear(); });

async function render(node: React.ReactNode) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root!.render(node); });
}
const edit = (g: Goal) => render(<EditAssignedGoalModal isOpen onClose={() => {}} studentId="ava" goalToEdit={g} />);
const note = () => document.querySelector('textarea[name="baselineNote"]') as HTMLTextAreaElement;
const type = (value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(note(), value);
  note().dispatchEvent(new Event('input', { bubbles: true }));
});
const save = () => act(async () => {
  [...document.querySelectorAll('button')].find(b => /Save Changes/.test(b.textContent ?? ''))!.click();
});

describe('baseline note', () => {
  it('is saved from Edit Goal, trimmed', async () => {
    await edit(goal);
    await type('  4 of 10 in a probe ');
    await save();
    expect(updateStudentGoal.mock.calls[0][2].baselineNote).toBe('4 of 10 in a probe');
  });

  it('shows the saved note and clears it when emptied', async () => {
    await edit({ ...goal, baselineNote: 'Old note' });
    expect(note().value).toBe('Old note');
    await type('');
    await save();
    const updates = updateStudentGoal.mock.calls[0][2];
    // Present and undefined, so spreading the updates over the goal removes the old note.
    expect('baselineNote' in updates).toBe(true);
    expect(updates.baselineNote).toBeUndefined();
  });

  it('refuses a note that is too long, saying so', async () => {
    await edit(goal);
    await type('x'.repeat(MAX_BASELINE_NOTE + 1));
    await save();
    expect(updateStudentGoal).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Keep the baseline note to');
  });

  it('is shown on the profile goal card only when there is one', async () => {
    const card = (g: Goal) => (
      <ul><ProfileGoalCard goal={g} student={{ id: 'ava', name: 'Ava', goals: [g] } as unknown as Student} summary={profileGoalSummary(g, [])}
        onEdit={() => {}} onDuplicate={() => {}} onToggleArchive={() => {}} onRemove={() => {}} /></ul>
    );
    await render(card(goal));
    expect(document.body.textContent).not.toContain('Baseline note');
    await act(async () => { root!.render(card({ ...goal, baselineNote: '4 of 10 in a probe' })); });
    expect(document.body.textContent).toContain('Baseline note: 4 of 10 in a probe');
  });
});
