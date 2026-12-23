// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useForm } from 'react-hook-form';
import type { GoalType } from '@/lib/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ currentUser: { uid: 'u' } }) }));
vi.mock('@/hooks/use-custom-goal-types', () => ({ useCustomGoalTypes: () => ({ customTypes: [], saveCustomType: vi.fn() }) }));

import GoalTypeSelect from '@/components/goal-templates/GoalTypeSelect';
import TemplateMethodFields from '@/components/goal-templates/TemplateMethodFields';
import { Form } from '@/components/ui/form';
import { CorrectIncorrectInputs } from '@/components/forms/goal-inputs/counts';

let root: Root;
const onChange = vi.fn();
const submitted = vi.fn();
beforeEach(() => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; onChange.mockClear(); submitted.mockClear(); });

function Picker({ start }: { start: GoalType }) {
  const [type, setType] = useState(start);
  return (
    <form onSubmit={e => { e.preventDefault(); submitted(); }}>
      <GoalTypeSelect id="p" type={type} onChange={t => { onChange(t); setType(t); }} />
    </form>
  );
}
const render = async (node: React.ReactNode) => { await act(async () => { root.render(node); }); };
const click = async (el: Element | null | undefined) => { await act(async () => { (el as HTMLElement).click(); }); };
const trigger = (id = 'p') => document.getElementById(id)!;
const options = () => [...document.querySelectorAll('[role="option"]')];
const option = (text: string) => options().find(o => o.textContent!.startsWith(text));
const search = async (value: string) => {
  const input = document.querySelector('input[role="combobox"]') as HTMLInputElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return input;
};

describe('goal type picker', () => {
  it('lists methods, not the 30 types, and asks for the use when a method has several', async () => {
    await render(<Picker start="TASK_ANALYSIS" />);
    expect(trigger().textContent).toBe('Task analysis');
    expect(document.getElementById('p-use')).toBeNull();
    await click(trigger());
    expect(options()).toHaveLength(20);
    expect(option('Sequenced')).toBeUndefined();
    await click(option('Duration'));
    expect(onChange).toHaveBeenLastCalledWith('COMMUNICATION_DURATION');
    expect(document.getElementById('p-use')!.textContent).toMatch(/Communication or engagement/);
  });

  it('picks an older type name with search and Enter, without submitting the form', async () => {
    await render(<Picker start="TASK_ANALYSIS" />);
    await click(trigger());
    const input = await search('communication opportunities');
    await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
    expect(onChange).toHaveBeenLastCalledWith('COMMUNICATION_OPPORTUNITIES');
    expect(submitted).not.toHaveBeenCalled();
  });

  it('keeps the use when the current method is picked again', async () => {
    await render(<Picker start="AAC" />);
    await click(trigger());
    await click(option('Accuracy'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows Sequenced Trials on a goal that has it', async () => {
    await render(<Picker start="SEQUENCED_TRIALS" />);
    expect(trigger().textContent).toBe('Trial grid');
    expect(document.getElementById('p-use')!.textContent).toMatch(/Sequenced trials/);
  });
});

describe('template method and category', () => {
  let values: () => { type: string; dataCaptureType?: string };
  function Fields({ type, savedType }: { type: GoalType; savedType?: GoalType }) {
    const form = useForm<any>({ defaultValues: { type, dataCaptureType: type } });
    values = form.getValues as typeof values;
    return <Form {...form}><TemplateMethodFields form={form} idPrefix="t" savedType={savedType} /></Form>;
  }

  it('a new template is filed under its method', async () => {
    await render(<Fields type="ARTICULATION" />);
    await click(trigger('t-method'));
    await click(option('Communication trials'));
    expect(values()).toMatchObject({ type: 'COMMUNICATION_TRIALS', dataCaptureType: 'COMMUNICATION_TRIALS' });
  });

  it('a saved AAC template stays an AAC goal when its method changes', async () => {
    await render(<Fields type="AAC" savedType="AAC" />);
    await click(trigger('t-method'));
    await click(option('Communication trials'));
    expect(values()).toMatchObject({ type: 'AAC', dataCaptureType: 'COMMUNICATION_TRIALS' });
    expect(document.getElementById('t-category')!.textContent).toBe('AAC');
  });
});

it('the AAC target box has a neutral label and shows a value saved before', async () => {
  const ctx = { goal: { id: 'g' }, data: { targetSound: 'more' }, handleChange() {}, adjustCount() {}, handleInteraction() {}, calculateAccuracy: () => '' };
  await render(<CorrectIncorrectInputs ctx={ctx as any} />);
  expect(document.querySelector('label[for="target-sound-g"]')!.textContent).toBe('Target / Context (optional)');
  expect((document.getElementById('target-sound-g') as HTMLInputElement).value).toBe('more');
});
