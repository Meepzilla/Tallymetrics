// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));

import { saveFile, saveTextFile } from '../save-file';

// A backup must only be reported saved when it is known to be: these cover each way a tablet's share can end.
const share = vi.fn();
let click: ReturnType<typeof vi.spyOn>;

function device({ touch, active }: { touch: boolean; active?: boolean }) {
  vi.stubGlobal('matchMedia', () => ({ matches: touch }));
  Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'userActivation', { value: active === undefined ? undefined : { isActive: active }, configurable: true });
}
const refused = () => Object.assign(new Error('not allowed'), { name: 'NotAllowedError' });
const save = () => saveFile('b.json', '{}', 'application/json', { askForTap: true });

beforeEach(() => {
  share.mockReset();
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); click.mockRestore(); });

describe('saveFile outcomes', () => {
  it('is saved once the share sheet finishes, and cancelled when it is closed', async () => {
    device({ touch: true, active: true });
    share.mockResolvedValueOnce(undefined);
    expect(await save()).toBe('saved');
    share.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'AbortError' }));
    expect(await save()).toBe('cancelled');
    expect(click).not.toHaveBeenCalled();
  });

  it('asks for a new tap, without downloading, when the tap is too old', async () => {
    device({ touch: true, active: false });
    expect(await save()).toBe('needs-tap');
    expect(share).not.toHaveBeenCalled();
    device({ touch: true });
    share.mockRejectedValueOnce(refused());
    expect(await save()).toBe('needs-tap');
    expect(click).not.toHaveBeenCalled();
  });

  it('never calls a tablet download saved', async () => {
    device({ touch: true, active: true });
    share.mockRejectedValueOnce(refused());
    expect(await save()).toBe('unconfirmed');
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('downloads on a computer', async () => {
    device({ touch: false });
    expect(await save()).toBe('saved');
    expect(share).not.toHaveBeenCalled();
  });

  it('leaves other exports as they were: a refused share downloads', async () => {
    device({ touch: true, active: false });
    share.mockRejectedValueOnce(refused());
    expect(await saveTextFile('a.csv', 'x', 'text/csv')).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
  });
});
