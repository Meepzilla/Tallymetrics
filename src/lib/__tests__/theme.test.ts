import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEMES, THEME_COLORS, readTheme, setTheme } from '../theme';
import { getStorageFailure } from '../storage-failure';
import { memoryStorage } from './helpers';

describe('theme setting', () => {
  it('reads a stored theme, falling back to dark', () => {
    expect(readTheme('light')).toBe('light');
    expect(readTheme('contrast')).toBe('contrast');
    expect(readTheme('pastel')).toBe('pastel');
    expect(readTheme('pink')).toBe('pink');
    expect(readTheme('custom')).toBe('custom');
    expect(readTheme('dark')).toBe('dark');
    expect(readTheme(null)).toBe('dark');
    expect(readTheme('purple')).toBe('dark');
  });
  it('offers each theme with a status bar color', () => {
    expect(THEMES.map(t => t.value)).toEqual(['dark', 'light', 'contrast', 'pastel', 'pink', 'custom']);
    for (const color of Object.values(THEME_COLORS)) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('pink theme colors', () => {
  const css = readFileSync('src/app/globals.css', 'utf8');
  const block = css.slice(css.indexOf('html.theme-pink {'));
  const rgb = (name: string) => {
    const [h, s, l] = block.match(new RegExp(`--${name}: ([\\d.]+) ([\\d.]+)% ([\\d.]+)%;`))!.slice(1).map(Number);
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    return [0, 8, 4].map(n => {
      const k = (n + h / 30) % 12;
      return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    });
  };
  const luminance = (name: string) => {
    const [r, g, b] = rgb(name).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each([
    ['foreground', 'background'], ['card-foreground', 'card'], ['popover-foreground', 'popover'],
    ['primary-foreground', 'primary'], ['secondary-foreground', 'secondary'], ['accent-foreground', 'accent'],
    ['destructive-foreground', 'destructive'], ['muted-foreground', 'background'], ['muted-foreground', 'card'],
    ['muted-foreground', 'muted'], ['muted-foreground', 'secondary'], ['muted-foreground', 'accent'],
    ['primary', 'background'], ['primary', 'card'], ['primary', 'muted'], ['primary', 'secondary'], ['primary', 'accent'],
    ['destructive', 'background'], ['destructive', 'card'], ['sidebar-foreground', 'sidebar-background'],
    ['sidebar-primary', 'sidebar-background'], ['sidebar-accent-foreground', 'sidebar-accent'],
  ])('%s on %s reads at 4.5:1 or more', (text, surface) => {
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('uses the background as the status bar color', () => {
    const hex = '#' + rgb('background').map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
    expect(THEME_COLORS.pink).toBe(hex);
  });
});

describe('setTheme', () => {
  let storage: ReturnType<typeof memoryStorage>;

  beforeEach(() => {
    storage = memoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('document', { documentElement: { classList: { toggle: () => {} }, style: { setProperty: () => {}, removeProperty: () => {} } }, querySelectorAll: () => [] });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves the theme and returns true', () => {
    expect(setTheme('light')).toBe(true);
    expect(storage.getItem('tallymetrics_theme')).toBe('light');
    expect(getStorageFailure('theme')).toBe(null);
  });

  it('still applies the theme but returns false and records the failure when storage is full', () => {
    storage.setItem = () => { throw new DOMException('Storage is full', 'QuotaExceededError'); };
    expect(setTheme('pastel')).toBe(false);
    expect(getStorageFailure('theme')).toMatchObject({ quota: true });
  });
});
