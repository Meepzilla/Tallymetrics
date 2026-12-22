// Settings shows one category at a time. A link to a card (from Help, Add Student or the license banner) has to open
// the category the card is in, including when Settings is already open.
// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { card } = vi.hoisted(() => ({ card: (id: string) => ({ default: () => <div id={id} data-testid={id} /> }) }));
vi.mock('@/components/settings/BackupRestoreCard', () => card('backup'));
vi.mock('@/components/settings/ImportStudentsCard', () => card('import-students'));
vi.mock('@/components/settings/PasscodeCard', () => card('passcode'));
vi.mock('@/components/SingleTabGate', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/settings/InterfaceSettingsCard', () => card('interface'));
vi.mock('@/components/settings/LicenseCard', () => card('license'));
vi.mock('@/components/settings/CustomGoalTypesCard', () => card('custom-goal-types'));
vi.mock('@/components/settings/AbcListsCard', () => card('abc'));
vi.mock('@/components/settings/CommFunctionsCard', () => card('communication-functions'));
vi.mock('@/components/settings/BuiltInGoalsCard', () => card('built-in'));
vi.mock('@/components/settings/DeleteDataCard', () => card('delete'));

import SettingsPage from '@/app/(app)/settings/page';

const LINKED = { license: 'LicenseCard', 'import-students': 'ImportStudentsCard', 'custom-goal-types': 'CustomGoalTypesCard', 'communication-functions': 'CommFunctionsCard' };
let scrolled: string[];
let container: HTMLDivElement;
let root: Root;
const render = (ui: React.ReactNode) => act(() => root.render(ui));
const shown = (id: string) => !container.querySelector(`[data-testid="${id}"]`)!.closest('.hidden');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  scrolled = [];
  Element.prototype.scrollIntoView = function (this: Element) { scrolled.push(this.id); };
});
afterEach(() => { act(() => root.unmount()); container.remove(); window.history.replaceState(null, '', '/'); });

describe('links into Settings', () => {
  for (const [id, file] of Object.entries(LINKED)) {
    it(`#${id} opens its category and scrolls to the card`, () => {
      expect(readFileSync(`src/components/settings/${file}.tsx`, 'utf8')).toContain(`id="${id}"`);
      window.history.replaceState(null, '', `/settings/#${id}`);
      render(<SettingsPage />);
      expect(shown(id)).toBe(true);
      expect(scrolled).toEqual([id]);
    });
  }

  it('still opens a category by its own name, and ignores an unknown one', () => {
    window.history.replaceState(null, '', '/settings/#security');
    render(<SettingsPage />);
    expect(shown('passcode')).toBe(true);
    window.history.replaceState(null, '', '/settings/#toString');
    act(() => { window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(shown('passcode')).toBe(true);
    expect(scrolled).toEqual([]);
  });

  it('works from a link clicked while Settings is open, over a search, and more than once', () => {
    window.history.replaceState(null, '', '/settings/#danger');
    render(<><a href="/settings/#license" onClick={e => e.preventDefault()}>License</a><SettingsPage /></>);
    const search = container.querySelector<HTMLInputElement>('input[type="search"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'passcode');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(shown('passcode')).toBe(true);
    expect(shown('license')).toBe(false);
    const link = container.querySelector('a')!;
    act(() => link.click());
    expect(shown('license')).toBe(true);
    act(() => link.click());
    expect(scrolled).toEqual(['license', 'license']);
  });
});
