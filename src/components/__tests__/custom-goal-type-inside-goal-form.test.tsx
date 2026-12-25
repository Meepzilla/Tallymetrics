// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import CustomGoalTypeModal from '@/components/modals/custom-goal-type-modal';
import { CustomGoalInputs } from '@/components/forms/goal-inputs/custom';
import { defaultCustomGoalType } from '@/lib/goal-types/custom';

// The custom goal type editor opens from inside the goal and template forms (GoalTypeSelect). React passes its events
// to those forms, so saving the type also saved the goal behind it.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

let root: Root;
beforeEach(() => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });

const type = { ...defaultCustomGoalType('t1'), name: 'Peer play' };

describe('custom goal type editor inside a goal form', () => {
  const goalSaved = vi.fn();
  const goalKey = vi.fn();
  const saveCustomType = vi.fn((draft: object) => ({ ...type, ...draft }));
  beforeEach(async () => {
    goalSaved.mockClear(); goalKey.mockClear(); saveCustomType.mockClear();
    await act(async () => {
      root.render(
        <form onSubmit={e => { e.preventDefault(); goalSaved(); }} onKeyDown={e => { if (e.ctrlKey && e.key === 'Enter') goalKey(); }}>
          <CustomGoalTypeModal isOpen onClose={() => {}} initialType={type as never} onSave={() => {}} saveCustomType={saveCustomType as never} />
        </form>,
      );
    });
  });
  const editorForm = () => document.getElementById('custom-type-name')!.closest('form')!;

  it('saves only the goal type', async () => {
    await act(async () => { editorForm().requestSubmit(); });
    expect(saveCustomType).toHaveBeenCalledTimes(1);
    expect(goalSaved).not.toHaveBeenCalled();
  });

  it('Ctrl+Enter saves only the goal type', async () => {
    await act(async () => {
      document.getElementById('custom-type-name')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
    });
    expect(saveCustomType).toHaveBeenCalledTimes(1);
    expect(goalSaved).not.toHaveBeenCalled();
    expect(goalKey).not.toHaveBeenCalled();
  });
});

describe('clearing a custom answer', () => {
  let latest: Record<string, any> = {};
  function Inputs({ kind }: { kind: 'yesno' | 'rating' }) {
    const [data, setData] = useState<Record<string, any>>({});
    latest = data;
    const ctx = {
      goal: { id: 'g1', type: 'CUSTOM', customType: { ...defaultCustomGoalType('t1'), kind } }, data, isArchived: false, isLocked: false,
      handleChange: (field: string, value: any) => setData(prev => (typeof value === 'function' ? value(prev) : { ...prev, [field]: value })),
      handleInteraction: (_e: unknown, run: () => void) => run(), adjustCount: () => {}, calculateAccuracy: () => '',
    };
    return <CustomGoalInputs ctx={ctx as never} />;
  }
  const tap = async (label: string) => {
    const el = [...document.querySelectorAll('button')].find(b => b.textContent!.trim().startsWith(label))!;
    await act(async () => { el.click(); });
  };

  it('yes/no: a second tap clears, the other answer replaces', async () => {
    await act(async () => { root.render(<Inputs kind="yesno" />); });
    await tap('Yes');
    expect(latest.met).toBe(true);
    await tap('Yes');
    expect(latest.met).toBeNull();
    await tap('No');
    expect(latest.met).toBe(false);
    await tap('No');
    expect(latest.met).toBeNull();
  });

  it('rating: a second tap clears', async () => {
    await act(async () => { root.render(<Inputs kind="rating" />); });
    await tap('3');
    expect(latest.rating).toBe(3);
    await tap('3');
    expect(latest.rating).toBeUndefined();
  });
});
