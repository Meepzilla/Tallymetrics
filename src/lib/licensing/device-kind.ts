// The kind of device and browser, as two words from fixed lists ("ipad", "safari"). Worked out on the device, so the
// browser's full description of itself, screen size, model and system version are never put in a request. The license
// server accepts only these words (worker/licensing/api.ts) and the admin app shows them.

export const DEVICE_TYPES = ['ipad', 'iphone', 'mac', 'windows', 'chromebook', 'android', 'linux', 'other'] as const;
export const BROWSERS = ['safari', 'chrome', 'edge', 'firefox', 'samsung', 'other'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];
export type Browser = (typeof BROWSERS)[number];
export interface DeviceKind { deviceType: DeviceType; browser: Browser }

/** An iPad's browser calls itself a Mac; only the touch screen tells them apart (no Mac has one). */
function deviceType(ua: string, touchPoints: number): DeviceType {
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ipad';
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/CrOS/.test(ua)) return 'chromebook';
  if (/Android/.test(ua)) return 'android';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh/.test(ua)) return 'mac';
  // An Android tablet asking for desktop sites calls itself Linux, and is also told apart by its touch screen.
  if (/Linux/.test(ua)) return touchPoints > 1 ? 'android' : 'linux';
  return 'other';
}

/** Most browsers also claim to be Chrome and Safari, so the specific names are looked for first. */
function browser(ua: string): Browser {
  if (/\bEdg(e|A|iOS)?\//.test(ua)) return 'edge';
  if (/\bOPR\/|\bOPT\/|\bOPiOS\//.test(ua)) return 'other';
  if (/SamsungBrowser\//.test(ua)) return 'samsung';
  if (/Firefox\/|FxiOS\//.test(ua)) return 'firefox';
  if (/Chrome\/|CriOS\//.test(ua)) return 'chrome';
  // A Home Screen app on an iPad or iPhone leaves "Safari" out.
  return /AppleWebKit\//.test(ua) && /Macintosh|iPad|iPhone|iPod/.test(ua) ? 'safari' : 'other';
}

export function deviceKind(nav: { userAgent?: string; maxTouchPoints?: number } | undefined = typeof navigator === 'undefined' ? undefined : navigator): DeviceKind {
  const ua = nav?.userAgent ?? '';
  return { deviceType: deviceType(ua, nav?.maxTouchPoints ?? 0), browser: browser(ua) };
}
