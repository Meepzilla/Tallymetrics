'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { flushWrites } from '@/lib/secure-store';
import {
  applyWaitingUpdate,
  reloadFromUpdateNotice,
  resetAppFiles,
} from '@/lib/service-worker-update';

type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'up-to-date'
  | 'offline'
  | 'other-tabs'
  | 'error';

function isSupported(): boolean {
  if (process.env.NEXT_PUBLIC_STATIC_EXPORT !== 'true') return false;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if ((window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) {
    return false;
  }
  return 'serviceWorker' in navigator;
}

/**
 * Compact update check and safe app-file refresh control displayed beside the version info in Settings.
 * Only renders for static web builds where a service worker is available.
 */
export default function AppUpdateControl({ compact = false }: { compact?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [message, setMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const cleanupWorkerRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  const clearWorkerListener = useCallback(() => {
    cleanupWorkerRef.current?.();
    cleanupWorkerRef.current = null;
  }, []);

  const watchInstalling = useCallback((worker: ServiceWorker) => {
    clearWorkerListener();
    if (worker.state === 'installed') {
      setStatus('ready');
      setMessage('A new version is ready.');
      return;
    }
    if (worker.state === 'redundant') {
      setStatus('error');
      setMessage('Update download did not finish.');
      return;
    }
    setStatus('downloading');
    setMessage('Downloading update…');
    const onStateChange = () => {
      if (!mountedRef.current) return;
      if (worker.state === 'installed') {
        clearWorkerListener();
        setStatus('ready');
        setMessage('A new version is ready.');
      } else if (worker.state === 'redundant') {
        clearWorkerListener();
        setStatus('error');
        setMessage('Update download did not finish.');
      }
    };
    worker.addEventListener('statechange', onStateChange);
    cleanupWorkerRef.current = () => worker.removeEventListener('statechange', onStateChange);
  }, [clearWorkerListener]);

  useEffect(() => {
    mountedRef.current = true;
    const ok = isSupported();
    setSupported(ok);
    if (!ok) return;

    navigator.serviceWorker.getRegistration()
      .then((reg) => {
        if (!mountedRef.current || !reg) return;
        registrationRef.current = reg;
        if (reg.waiting) {
          setStatus('ready');
          setMessage('A new version is ready.');
        } else if (reg.installing) {
          watchInstalling(reg.installing);
        }
      })
      .catch(() => {});

    return () => {
      mountedRef.current = false;
      clearWorkerListener();
    };
  }, [clearWorkerListener, watchInstalling]);

  const checkForUpdates = async () => {
    if (navigator.onLine === false) {
      setStatus('offline');
      setMessage("You're offline. Connect to check for updates.");
      return;
    }

    setStatus('checking');
    setMessage('Checking for updates…');
    try {
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      }
      registrationRef.current = reg;
      await reg.update();
      if (!mountedRef.current) return;
      if (reg.waiting) {
        setStatus('ready');
        setMessage('A new version is ready.');
      } else if (reg.installing) {
        watchInstalling(reg.installing);
      } else {
        setStatus('up-to-date');
        setMessage('You are on the latest version downloaded on this device.');
      }
    } catch {
      if (!mountedRef.current) return;
      setStatus('error');
      setMessage('Could not check for updates right now.');
    }
  };

  const applyUpdate = async (onlyIfAlone: boolean) => {
    const reg = registrationRef.current ?? (await navigator.serviceWorker.getRegistration());
    if (!reg) return;
    registrationRef.current = reg;
    return applyWaitingUpdate({
      container: navigator.serviceWorker,
      registration: reg,
      flush: flushWrites,
      reload: () => window.location.reload(),
      onlyIfAlone,
    });
  };

  const handleReloadToUpdate = async () => {
    setBusy(true);
    try {
      await reloadFromUpdateNotice({
        applyUpdate: (onlyIfAlone) => applyUpdate(onlyIfAlone).then((res) => res ?? 'failed'),
        onOtherTabsOpen: () => {
          if (!mountedRef.current) return;
          setStatus('other-tabs');
          setMessage('Tallymetrics is open in another tab. Close it first, or update all open tabs.');
        },
        onFailed: () => {
          if (!mountedRef.current) return;
          setStatus('error');
          setMessage('Could not start the update just now.');
        },
      });
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleUpdateAllTabs = async () => {
    setBusy(true);
    try {
      await applyUpdate(false);
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleRefreshAppFiles = async () => {
    if (navigator.onLine === false) {
      setStatus('offline');
      setMessage("You're offline. Connect to re-download app files.");
      return;
    }
    setBusy(true);
    setMessage('Re-downloading app files…');
    await resetAppFiles({ flush: flushWrites });
  };

  if (!supported) return null;

  const isChecking = status === 'checking' || status === 'downloading';

  return (
    <div className={compact ? 'mt-2 flex flex-col items-center gap-1.5 text-center' : 'mt-2 space-y-1.5'}>
      <div className={compact ? 'flex flex-wrap items-center justify-center gap-1.5' : 'flex flex-wrap items-center gap-1.5'}>
        {status === 'ready' ? (
          <Button
            type="button"
            variant="default"
            size="sm"
            className="h-7 px-2.5 text-[11px]"
            disabled={busy}
            onClick={() => { void handleReloadToUpdate(); }}
          >
            Reload to update
          </Button>
        ) : status === 'other-tabs' ? (
          <Button
            type="button"
            variant="default"
            size="sm"
            className="h-7 px-2.5 text-[11px]"
            disabled={busy}
            onClick={() => { void handleUpdateAllTabs(); }}
          >
            Update all tabs
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-[11px]"
            disabled={busy || isChecking}
            onClick={() => { void checkForUpdates(); }}
          >
            <RefreshCw className={`mr-1.5 h-3 w-3 ${isChecking ? 'animate-spin' : ''}`} aria-hidden />
            Check for updates
          </Button>
        )}

        {(status === 'up-to-date' || status === 'error') && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
            disabled={busy}
            onClick={() => { void handleRefreshAppFiles(); }}
          >
            Refresh app files
          </Button>
        )}
      </div>

      {message && (
        <p className="text-[11px] leading-snug text-muted-foreground" role="status" aria-live="polite">
          {message}
        </p>
      )}

      {(status === 'up-to-date' || status === 'error') && (
        <p className="text-[10px] leading-snug text-muted-foreground">
          Re-downloads app files only — student data is kept.
        </p>
      )}
    </div>
  );
}
