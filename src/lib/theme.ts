// The app's color theme, chosen in Settings → Interface and saved on this device:
// - dark (default): navy and gold.
// - light: white and gold, for bright rooms (the same colors as the printed report).
// - contrast: high contrast, black with white text and bright yellow, for low vision.
// - pastel: soft lavender, baby blue and mint, with a muted plum for buttons and links (built on light).
// - pink: soft pink and warm white, with a deep rose for buttons and links (built on light).
// - custom: an accent and a background color the user picks (custom-theme.ts), built on dark or light to suit.
// Applied as classes on <html> ("dark", plus "theme-contrast"; or "theme-pastel" or "theme-pink"; the custom theme sets its
// variables on <html> itself) before the first paint by the display-size script
// (display-scale.ts); the colors are the CSS variables in globals.css.

import { type CustomColors, DEFAULT_CUSTOM_COLORS, buildCustomTheme, isHexColor } from './custom-theme';
import { clearStorageFailure, reportStorageFailure } from './storage-failure';
import { KEY_PREFIX } from './storage-names';

export type Theme = 'dark' | 'light' | 'contrast' | 'pastel' | 'pink' | 'custom';
export const THEME_KEY = `${KEY_PREFIX}theme`;
/** The custom theme: the two colors picked, and what they work out to, for the script that runs before the first paint. */
export const CUSTOM_THEME_KEY = `${KEY_PREFIX}custom_theme`;
export const THEMES: { value: Theme; label: string; description: string }[] = [
  { value: 'dark', label: 'Dark', description: 'Navy and gold (the default).' },
  { value: 'light', label: 'Light', description: 'White and gold, easier to read in a bright room.' },
  { value: 'contrast', label: 'High Contrast', description: 'Black, white and bright yellow, with stronger outlines.' },
  { value: 'pastel', label: 'Pastel', description: 'Soft lavender, baby blue and mint, with plum for buttons.' },
  { value: 'pink', label: 'Pink', description: 'Soft pink and warm white, with deep rose for buttons.' },
  { value: 'custom', label: 'Custom', description: 'Your own accent and background colors.' },
];

/** The status bar color (the browser's theme-color) for each theme; the custom theme uses its background. */
export const THEME_COLORS: Record<Exclude<Theme, 'custom'>, string> = { dark: '#0a111f', light: '#f9fafb', contrast: '#000000', pastel: '#f6f3fc', pink: '#fcf9f8' };

export function readTheme(stored: string | null): Theme {
  return stored === 'light' || stored === 'contrast' || stored === 'pastel' || stored === 'pink' || stored === 'custom' ? stored : 'dark';
}

export function getTheme(): Theme {
  try {
    return readTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return 'dark';
  }
}

/** The custom theme's colors: the ones picked on this device, or the ones it starts with. */
export function getCustomColors(): CustomColors {
  try {
    const stored = JSON.parse(localStorage.getItem(CUSTOM_THEME_KEY) || 'null');
    if (isHexColor(stored?.accent) && isHexColor(stored?.background)) return { accent: stored.accent, background: stored.background };
  } catch {
    // Unreadable: the starting colors.
  }
  return DEFAULT_CUSTOM_COLORS;
}

const CUSTOM_VARS = Object.keys(buildCustomTheme(DEFAULT_CUSTOM_COLORS).vars);

/**
 * Sets the classes, custom colors and status bar color for a theme (the early script in display-scale.ts sets the
 * classes and custom colors).
 */
export function applyTheme(theme: Theme, colors: CustomColors = getCustomColors()) {
  const root = document.documentElement;
  const custom = theme === 'custom' ? buildCustomTheme(colors) : null;
  root.classList.toggle('dark', custom ? custom.dark : theme !== 'light' && theme !== 'pastel' && theme !== 'pink');
  root.classList.toggle('theme-contrast', theme === 'contrast');
  root.classList.toggle('theme-pastel', theme === 'pastel');
  root.classList.toggle('theme-pink', theme === 'pink');
  for (const name of CUSTOM_VARS) {
    if (custom) root.style.setProperty(name, custom.vars[name]);
    else root.style.removeProperty(name);
  }
  const statusBar = custom ? custom.shown.background : THEME_COLORS[theme as Exclude<Theme, 'custom'>];
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', statusBar));
}

/**
 * Saves the theme (with the custom theme's colors, when it is that one); false when storage is full or unavailable
 * (it is still applied for this visit, and the failure is recorded as a persistent warning).
 */
export function setTheme(theme: Theme, colors: CustomColors = getCustomColors()): boolean {
  let saved = true;
  try {
    if (theme === 'custom') {
      const { dark, vars } = buildCustomTheme(colors);
      localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify({ ...colors, dark, vars }));
    }
    localStorage.setItem(THEME_KEY, theme);
    clearStorageFailure('theme');
  } catch (error) {
    reportStorageFailure('theme', error);
    saved = false;
  }
  applyTheme(theme, colors);
  return saved;
}
