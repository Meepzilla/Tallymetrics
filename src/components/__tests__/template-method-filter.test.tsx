// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { GoalTemplate, Student } from '@/lib/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ currentUser: { uid: 'u' } }) }));
vi.mock('@/hooks/use-custom-goal-types', () => ({
  useCustomGoalTypes: () => ({ customTypes: [{ id: 'c1', name: 'Eye contact' }, { id: 'c2', name: 'Old', isArchived: true }] }),
}));

import TemplatePickerFilters from '@/components/goal-templates/TemplatePickerFilters';
import { useTemplatePicker } from '@/hooks/use-template-picker';
import { CAPTURE_METHODS, CAPTURE_METHOD_GROUPS } from '@/lib/capture-methods';
import { DEFAULT_GOAL_TEMPLATES } from '@/lib/goal-constants/seed-bank';
import { recordRecentTemplates } from '@/lib/goal-templates';

const t = (id: string, type: string, extra: Record<string, unknown> = {}) =>
  ({ id, name: id, type, smartGoalPrompt: `Goal ${id}`, category: 'Area A', ...extra }) as unknown as GoalTemplate;

const TEMPLATES = [
  t('artic', 'ARTICULATION'), t('aac', 'AAC', { category: 'Area B' }), t('comp', 'LANGUAGE_COMPREHENSION'), t('expr', 'LANGUAGE_EXPRESSION'), t('phono', 'PHONOLOGICAL_PROCESSES'),
  t('artic-as-trials', 'ARTICULATION', { dataCaptureType: 'DISCRETE_TRIALS' }),
  t('behavior-as-artic', 'BEHAVIOR_FREQUENCY', { dataCaptureType: 'ARTICULATION' }),
  t('aac-as-comm-trials', 'AAC', { dataCaptureType: 'COMMUNICATION_TRIALS' }), t('comm-trials', 'COMMUNICATION_TRIALS'),
  t('comm-duration', 'COMMUNICATION_DURATION'), t('behavior-duration', 'BEHAVIOR_DURATION'),
  t('discrete', 'DISCRETE_TRIALS'), t('opps', 'COMMUNICATION_OPPORTUNITIES'), t('sequenced', 'SEQUENCED_TRIALS'),
  t('steps', 'TASK_ANALYSIS'),
  t('custom-1', 'CUSTOM', { customType: { id: 'c1' } }), t('custom-2', 'CUSTOM', { customType: { id: 'c2' } }),
  t('archived', 'ARTICULATION', { isArchived: true }),
];

let picker: ReturnType<typeof useTemplatePicker>;
let root: Root;
function Harness({ templates, student }: { templates: GoalTemplate[]; student?: Pick<Student, 'goals'> }) {
  picker = useTemplatePicker(templates, student, 'u');
  return <TemplatePickerFilters picker={picker} />;
}
const render = (templates = TEMPLATES, student?: Pick<Student, 'goals'>) => act(() => root.render(<Harness templates={templates} student={student} />));
const pick = (method: string, use?: string) => {
  act(() => picker.setMethodFilter(method));
  if (use) act(() => picker.setUseFilter(use));
};
const shown = () => picker.templates.map(x => x.id).sort();
const box = (label: string) => document.querySelector(`[aria-label="${label}"]`);

beforeEach(() => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; localStorage.clear(); });

/** The type filter this replaced, kept here to compare with. */
const oldTypeFilter = (x: GoalTemplate, filter: string) => x.type === filter || x.dataCaptureType === filter
  || (filter.startsWith('CUSTOM:') && x.type === 'CUSTOM' && x.customType?.id === filter.slice(7));

