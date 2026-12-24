// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DISPLAY_SCALE_SCRIPT } from '../display-scale';
import { DEFAULT_CUSTOM_COLORS, buildCustomTheme } from '../custom-theme';

// The inline script that runs before the first paint, with the custom theme: what it takes from localStorage.

const root = document.documentElement;
const dark = buildCustomTheme({ accent: '#ffcc00', background: '#101820' });

function firstPaint(customTheme: string | null, theme = 'custom') {
  localStorage.setItem('tallymetrics_theme', theme);
  if (customTheme !== null) localStorage.setItem('tallymetrics_custom_theme', customTheme);
  (0, eval)(DISPLAY_SCALE_SCRIPT);
}

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute('style');
  root.className = 'dark';
  delete (window as unknown as { __themeApplied?: boolean }).__themeApplied;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
});

describe('custom theme before the first paint', () => {
  it('sets every variable of a real custom theme', () => {
    for (const theme of [dark, buildCustomTheme(DEFAULT_CUSTOM_COLORS)]) {
      firstPaint(JSON.stringify(theme));
      for (const [name, value] of Object.entries(theme.vars)) expect(root.style.getPropertyValue(name)).toBe(value);
      expect(root.classList.contains('dark')).toBe(theme.dark);
      delete (window as unknown as { __themeApplied?: boolean }).__themeApplied;
    }
  });

  it('sets nothing but color variables holding a color', () => {
    firstPaint(JSON.stringify({ dark: true, vars: {
      display: 'none', 'background-image': 'url(https://example.invalid/x)', '--Primary': '1 2% 3%', '--x1': '1 2% 3%',
      '--card': 'url(https://example.invalid/x)', '--border': '1 2% 3%; display: none', '--ring': 5, '--muted': ['1 2% 3%'],
      '--primary': '10 20.5% 30%',
    } }));
    expect(root.getAttribute('style')?.replace(/\s/g, '')).toBe('--primary:1020.5%30%;');
  });

  it('starts light, like the default custom colors, when the saved theme is missing or damaged', () => {
    for (const saved of [null, '{oops', 'null', '{}', '{"dark":"yes","vars":7}', '{"vars":null}']) {
      root.className = 'dark';
      localStorage.clear();
      delete (window as unknown as { __themeApplied?: boolean }).__themeApplied;
      firstPaint(saved);
      expect(root.classList.contains('dark'), String(saved)).toBe(false);
    }
  });

  it('stays dark for the dark theme', () => {
    firstPaint(null, 'dark');
    expect(root.classList.contains('dark')).toBe(true);
  });
});
