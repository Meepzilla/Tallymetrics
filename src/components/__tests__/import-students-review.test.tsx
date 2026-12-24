// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

// Settings → Import Students: the review window stays open while the import is saving, and closing it forgets the file.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const data = vi.hoisted(() => ({ students: [], importStudents: vi.fn() }));
vi.mock('@/hooks/use-student-data', () => ({ useStudentData: () => data }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
// Needs the custom goal types' providers, and isn't what is tested here.
vi.mock('@/components/goal-templates/GoalTypeSelect', () => ({ default: () => null }));

import ImportStudentsCard from '@/components/settings/ImportStudentsCard';

let root: Root;
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });

const button = (name: RegExp) => [...document.querySelectorAll('button')].find(b => name.test(b.textContent ?? ''))!;
const dialog = () => document.querySelector('[role="dialog"]');

async function choose(name: string, text: string) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new File([text], name, { type: 'text/csv' }), { text: async () => text })] }); // jsdom has no File.text
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  // Rendered when each act ends, so the wait is a series of them.
  for (let i = 0; i < 100 && !dialog(); i++) await act(async () => { await new Promise(r => setTimeout(r, 20)); });
  expect(dialog()).not.toBeNull();
}

it('can\'t be closed while importing, and closing it clears its warnings', async () => {
  let finish: (value: unknown) => void = () => {};
  data.importStudents.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => { root.render(<ImportStudentsCard />); });

  await choose('first.csv', 'Student Name,Goals\nJ,Use plurals in sentences');
  expect(dialog()!.textContent).toContain('only one character');
  await act(async () => { button(/^Cancel$/).click(); });
  expect(dialog()).toBeNull();

  await choose('second.csv', 'Student Name,Goals\nSam,Use plurals in sentences');
  expect(dialog()!.textContent).not.toContain('only one character');
  await act(async () => { button(/^Import 1 Student$/).click(); });
  expect(button(/^Cancel$/).disabled).toBe(true);
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  expect(dialog()).not.toBeNull();
  await act(async () => { finish({ added: 1, updated: 0, goals: 1 }); });
  expect(dialog()).toBeNull();
});
