'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import TopEdgeBar from '@/components/layout/TopEdgeBar';
import LegalPageView, { legalPathOf } from '@/components/legal/LegalPageView';
import PasscodeScreens from './passcode/PasscodeScreens';
import { getAutoLockMinutes, isPasscodeEnabled, isUnlocked, keyStillCurrent, lockNow, PASSCODE_CONFIG_KEY, PASSCODE_ERASED_KEY, removeStoredStudentLinkedPrefs } from '@/lib/secure-store';
import { DATA_CHANGED_CHANNEL, isOwnDataChangedMessage } from '@/lib/data-transaction';
import { needsFirstRunPrompt, needsPasscodeOffer, passcodeGateStatus } from '@/lib/passcode-onboarding';

// With passcode protection on (Settings), the app opens to this lock screen; the student data is decrypted
// only after the passcode is entered. While unlocked, the app locks again after the chosen minutes without use
// (counting time the app was in the background). The data the app shows isn't loaded until it is unlocked.
//
// Passcode protection is the default for new installs: on a fresh install the app asks for a passcode before
// it opens (or an explicit opt-out), and on a device that already has student data it offers it once
// instead. Existing data is never locked behind a passcode (see passcode-onboarding.ts). Repeated wrong
// passcodes lock the screen for a growing time (see attempt-lockout.ts).
//
// The first screen says that continuing means agreeing to the Terms, so the Terms, refund policy and Privacy Notice open
// before the passcode choice, on their own: the app, the student data and the free trial (LicenseBanner) all start below
// this gate, only once it is open. A locked device shows the lock screen on every address, as before.

export const PASSCODE_CHANGE_EVENT = 'tallymetrics-passcode-change';

// PasscodeScreens is imported statically, not lazily: this gate sits above every route error boundary, so a
// lazy chunk that failed to load (offline, or pruned from the service worker cache by a newer version) would
// throw here with no recovery short of a full reload, and the user could not reach passcode entry at all.

type Status = 'checking' | 'locked' | 'open' | 'setup' | 'offer';

const LoadingGate = () => (
  <div className="flex h-full flex-col bg-background" data-loading-screen>
    <TopEdgeBar />
    <div className="flex flex-1 items-center justify-center text-muted-foreground">Loading…</div>
  </div>
);

export default function PasscodeGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('checking');
  const [protectedOn, setProtectedOn] = useState(false);
  // "Remind me later" on the one-time offer dismisses it for this session only (no decision recorded).
  const offerDismissed = useRef(false);
  const pathname = usePathname();
  const legalPath = legalPathOf(pathname);
  // Where Back on a legal page goes: the last other address, whole, so a purchase link keeps its checkout reference.
  const returnTo = useRef<string | null>(null);
  useEffect(() => {
    if (pathname && !legalPathOf(pathname)) returnTo.current = pathname + window.location.search + window.location.hash;
  }, [pathname]);

  useEffect(() => {
    const check = () => {
      const passcodeOn = isPasscodeEnabled();
      // Student-linked preferences stay out of plain storage while protection is on (copies written before it
      // was turned on, in this tab or another, are removed here).
      if (passcodeOn) removeStoredStudentLinkedPrefs();
      setProtectedOn(passcodeOn);
      setStatus(passcodeGateStatus({
        passcodeOn,
        unlocked: isUnlocked(),
        firstRun: !passcodeOn && needsFirstRunPrompt(),
        offer: !passcodeOn && needsPasscodeOffer(),
        offerPutOff: offerDismissed.current,
      }));
    };
    check();
    const onStorage = (event: StorageEvent) => {
      if (event.key === PASSCODE_ERASED_KEY && event.newValue) {
        // Another tab erased all data on this device: reload immediately so this tab drops in-memory PHI.
        setStatus('checking');
        window.location.reload();
        return;
      }
      if (event.key === PASSCODE_CONFIG_KEY || event.key === null) {
        check();
        // Another tab turned protection off and on again (a new data key): this tab's key no longer opens what is
        // stored, and anything it saved would be lost, so it locks (a reload) and is unlocked with the new passcode.
        void keyStillCurrent().then(current => {
          if (current) return;
          setStatus('checking');
          window.location.reload();
        });
      }
    };
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(DATA_CHANGED_CHANNEL);
        channel.onmessage = (event: MessageEvent) => {
          if (isOwnDataChangedMessage(event.data)) return;
          if ((event.data as { type?: string } | null)?.type === 'data-erased') {
            setStatus('checking');
            window.location.reload();
          }
        };
      }
    } catch {
      /* BroadcastChannel unavailable */
    }
    window.addEventListener(PASSCODE_CHANGE_EVENT, check);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PASSCODE_CHANGE_EVENT, check);
      window.removeEventListener('storage', onStorage);
      try { channel?.close(); } catch { /* ignore */ }
    };
  }, []);

  // Back from a legal page, the keyboard and screen reader start at the passcode screen's heading (the link that was
  // focused is gone, and the screen was only hidden, so nothing in it takes focus by itself).
  const showLegal = legalPath !== null && (status === 'setup' || status === 'offer');
  const screensRef = useRef<HTMLDivElement>(null);
  const wasLegal = useRef(false);
  useEffect(() => {
    if (wasLegal.current && !showLegal) screensRef.current?.querySelector('h1')?.focus();
    wasLegal.current = showLegal;
  }, [showLegal]);

  // Auto-lock after inactivity.
  const lastActive = useRef(Date.now());
  useEffect(() => {
    if (status !== 'open' || !protectedOn) return;
    const touch = () => { lastActive.current = Date.now(); };
    // Hide student data immediately before awaiting flushWrites / SW activation in lockNow().
    const triggerLock = () => {
      setStatus('checking');
      void lockNow();
    };
    // "As soon as the app is put away" (0): lock when the page is hidden (another app opened, the screen
    // turned off), and after 5 minutes without use while it stays open.
    const idleMinutes = () => getAutoLockMinutes() || 5;
    const checkIdle = () => {
      if (Date.now() - lastActive.current > idleMinutes() * 60_000) triggerLock();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && getAutoLockMinutes() === 0) triggerLock();
      else checkIdle();
    };
    // The first tap or key after the limit has passed (after the computer slept, or between two checks) locks the app
    // instead of counting as activity.
    const onActivity = () => {
      if (Date.now() - lastActive.current > idleMinutes() * 60_000) triggerLock();
      else touch();
    };
    touch();
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity);
    document.addEventListener('visibilitychange', onVisibility);
    const timer = setInterval(checkIdle, 30_000);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(timer);
    };
  }, [status, protectedOn]);

  if (status === 'open') return <>{children}</>;
  if (status === 'checking') return <LoadingGate />;

  return (
    <>
      {/* Hidden, not removed, while a legal page is read, so a passcode already typed is still there on the way back. */}
      <div ref={screensRef} className={showLegal ? 'hidden' : 'contents'}>
        <PasscodeScreens
          mode={status}
          onDone={() => { window.dispatchEvent(new Event(PASSCODE_CHANGE_EVENT)); setStatus('open'); }}
          onLater={() => { offerDismissed.current = true; setStatus('open'); }}
          onUnlocked={() => setStatus('open')}
        />
      </div>
      {showLegal && <LegalPageView path={legalPath} returnTo={returnTo.current} />}
    </>
  );
}
