// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// The Goals Library cuts a long goal short. In every view its title opens the whole goal, as in Data Entry.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FULL = 'By [date], the student will produce /r/ in the initial position of words with 80% accuracy across 3 consecutive sessions.';
vi.mock('@/hooks/use-student-data', () => ({
  useStudentData: () => ({
    goalTemplates: [
      { id: 't1', name: 'Produce /r/…', type: 'ACCURACY', generatedSmartGoal: FULL, isDefault: false, createdAt: '2026-01-01' },
      { id: 't2', name: 'No wording', type: 'ACCURACY', isDefault: false, createdAt: '2026-01-01' },
    ],
    loading: false, error: null, isAddGoalTemplateModalOpen: false, editingGoalTemplate: null, deletingStudent: null,
    openAddGoalTemplateModal: () => {}, closeAddGoalTemplateModal: () => {}, openEditGoalTemplateModal: () => {},
    closeEditGoalTemplateModal: () => {}, openDeleteConfirmationModal: () => {}, closeDeleteConfirmationModal: () => {},
    updateGoalTemplate: async () => true, deleteGoalTemplate: async () => {},
  }),
}));
// The method filter lists the signed-in user's custom goal types.
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ currentUser: { uid: 'u' } }) }));

import GoalTemplatesPage from '@/app/(app)/goal-templates/page';

let root: Root;
let container: HTMLDivElement;
const button = (text: string) => [...container.querySelectorAll('button')].find(b => b.textContent === text);

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  act(() => root.render(<GoalTemplatesPage />));
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

describe('Goals Library titles', () => {
  for (const view of ['Cards', 'Compact', 'List']) {
    it(`open the full goal in ${view} view`, async () => {
      act(() => button(view)!.click());
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      await act(async () => button('Produce /r/…')!.click());
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain(FULL);
      // Nothing more to read: plain text, not a button that opens an empty window.
      expect(button('No wording')).toBeUndefined();
    });
  }
});
