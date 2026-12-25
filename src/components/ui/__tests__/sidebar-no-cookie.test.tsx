// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { SidebarProvider, useSidebar } from '../sidebar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The Privacy Notice says the app sets no cookies.
describe('sidebar', () => {
  let root: Root | undefined;
  afterEach(() => { act(() => root?.unmount()); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('opens and closes without setting a cookie', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const setCookie = vi.spyOn(Document.prototype, 'cookie', 'set');
    function Toggle() {
      const { state, toggleSidebar } = useSidebar();
      return <button onClick={toggleSidebar}>{state}</button>;
    }
    const host = document.createElement('div');
    root = createRoot(host);
    act(() => root!.render(<SidebarProvider><Toggle /></SidebarProvider>));
    const button = host.querySelector('button')!;
    expect(button.textContent).toBe('expanded');
    act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(button.textContent).toBe('collapsed');
    expect(setCookie).not.toHaveBeenCalled();
  });
});
