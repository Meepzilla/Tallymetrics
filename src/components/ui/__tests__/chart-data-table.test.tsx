// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { Bar, BarChart, ComposedChart, Line, LineChart, XAxis, YAxis } from 'recharts';
vi.mock('recharts', async (orig) => {
  const actual = await orig<typeof import('recharts')>();
  return { ...actual, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <>{children}</> };
});

import { ChartContainer, chartTableFrom, type ChartConfig } from '../chart';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const config: ChartConfig = { accuracy: { label: 'Accuracy', color: '#111' }, weightedTrend: { label: 'Pooled trend', color: '#222' } };
const rows = [
  { date: 'Dec 1', accuracy: 40, weightedTrend: null },
  { date: 'Dec 8', accuracy: 52.456, weightedTrend: 46.2 },
];
const line = (
  <LineChart data={rows}>
    <XAxis dataKey="date" />
    <YAxis unit="%" />
    <Line dataKey="accuracy" />
    <Line dataKey="weightedTrend" />
  </LineChart>
);

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; });
async function render(node: React.ReactNode) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root!.render(node); });
  return host;
}
const button = (host: HTMLElement) => [...host.querySelectorAll('button')].find(b => /table|chart/i.test(b.textContent ?? '')) as HTMLButtonElement | undefined;

describe('chartTableFrom', () => {
  it('reads the category axis and each series, using the config labels', () => {
    const t = chartTableFrom(line, config)!;
    expect(t.columns.map(c => c.header)).toEqual(['Date', 'Accuracy', 'Pooled trend']);
    expect(t.rows).toHaveLength(2);
    expect(t.total).toBe(2);
    expect(t.summary).toBe('Accuracy, Pooled trend by date, 2 points');
  });

  it('takes the category from the Y axis in a vertical bar chart, and looks through fragments and arrays', () => {
    const used = ['held', 'sick'];
    const t = chartTableFrom(
      <BarChart data={[{ name: 'Dec', held: 3, sick: 1 }]} layout="vertical">
        <XAxis type="number" />
        <YAxis dataKey="name" type="category" />
        <>{used.map(k => <Bar key={k} dataKey={k} />)}</>
      </BarChart>,
      { held: { label: 'Held', color: '#111' } },
    )!;
    expect(t.columns.map(c => c.header)).toEqual(['Name', 'Held', 'Sick']);
  });

  it('keeps series from every layer of a composed chart, skips hidden ones and series with no values', () => {
    const t = chartTableFrom(
      <ComposedChart data={[{ n: 'a', words: 2, gone: null, secret: 1 }]}>
        <XAxis dataKey="n" />
        <Bar dataKey="words" />
        <Line dataKey="gone" />
        <Line dataKey="secret" hide />
      </ComposedChart>,
      {},
    )!;
    expect(t.columns.map(c => c.key)).toEqual(['n', 'words']);
  });

  it('adds the value axis unit to the numbers when every value axis agrees', () => {
    const withUnit = (unit?: string, second?: string) => chartTableFrom(
      <LineChart data={[{ d: 'a', v: 40, w: 3 }]}>
        <XAxis dataKey="d" />
        <YAxis unit={unit} />
        {second !== undefined && <YAxis yAxisId="right" unit={second} />}
        <Line dataKey="v" />
        <Line dataKey="w" yAxisId={second !== undefined ? 'right' : undefined} />
      </LineChart>,
      {},
    )!
    expect(withUnit('%').unit).toBe('%')
    expect(withUnit().unit).toBeUndefined()
    expect(withUnit('%', '%').unit).toBe('%')
    expect(withUnit('%', '').unit).toBeUndefined()
    expect(withUnit('%', ' min').unit).toBeUndefined()
  })

  it('is null when there is nothing to tabulate', () => {
    expect(chartTableFrom(<LineChart data={[]}><Line dataKey="a" /></LineChart>, {})).toBeNull();
    expect(chartTableFrom(<LineChart data={[{ a: 1 }]}><XAxis dataKey="a" /></LineChart>, {})).toBeNull();
    expect(chartTableFrom(<div />, {})).toBeNull();
  });

  it('stops at 400 rows and says how many there are', () => {
    const many = Array.from({ length: 450 }, (_, i) => ({ i: String(i), v: i }));
    const t = chartTableFrom(<BarChart data={many}><XAxis dataKey="i" /><Bar dataKey="v" /></BarChart>, {})!;
    expect(t.rows).toHaveLength(400);
    expect(t.total).toBe(450);
  });
});

describe('ChartContainer data table', () => {
  it('names the chart and swaps it for a labelled table, and back', async () => {
    const host = await render(<ChartContainer config={config} className="h-[300px] w-full">{line}</ChartContainer>);
    const plot = host.querySelector('[role="img"]');
    expect(plot?.getAttribute('aria-label')).toBe('Chart of Accuracy, Pooled trend by date, 2 points');
    expect(host.querySelector('table')).toBeNull();
    const toggle = button(host)!;
    expect(toggle.textContent).toContain('Show data as table');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    await act(async () => { toggle.click(); });
    const region = host.querySelector('[role="region"]')!;
    expect(region.getAttribute('aria-label')).toContain('Data table:');
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(host.querySelector('[role="img"]')).toBeNull();
    const cells = [...host.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent));
    expect(cells).toEqual([['Dec 1', '40%', '\u2014'], ['Dec 8', '52.46%', '46.2%']]);
    expect(host.querySelector('tbody th')?.getAttribute('scope')).toBe('row');
    expect(button(host)!.getAttribute('aria-expanded')).toBe('true');
    expect(button(host)!.getAttribute('aria-controls')).toBe(region.id);

    await act(async () => { button(host)!.click(); });
    expect(host.querySelector('table')).toBeNull();
    expect(host.querySelector('[role="img"]')).not.toBeNull();
  });

  it("leaves a chart with Recharts' own keyboard layer unwrapped as an image", async () => {
    const host = await render(
      <ChartContainer config={config}>
        <LineChart data={rows} accessibilityLayer><XAxis dataKey="date" /><Line dataKey="accuracy" /></LineChart>
      </ChartContainer>,
    );
    expect(host.querySelector('[role="img"]')).toBeNull();
    expect(button(host)).toBeDefined();
  });

  it('offers no button when the chart has no readable data', async () => {
    const host = await render(<ChartContainer config={{}}><div /></ChartContainer>);
    expect(button(host)).toBeUndefined();
    expect(host.querySelector('[role="img"]')).toBeNull();
  });

  it('reads a numeric time axis through its tick formatter', async () => {
    const data = [{ time: Date.UTC(2025, 0, 5, 12), tScore: 48 }];
    const host = await render(
      <ChartContainer config={{ tScore: { label: 'T-score' } }} className="h-[300px] w-full">
        <LineChart data={data}>
          <XAxis type="number" dataKey="time" name="Date" tickFormatter={(t: number) => `D${new Date(t).getUTCDate()}`} />
          <YAxis />
          <Line dataKey="tScore" />
        </LineChart>
      </ChartContainer>
    );
    await act(async () => { button(host)!.click(); });
    expect([...host.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent))).toEqual([['D5', '48']]);
  });
});
