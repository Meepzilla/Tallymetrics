// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

const { templates } = vi.hoisted(() => {
  const t = (name: string, type: string, extra = {}) => ({ id: name, name, type, smartGoalPrompt: 'Goal', category: 'Area', createdAt: '2026-01-01', ...extra });
  return { templates: [
    t('Artic goal', 'ARTICULATION'), t('AAC goal', 'AAC', { dataCaptureType: 'COMMUNICATION_TRIALS' }),
    t('Sequenced goal', 'SEQUENCED_TRIALS'), t('Discrete goal', 'DISCRETE_TRIALS'), t('Routine goal', 'TASK_ANALYSIS'),
    t('Mine goal', 'CUSTOM', { customType: { id: 'c1', name: 'Eye contact' } }),
  ] };
});
vi.mock('@/hooks/use-student-data', () => ({
  useStudentData: () => ({
    goalTemplates: templates, loading: false, error: null, deletingStudent: null,
    closeAddGoalTemplateModal: () => {}, closeEditGoalTemplateModal: () => {}, closeDeleteConfirmationModal: () => {},
  }),
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ currentUser: { uid: 'u' } }) }));
vi.mock('@/hooks/use-custom-goal-types', () => ({ useCustomGoalTypes: () => ({ customTypes: [{ id: 'c1', name: 'Eye contact' }] }) }));

import GoalTemplatesPage from '@/app/(app)/goal-templates/page';

let root: Root;
const box = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`);
const key = (el: Element, k: string) => act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
const choose = (label: string, option: string) => {
  key(box(label)!, 'Enter');
  const item = [...document.querySelectorAll('[role="option"]')].find(o => o.textContent === option)!;
  act(() => (item as HTMLElement).focus());
  key(item, 'Enter');
};
const shown = () => templates.map(t => t.name).filter(name => document.body.textContent!.includes(name));

beforeEach(() => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<GoalTemplatesPage />));
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });

describe('Goals page method filter', () => {
  it('narrows by method, then by use, and changing the method clears the use', () => {
    expect(shown()).toHaveLength(6);
    expect(box('Used for')).toBeNull();
    choose('Filter by method', 'Accuracy');
    expect(shown()).toEqual(['Artic goal', 'AAC goal']);
    choose('Used for', 'Articulation');
    expect(shown()).toEqual(['Artic goal']);
    choose('Filter by method', 'Communication trials');
    expect(shown()).toEqual(['AAC goal']);
    expect(box('Used for')).toBeNull();
    choose('Filter by method', 'Trial grid');
    expect(box('Used for')!.textContent).toBe('All uses');
    expect(shown()).toEqual(['Sequenced goal', 'Discrete goal']);
  });

  it('clears the use, then the method, from their tags', () => {
    choose('Filter by method', 'Accuracy');
    choose('Used for', 'Articulation');
    act(() => box('Clear used for filter')!.click());
    expect(shown()).toEqual(['Artic goal', 'AAC goal']);
    choose('Used for', 'Articulation');
    act(() => box('Clear method filter')!.click());
    expect(shown()).toHaveLength(6);
    expect(box('Clear used for filter')).toBeNull();
  });

  it('finds the goals made with a custom type', () => {
    choose('Filter by method', 'Eye contact (custom)');
    expect(shown()).toEqual(['Mine goal']);
    expect(box('Used for')).toBeNull();
  });
});
