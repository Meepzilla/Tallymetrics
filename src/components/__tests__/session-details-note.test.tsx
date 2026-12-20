// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Goal, SessionData } from '@/lib/types';

// Session Details shows the whole-session note at the top, for every goal type, and each goal card's lines.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/hooks/use-student-data', () => ({ useStudentData: () => ({ students: [{ id: 'ava', name: 'Ava Lee', goals: [] }] }) }));

import ViewSessionDetailsModal from '@/components/modals/view-session-details-modal';

const goals = [
  { id: 'a', name: 'Produce /s/', type: 'ARTICULATION', smartGoal: '', sessionTargetValue: 80 },
  { id: 'r', name: 'Social rating', type: 'QUALITATIVE_OBSERVATION', smartGoal: '' },
  { id: 'c', name: 'Request help', type: 'COMMUNICATION_TRIALS', smartGoal: '' },
] as Goal[];
const session = {
  sessionId: 's1', studentId: 'ava', studentName: 'Ava Lee', date: '2026-12-01T15:00:00.000Z', time: '09:00', endTime: '09:30',
  activity: 'Snack', notes: 'Good focus', originalGoalHeaders: goals,
  goals: [
    { goalId: 'r', goalName: 'Social rating', goalType: 'QUALITATIVE_OBSERVATION', data: { rating: 4, recorded: true, nextStep: 'Add a peer' } },
    { goalId: 'a', goalName: 'Produce /s/', goalType: 'ARTICULATION', data: { correct: 4, incorrect: 1, recorded: true } },
    { goalId: 'c', goalName: 'Request help', goalType: 'COMMUNICATION_TRIALS', data: { trials: [{ mode: 'aac', support: 'I', outcome: 'correct', at: null }] } },
  ],
} as unknown as SessionData;

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; });

describe('Session Details note', () => {
  it('shows the whole-session note for mixed goal types, with no typing, and a Copy button', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => { root!.render(<ViewSessionDetailsModal session={session} isOpen onClose={() => {}} />); });
    const note = document.querySelector('[data-testid="whole-session-note"]')!;
    const text = note.textContent ?? '';
    expect(text.indexOf('Social rating')).toBeLessThan(text.indexOf('Produce /s/'));
    expect(text).toContain('Rating (1-5): 4 out of 5.');
    expect(text).toContain('Add a peer');
    expect(text).toContain('Accuracy: 80%.');
    expect(text).toContain('Met the session target (80%).');
    expect(text).toContain('Good focus');
    // Every goal card has its own lines, Communication Trials included.
    expect(document.querySelectorAll('[data-testid="session-note-details"]')).toHaveLength(3);
    expect([...document.querySelectorAll('button')].some(b => b.textContent?.includes('Copy'))).toBe(true);
  });
});

describe('Copy as SOAP', () => {
  it('opens a form with Objective from the data and Plan from the next steps, and stores nothing', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => { root!.render(<ViewSessionDetailsModal session={session} isOpen onClose={() => {}} />); });
    const open = [...document.querySelectorAll('button')].find(b => b.textContent?.includes('Copy as SOAP'))!;
    await act(async () => { open.click(); });
    const form = document.querySelector('[data-testid="soap-form"]')!;
    expect(form.querySelector('[data-testid="soap-objective"]')!.textContent).toContain('Accuracy: 80%.');
    expect(form.querySelector('[data-testid="soap-objective"]')!.textContent).not.toContain('Add a peer');
    const plan = [...form.querySelectorAll('textarea')].find(t => t.id.endsWith('-plan'))!;
    expect(plan.value).toBe('Social rating: Add a peer');
    expect(session.goals.every(g => !('soap' in g.data))).toBe(true);
  });
});
