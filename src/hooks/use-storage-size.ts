'use client';

import { useCallback, useEffect, useState } from 'react';
import * as secureStore from '@/lib/secure-store';
import { estimateStorage, type StorageEstimate } from '@/lib/storage-size';

// How much this origin has stored (IndexedDB + localStorage), from the browser estimate when it
// reports one, else from what the app can count itself. Refreshes when refreshKey changes (the
// caller passes something that changes when the data does, such as the record counts).
//
// The data's own size is approximate: it counts UTF-16 characters (.length), while the browser's estimate counts bytes
// as it stores them (one or two per character, plus overhead). The app-files figure in StorageUsage.tsx is the
// difference of the two, so it is approximate too. An edit that leaves the counts the same isn't re-measured until the
// next change or visit.

function fallbackBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) total += (localStorage.getItem(key)?.length ?? 0) + key.length;
    }
  } catch {
    /* storage unavailable */
  }
  return total + secureStore.getPersistedListBytes();
}

export function useStorageSize(refreshKey: unknown) {
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);

  const refresh = useCallback(async () => {
    setEstimate(await estimateStorage(fallbackBytes));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void estimateStorage(fallbackBytes).then(res => {
      if (!cancelled) setEstimate(res);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return { estimate, refresh };
}
