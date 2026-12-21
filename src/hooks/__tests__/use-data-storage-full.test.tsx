// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

// A save the size check refuses up front (storage full) must leave the same persistent warning (StorageFailureBanner)
// as a write that fails with storage full: before, it only showed a toast, which goes away.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/lib/storage-size', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/storage-size')>()),
  checkSaveFits: async () => ({ fits: false, projectedBytes: 10_000_000, overDataWarn: false }),
}));
const { setItemAsync } = vi.hoisted(() => ({ setItemAsync: vi.fn(async () => {}) }));
vi.mock('@/lib/secure-store', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/secure-store')>()),
  setItemAsync,
}));
const toast = vi.fn();
const toaster = { toast };
vi.mock('@/hooks/use-toast', () => ({ useToast: () => toaster }));
const errorLog = { addErrorLog: () => {} };
vi.mock('@/hooks/use-error-log', () => ({ useErrorLog: () => errorLog }));

import { useDataStorage } from '@/hooks/use-data-storage';
import { getStorageFailure } from '@/lib/storage-failure';

let api: ReturnType<typeof useDataStorage> | null = null;
function Probe() {
  api = useDataStorage('u1');
  return null;
}

beforeEach(() => {
  api = null;
  toast.mockClear();
  setItemAsync.mockClear();
});

describe('useDataStorage save when storage is full', () => {
  it('records a persistent storage-full failure when the size check refuses the save', async () => {
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(<Probe />));
    let ok = true;
    await act(async () => {
      ok = await api!.save(api!.keys.students, [{ id: 's1' }]);
    });
    expect(ok).toBe(false);
    expect(setItemAsync).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(getStorageFailure('save')).toMatchObject({ source: 'save', quota: true });
    await act(async () => root.unmount());
  });
});
