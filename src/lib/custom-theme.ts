// The Custom theme (Settings → Interface → Theme): the user picks an accent color (buttons, links, highlights) and a
// background color, and every other color in the app is worked out from the two. Text always reads at 4.5:1 or
// more (WCAG AA): a pick that would be too close is moved lighter or darker, keeping its hue.

export interface CustomColors {
  /** "#rrggbb": buttons, links, focus outlines and highlights. */
  accent: string;
  /** "#rrggbb": the page background; cards, panels and the sidebar are shades of it. */
  background: string;
}

export interface CustomTheme {
  /** Whether it builds on the dark theme (light text) or the light one. */
  dark: boolean;
  /** The CSS variables of globals.css, as "h s% l%". */
  vars: Record<string, string>;
  /** The two colors as they are shown, after any change for readability. */
  shown: CustomColors;
}

export const DEFAULT_CUSTOM_COLORS: CustomColors = { accent: '#0d6660', background: '#eef6f5' };

const HEX = /^#[0-9a-f]{6}$/i;
export const isHexColor = (value: unknown): value is string => typeof value === 'string' && HEX.test(value);

type Rgb = [number, number, number]; // 0 to 1
type Hsl = [number, number, number]; // 0-360, 0-100, 0-100

const fromHex = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const toHex = (rgb: Rgb) => '#' + rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');

function toHsl([r, g, b]: Rgb): Hsl {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (d === 0) return [0, 0, l * 100];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, (d / (1 - Math.abs(2 * l - 1))) * 100, l * 100];
}

function fromHsl([h, s, l]: Hsl): Rgb {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  }) as Rgb;
}

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** `amount` (0 to 1) of `b` mixed into `a`. */
const mix = (a: Rgb, b: Rgb, amount: number) => a.map((c, i) => c + (b[i] - c) * amount) as Rgb;

/** The color, made lighter or darker a step at a time (keeping its hue) until it passes. */
function shift(color: Rgb, step: 1 | -1, passes: (c: Rgb) => boolean): Rgb {
  if (passes(color)) return color;
  const [h, s, start] = toHsl(color);
  for (let l = start + step; l > 0 && l < 100; l += step) {
    const next = fromHsl([h, s, l]);
    if (passes(next)) return next;
  }
  return step === 1 ? [1, 1, 1] : [0, 0, 0];
}

const WHITE: Rgb = [1, 1, 1];
const BLACK: Rgb = [0, 0, 0];
// A little over 4.5, so rounding the written values never takes a pair below it.
const READABLE = 4.6;
// The lightest dark background and the darkest light one. The app's fixed colors (green, amber and red marks, prompt
// levels) come in a set for dark backgrounds and one for light, and neither reads on a mid-tone.
const DARK_MAX = 0.03;
const LIGHT_MIN = 0.8;
// The background luminance where white and black text read equally well.
const MIDDLE = 0.18;

export function buildCustomTheme(colors: CustomColors): CustomTheme {
  const picked = fromHex(colors.background);
  const dark = luminance(picked) < MIDDLE;
  const away = dark ? 1 : -1; // The direction text moves to stand out more.
  const background = dark
    ? shift(picked, -1, c => luminance(c) <= DARK_MAX)
    : shift(picked, 1, c => luminance(c) >= LIGHT_MIN);
  const accent = fromHex(colors.accent);

  const [hue, saturation] = toHsl(background);
  const ink = fromHsl([hue, Math.min(saturation, 20), dark ? 90 : 16]);
  const card = mix(background, WHITE, dark ? 0.05 : 0.6);
  const muted = mix(background, ink, dark ? 0.1 : 0.05);
  const secondary = mix(background, ink, dark ? 0.13 : 0.08);
  const highlight = mix(background, accent, 0.12);
  const sidebar = mix(background, ink, 0.03);
  const surfaces = [background, card, muted, secondary, highlight, sidebar];

  const readable = (color: Rgb) => shift(color, away, c => surfaces.every(s => contrast(c, s) >= READABLE));
  const textOn = (fill: Rgb) => (contrast(WHITE, fill) >= contrast(BLACK, fill) ? WHITE : BLACK);

  const foreground = readable(ink);
  const mutedForeground = readable(mix(ink, background, 0.25));
  const primary = readable(accent);
  const destructive = readable(fromHsl([0, 72, dark ? 60 : 42]));
  const border = mix(background, primary, 0.3);

  const values: Record<string, Rgb> = {
    background, foreground,
    card, 'card-foreground': foreground,
    popover: card, 'popover-foreground': foreground,
    primary, 'primary-foreground': textOn(primary),
    secondary, 'secondary-foreground': foreground,
    muted, 'muted-foreground': mutedForeground,
    accent: highlight, 'accent-foreground': foreground,
    destructive, 'destructive-foreground': textOn(destructive),
    border, input: mix(background, primary, 0.4), ring: primary,
    'sidebar-background': sidebar, 'sidebar-foreground': foreground,
    'sidebar-primary': primary, 'sidebar-primary-foreground': textOn(primary),
    'sidebar-accent': highlight, 'sidebar-accent-foreground': foreground,
    'sidebar-border': border, 'sidebar-ring': primary,
  };
  const vars = Object.fromEntries(Object.entries(values).map(([name, rgb]) => {
    const [h, s, l] = toHsl(rgb).map(n => Math.round(n * 10) / 10);
    return [`--${name}`, `${h} ${s}% ${l}%`];
  }));
  return { dark, vars, shown: { accent: toHex(primary), background: toHex(background) } };
}
