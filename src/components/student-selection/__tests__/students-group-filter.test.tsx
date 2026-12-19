// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const students = [
  { id: 'a', name: 'Ava Lee', goals: [], createdAt: '2026-01-05T10:00:00.000Z', userId: 'u' },
  { id: 'b', name: 'Ben Ortiz', goals: [], createdAt: '2026-01-06T10:00:00.000Z', userId: 'u' },
  { id: 'c', name: 'Cam Reyes', goals: [], createdAt: '2026-01-07T10:00:00.000Z', userId: 'u' },
];
const state = { groups: [{ id: 'g1', name: 'Tuesday group', studentIds: ['a', 'c'] }] as { id: string; name: string; studentIds: string[] }[] };
vi.mock('@/hooks/use-student-data', () => ({ useStudentData: () => ({ students, loading: false, openAddStudentModal: () => {}, currentUser: { uid: 'u' } }) }));
vi.mock('@/hooks/use-student-groups', () => ({ useStudentGroups: () => ({ groups: state.groups }) }));
vi.mock('@/lib/student-nav', () => ({ studentProfileLink: (id: string) => ({ href: `/student-profile/view?s=${id}` }) }));
// Radix Select can't be opened in jsdom: a native select with the same value/onValueChange contract stands in.
vi.mock('@/components/ui/select', () => {
  const Ctx = React.createContext<{ value?: string; onValueChange?: (v: string) => void; label?: string }>({});
  return {
    Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: React.ReactNode }) => (
      <Ctx.Provider value={{ value, onValueChange }}>{children}</Ctx.Provider>
    ),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => {
      const ctx = React.useContext(Ctx);
      return <select data-testid="select" value={ctx.value} onChange={e => ctx.onValueChange?.(e.target.value)}>{children}</select>;
    },
    SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => <option value={value}>{children}</option>,
  };
});

import Page from '@/app/(app)/student-profile/page';

let root: Root | null = null;
const text = () => document.body.textContent ?? '';
const groupSelect = () => [...document.querySelectorAll<HTMLSelectElement>('select')].find(s => [...s.options].some(o => o.text === 'All students'));
async function render() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root!.render(<Page />); });
}
async function choose(select: HTMLSelectElement, value: string) {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
afterEach(() => {
  act(() => root?.unmount()); root = null; document.body.innerHTML = '';
  state.groups = [{ id: 'g1', name: 'Tuesday group', studentIds: ['a', 'c'] }];
});

describe('Students page group filter', () => {
  it('shows only the chosen group, and everyone again with All students', async () => {
    await render();
    expect(text()).toContain('Ben Ortiz');
    await choose(groupSelect()!, 'g1');
    expect(text()).toContain('Ava Lee');
    expect(text()).toContain('Cam Reyes');
    expect(text()).not.toContain('Ben Ortiz');
    await choose(groupSelect()!, 'all');
    expect(text()).toContain('Ben Ortiz');
  });

  it('is not shown when there are no groups', async () => {
    state.groups = [];
    await render();
    expect(groupSelect()).toBeUndefined();
    expect(text()).toContain('Ben Ortiz');
  });
});