describe('goal template method filter', () => {
  it('with no filter, shows everything with recent templates first; any filter ends that', () => {
    recordRecentTemplates('u', ['steps', 'opps']);
    render();
    const rest = TEMPLATES.filter(x => !x.isArchived && !['steps', 'opps'].includes(x.id)).map(x => x.id).sort((a, b) => a.localeCompare(b));
    expect(picker.templates.map(x => x.id)).toEqual(['steps', 'opps', ...rest]);
    const recent = () => picker.isRecent(TEMPLATES.find(x => x.id === 'opps')!);
    expect(recent()).toBe(true);
    pick('trials');
    expect(recent()).toBe(false);
    pick('trials', 'COMMUNICATION_OPPORTUNITIES');
    expect(recent()).toBe(false);
    pick('ALL');
    expect(recent()).toBe(true);
    act(() => picker.setSearch('goal'));
    expect(recent()).toBe(false);
    act(() => { picker.setSearch(''); picker.setCategoryFilter('Area A'); });
    expect(recent()).toBe(false);
  });

  it('Accuracy shows the five accuracy types, by capture or clinical type, and no others', () => {
    render();
    pick('accuracy');
    expect(shown()).toEqual(['aac', 'aac-as-comm-trials', 'artic', 'artic-as-trials', 'behavior-as-artic', 'comp', 'expr', 'phono']);
    pick('accuracy', 'ARTICULATION');
    expect(shown()).toEqual(['artic', 'artic-as-trials', 'behavior-as-artic']);
  });

  it('Duration shows both kinds and narrows to each', () => {
    render();
    pick('duration');
    expect(shown()).toEqual(['behavior-duration', 'comm-duration']);
    pick('duration', 'COMMUNICATION_DURATION');
    expect(shown()).toEqual(['comm-duration']);
    pick('duration', 'BEHAVIOR_DURATION');
    expect(shown()).toEqual(['behavior-duration']);
  });

  it('Sequenced Trials is in Trial grid under All uses, and under neither use', () => {
    render();
    pick('trials');
    expect(shown()).toEqual(['artic-as-trials', 'discrete', 'opps', 'sequenced']);
    pick('trials', 'COMMUNICATION_OPPORTUNITIES');
    expect(shown()).toEqual(['opps']);
    pick('trials', 'DISCRETE_TRIALS');
    expect(shown()).toEqual(['artic-as-trials', 'discrete']);
  });

  it('an AAC goal recorded with Communication Trials is found under both', () => {
    render();
    pick('accuracy', 'AAC');
    expect(shown()).toEqual(['aac', 'aac-as-comm-trials']);
    pick('communication-trials');
    expect(shown()).toEqual(['aac-as-comm-trials', 'comm-trials']);
    pick('communication-trials', 'COMMUNICATION_TRIALS');
    expect(shown()).toEqual(['aac-as-comm-trials', 'comm-trials']);
  });

  it('a custom type shows its own templates and no Used for', () => {
    render();
    pick('CUSTOM:c1');
    expect(shown()).toEqual(TEMPLATES.filter(x => oldTypeFilter(x, 'CUSTOM:c1')).map(x => x.id));
    expect(shown()).toEqual(['custom-1']);
    expect(box('Used for')).toBeNull();
  });

  it('method, skill area and search must all match', () => {
    render();
    pick('accuracy');
    act(() => picker.setCategoryFilter('Area A'));
    expect(shown()).not.toContain('aac');
    act(() => picker.setSearch('phono'));
    expect(shown()).toEqual(['phono']);
    act(() => picker.setCategoryFilter('Area B'));
    expect(shown()).toEqual([]);
  });

  it('changing the method clears the use, and Used for shows only for a method with several', () => {
    render();
    expect(box('Used for')).toBeNull();
    pick('accuracy', 'AAC');
    expect(box('Used for')!.textContent).toBe('AAC');
    pick('task-analysis');
    expect(picker.useFilter).toBe('ALL');
    expect(box('Used for')).toBeNull();
    expect(shown()).toEqual(['steps']);
    pick('duration');
    expect(box('Used for')!.textContent).toBe('All uses');
  });

  it('never shows a template the student already has', () => {
    render(TEMPLATES, { goals: [{ id: 'g', name: 'artic', type: 'ARTICULATION', smartGoal: 'x', templateId: 'artic' }] });
    for (const method of ['ALL', ...CAPTURE_METHODS.map(m => m.id)]) {
      pick(method);
      expect(shown()).not.toContain('artic');
    }
  });

  it('lists every method in its group, then custom types', () => {
    render();
    act(() => { box('Filter by method')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    const labels = [...document.querySelectorAll('[role="option"]')].map(o => o.textContent);
    expect(labels).toEqual(['All Methods', ...CAPTURE_METHOD_GROUPS.flatMap(g => CAPTURE_METHODS.filter(m => m.group === g.id).map(m => m.label)), 'Eye contact (custom)']);
  });

  it('each use finds exactly what its type did in the built-in library, and no template is left out', () => {
    const library = DEFAULT_GOAL_TEMPLATES.map((x, i) => ({ ...x, id: `d${i}` }) as GoalTemplate).filter(x => !x.isArchived);
    render(library);
    const found = new Set<string>();
    for (const m of CAPTURE_METHODS) {
      const types = [...m.uses, ...(m.retired ?? [])].map(u => u.type);
      pick(m.id);
      expect(shown(), m.label).toEqual(library.filter(x => types.some(type => oldTypeFilter(x, type))).map(x => x.id).sort());
      shown().forEach(id => found.add(id));
      for (const use of m.uses) {
        pick(m.id, use.type);
        expect(shown(), use.label).toEqual(library.filter(x => oldTypeFilter(x, use.type)).map(x => x.id).sort());
      }
    }
    expect(found.size).toBe(library.length);
  });
});
