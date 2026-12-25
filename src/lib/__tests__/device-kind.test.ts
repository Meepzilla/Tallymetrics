import { describe, expect, it } from 'vitest';
import { deviceKind } from '../licensing/device-kind';

const SAFARI = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

describe('deviceKind', () => {
  it.each([
    [`${MAC} ${SAFARI}`, 0, 'mac', 'safari'],
    [`${MAC} ${SAFARI}`, 5, 'ipad', 'safari'],
    [`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko)`, 5, 'ipad', 'safari'], // Home Screen app
    [`${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1`, 5, 'ipad', 'chrome'],
    ['Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/143.0 Mobile/15E148 Safari/604.1', 5, 'ipad', 'edge'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/140.0 Mobile/15E148 Safari/605.1.15', 5, 'iphone', 'firefox'],
    [`Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ${CHROME}`, 10, 'chromebook', 'chrome'],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Edg/143.0.0.0`, 0, 'windows', 'edge'],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} OPR/120.0.0.0`, 0, 'windows', 'other'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0', 0, 'windows', 'firefox'],
    [`Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 5, 'android', 'samsung'],
    [`Mozilla/5.0 (X11; Linux x86_64) ${CHROME}`, 0, 'linux', 'chrome'],
    [`Mozilla/5.0 (X11; Linux x86_64) ${CHROME}`, 5, 'android', 'chrome'],
    ['something new', 0, 'other', 'other'],
  ])('%s (%i touch points)', (userAgent, maxTouchPoints, deviceType, browser) => {
    expect(deviceKind({ userAgent, maxTouchPoints })).toEqual({ deviceType, browser });
  });
  it('answers without a browser', () => expect(deviceKind({})).toEqual({ deviceType: 'other', browser: 'other' }));
});
