import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CUSTOM_COLORS, buildCustomTheme } from '../custom-theme';
import { DISPLAY_SCALE_SCRIPT } from '../display-scale';
import { CUSTOM_THEME_KEY, applyTheme, getCustomColors, setTheme } from '../theme';
import { memoryStorage } from './helpers';

const luminance = (value: string) => {
  const [h, s, l] = value.match(/[\d.]+/g)!.map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const [r, g, b] = [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PAIRS = [
  ...['background', 'card', 'popover', 'muted', 'secondary', 'accent', 'sidebar-background', 'sidebar-accent']
    .flatMap(surface => ['foreground', 'muted-foreground', 'primary', 'destructive'].map(text => [text, surface])),
  ['card-foreground', 'card'], ['popover-foreground', 'popover'], ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'], ['accent-foreground', 'accent'], ['destructive-foreground', 'destructive'],
  ['sidebar-foreground', 'sidebar-background'], ['sidebar-primary-foreground', 'sidebar-primary'], ['sidebar-accent-foreground', 'sidebar-accent'],
];

describe('custom theme colors', () => {
  it('read at 4.5:1 or more whatever two colors are picked', () => {
    const steps = ['00', '40', '80', 'c0', 'ff'];
    const picks = steps.flatMap(r => steps.flatMap(g => steps.map(b => `#${r}${g}${b}`)));
    const failures: string[] = [];
    for (const accent of picks) for (const background of picks) {
      const { vars } = buildCustomTheme({ accent, background });
      for (const [text, surface] of PAIRS) {
        if (!(contrast(vars[`--${text}`], vars[`--${surface}`]) >= 4.5)) failures.push(`${accent} on ${background}: ${text} on ${surface}`);
      }
    }
    expect(failures).toEqual([]);
  }, 20_000); // 15,625 color pairs: just over the 5s default on a CI runner

  it('are the ones picked when they already read well', () => {
    expect(buildCustomTheme(DEFAULT_CUSTOM_COLORS)).toMatchObject({ dark: false, shown: DEFAULT_CUSTOM_COLORS });
    const night = { accent: '#ffb454', background: '#101418' };
    expect(buildCustomTheme(night)).toMatchObject({ dark: true, shown: night });
  });

  it('move a mid-tone background lighter or darker', () => {
    expect(buildCustomTheme({ accent: '#000000', background: '#6699cc' }).dark).toBe(false);
    expect(buildCustomTheme({ accent: '#ffffff', background: '#224466' }).dark).toBe(true);
    expect(buildCustomTheme({ accent: '#000000', background: '#6699cc' }).shown.background).not.toBe('#6699cc');
  });
});

describe('applying the custom theme', () => {
  const colors = { accent: '#ffb454', background: '#101418' };
  let storage: ReturnType<typeof memoryStorage>;
  let style: Map<string, string>;
  let classes: Set<string>;
  const meta = { content: '', setAttribute(_: string, value: string) { this.content = value; } };

  const page = () => {
    style = new Map();
    classes = new Set(['dark']);
    vi.stubGlobal('document', {
      documentElement: {
        classList: { toggle: (name: string, on: boolean) => { if (on) classes.add(name); else classes.delete(name); }, contains: () => true, add: () => {} },
        style: { setProperty: (k: string, v: string) => style.set(k, v), removeProperty: (k: string) => style.delete(k) },
      },
      querySelectorAll: () => [meta],
    });
  };
  beforeEach(() => {
    storage = memoryStorage();
    vi.stubGlobal('localStorage', storage);
    page();
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('saves the colors, shows them, and clears them for another theme', () => {
    expect(setTheme('custom', colors)).toBe(true);
    expect(getCustomColors()).toEqual(colors);
    expect(Object.fromEntries(style)).toEqual(buildCustomTheme(colors).vars);
    expect(meta.content).toBe(colors.background);
    setTheme('light');
    expect(style.size).toBe(0);
    expect(classes.has('dark')).toBe(false);
    // Kept for when Custom is chosen again.
    expect(getCustomColors()).toEqual(colors);
  });

  it('starts from the default colors when the saved ones are damaged', () => {
    for (const bad of ['{', 'null', '{"accent":"red","background":"#ffffff"}']) {
      storage.setItem(CUSTOM_THEME_KEY, bad);
      expect(getCustomColors()).toEqual(DEFAULT_CUSTOM_COLORS);
    }
  });

  it.each([['dark', colors], ['light', DEFAULT_CUSTOM_COLORS]])('sets the same %s colors before the first paint', (_, picked) => {
    setTheme('custom', picked);
    const applied = [Object.fromEntries(style), [...classes]];
    page();
    vi.stubGlobal('window', { localStorage: storage });
    new Function(DISPLAY_SCALE_SCRIPT)();
    expect([Object.fromEntries(style), [...classes]]).toEqual(applied);
    applyTheme('custom');
    expect([Object.fromEntries(style), [...classes]]).toEqual(applied);
  });
});
