// Opt-in "one tab at a time" lock for screens that should not be edited in two browser tabs at once
// (Data Entry and Passcode Protection settings). Off by default so it can be tested before being
// turned on for everyone.
//
// How locking works:
// - When the browser supports Web Locks (navigator.locks), each screen holds an exclusive lock
//   (`tallymetrics_single_tab:<scope>`). If the owning tab crashes or closes abruptly, the browser
//   releases the lock immediately — no stale lock is ever left behind.
// - A BroadcastChannel coordinates instant release notifications, "Use this tab instead" takeovers,
//   and live propagation when the setting is toggled in Settings.
// - When navigator.locks is unavailable (older WebViews or jsdom tests without Web Locks), a
//   localStorage lease with a heartbeat + BroadcastChannel fallback provides the same behavior.

import { KEY_PREFIX } from './storage-names';

export type SingleTabScope = 'data-entry' | 'passcode-settings';
export type SingleTabStatus = 'checking' | 'active' | 'blocked';

export const SINGLE_TAB_MODE_KEY = `${KEY_PREFIX}single_tab_mode`;
export const SINGLE_TAB_MODE_EVENT = 'tallymetrics-single-tab-mode';
const CHANNEL_NAME = `${KEY_PREFIX}single_tab_v1`;
const LEASE_PREFIX = `${KEY_PREFIX}single_tab_lease_`;
const LEASE_TTL_MS = 10_000;
const LEASE_HEARTBEAT_MS = 3_000;

type TabMessage =
  | { type: 'setting-changed'; enabled: boolean; senderId: string }
  | { type: 'released'; scope: SingleTabScope; tabId: string }
  | { type: 'takeover'; scope: SingleTabScope; tabId: string }
  | { type: 'claim'; scope: SingleTabScope; tabId: string }
  // `webLock` is set when the owner holds a real Web Lock; a lease-mode tab always yields to it.
  | { type: 'held'; scope: SingleTabScope; ownerId: string; webLock?: boolean };

let nextLocalId = 1;
const createTabId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch { /* fall back */ }
  return `tab-${Date.now()}-${nextLocalId++}`;
};

const WINDOW_ID = createTabId();

/** Whether the opt-in "one tab at a time" setting is enabled on this device (off by default). */
export function getSingleTabMode(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SINGLE_TAB_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Saves the device-local "one tab at a time" setting and notifies this tab and other open tabs. */
export function setSingleTabMode(enabled: boolean): boolean {
  let saved = true;
  try {
    localStorage.setItem(SINGLE_TAB_MODE_KEY, enabled ? 'true' : 'false');
  } catch {
    saved = false;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SINGLE_TAB_MODE_EVENT));
  }
  postChannelMessage({ type: 'setting-changed', enabled, senderId: WINDOW_ID });
  return saved;
}

function openChannel(): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  } catch {
    return null;
  }
}

function postChannelMessage(message: TabMessage): void {
  const ch = openChannel();
  if (!ch) return;
  try {
    ch.postMessage(message);
  } catch { /* ignore */ }
  try {
    ch.close();
  } catch { /* ignore */ }
}

/** Subscribes to changes to the "one tab at a time" setting (same tab or another tab). */
export function subscribeSingleTabMode(listener: () => void): () => void {
  const onSameTab = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (e.key === SINGLE_TAB_MODE_KEY || e.key === null) listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(SINGLE_TAB_MODE_EVENT, onSameTab);
    window.addEventListener('storage', onStorage);
  }
  const ch = openChannel();
  const onMessage = (e: MessageEvent<TabMessage>) => {
    if (e.data?.type === 'setting-changed' && e.data.senderId !== WINDOW_ID) listener();
  };
  ch?.addEventListener('message', onMessage);
  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(SINGLE_TAB_MODE_EVENT, onSameTab);
      window.removeEventListener('storage', onStorage);
    }
    ch?.removeEventListener('message', onMessage);
    try { ch?.close(); } catch { /* ignore */ }
  };
}

interface LeaseRecord {
  tabId: string;
  expiresAt: number;
}

function readLease(scope: SingleTabScope): LeaseRecord | null {
  try {
    const raw = localStorage.getItem(`${LEASE_PREFIX}${scope}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LeaseRecord>;
    if (typeof parsed.tabId === 'string' && typeof parsed.expiresAt === 'number') {
      return { tabId: parsed.tabId, expiresAt: parsed.expiresAt };
    }
    return null;
  } catch {
    return null;
  }
}

function writeLease(scope: SingleTabScope, tabId: string, now: number): void {
  try {
    localStorage.setItem(`${LEASE_PREFIX}${scope}`, JSON.stringify({ tabId, expiresAt: now + LEASE_TTL_MS }));
  } catch { /* ignore */ }
}

function clearLeaseIfOwned(scope: SingleTabScope, tabId: string): void {
  const current = readLease(scope);
  if (current && current.tabId === tabId) {
    try { localStorage.removeItem(`${LEASE_PREFIX}${scope}`); } catch { /* ignore */ }
  }
}

function hasWebLocks(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function';
}

export interface SingleTabHandle {
  /** Ask the currently owning tab to yield so this tab can take over. */
  takeOver: () => void;
  /** Release the lock (if held) and stop listening. */
  dispose: () => void;
}

/**
 * Claims exclusive ownership of `scope` for this tab, reporting status transitions via `onStatus`.
 * - If another tab already holds `scope`, reports `'blocked'` and automatically promotes to
 *   `'active'` if the other tab closes/releases.
 * - Calling `takeOver()` asks the owning tab to yield; the owning tab releases its lock and
 *   transitions to `'blocked'`, and this tab acquires the lock and transitions to `'active'`.
 */
export function acquireSingleTabLock(
  scope: SingleTabScope,
  onStatus: (status: SingleTabStatus) => void,
): SingleTabHandle {
  const tabId = createTabId();
  const lockName = `${KEY_PREFIX}single_tab:${scope}`;
  const ch = openChannel();
  let disposed = false;
  let status: SingleTabStatus = 'checking';
  let owned = false;
  let releaseWebLock: (() => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let trying = false;
  // Set when navigator.locks exists but refuses requests (e.g. a sandboxed frame), so this tab
  // uses the localStorage lease instead of running with no lock at all.
  let webLocksFailed = false;
  const usingWebLocks = () => !webLocksFailed && hasWebLocks();

  const setStatus = (next: SingleTabStatus) => {
    if (disposed || status === next) return;
    status = next;
    onStatus(next);
  };

  const stopHeartbeat = () => {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const stopRetry = () => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  };

  const scheduleRetry = (delayMs: number) => {
    if (retryTimer !== null) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!disposed && status !== 'active') tryAcquire();
    }, delayMs);
  };

  // Keep this tab's lease fresh while it owns the scope. Web Locks owners write it too, so a tab whose
  // Web Locks requests fail (and so uses the lease) still sees that the scope is taken.
  const startHeartbeat = () => {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      if (disposed || !owned) return;
      writeLease(scope, tabId, Date.now());
    }, LEASE_HEARTBEAT_MS);
  };

  // Lease-mode tie-break loss: stop owning and leave the winner's lease in storage. Never clear the
  // key here; this tab's own lease may be the current value, and deleting it would let a third tab in.
  const yieldTo = (winnerId: string) => {
    stopHeartbeat();
    owned = false;
    writeLease(scope, winnerId, Date.now());
    setStatus('blocked');
  };

  const notifyReleased = () => {
    const send = () => {
      try { postChannelMessage({ type: 'released', scope, tabId }); } catch { /* ignore */ }
    };
    // Yield one microtask so a resolved Web Lock promise finishes releasing the lock before another tab retries.
    if (typeof queueMicrotask === 'function') queueMicrotask(send);
    else Promise.resolve().then(send);
  };

  const releaseOwned = (notify: boolean) => {
    stopHeartbeat();
    const wasOwned = owned || releaseWebLock !== null;
    owned = false;
    if (releaseWebLock) {
      const done = releaseWebLock;
      releaseWebLock = null;
      done();
    }
    clearLeaseIfOwned(scope, tabId);
    if (notify && wasOwned) {
      notifyReleased();
    }
  };

  const tryAcquire = () => {
    if (disposed || owned || trying) return;
    trying = true;

    if (usingWebLocks()) {
      void navigator.locks.request(lockName, { ifAvailable: true }, (lock) => {
        trying = false;
        if (disposed) return;
        if (!lock) {
          setStatus('blocked');
          return;
        }
        return new Promise<void>((resolve) => {
          owned = true;
          releaseWebLock = resolve;
          writeLease(scope, tabId, Date.now());
          startHeartbeat();
          // Only cancel a pending retry once the lock is really ours.
          stopRetry();
          setStatus('active');
        });
      }).catch(() => {
        trying = false;
        if (disposed || owned) return;
        // Web Locks refused the request: use the localStorage lease rather than going active unprotected.
        webLocksFailed = true;
        tryAcquire();
      });
      return;
    }

    // Fallback without Web Locks: localStorage lease + BroadcastChannel.
    trying = false;
    const now = Date.now();
    const existing = readLease(scope);
    if (existing && existing.tabId !== tabId && existing.expiresAt > now) {
      setStatus('blocked');
      return;
    }
    owned = true;
    writeLease(scope, tabId, now);
    stopRetry();
    setStatus('active');
    startHeartbeat();
    try { ch?.postMessage({ type: 'claim', scope, tabId } satisfies TabMessage); } catch { /* ignore */ }
  };

  const onMessage = (e: MessageEvent<TabMessage>) => {
    if (disposed) return;
    const msg = e.data;
    if (!msg || !('scope' in msg) || msg.scope !== scope) return;

    if (msg.type === 'takeover' && msg.tabId !== tabId) {
      if (owned || releaseWebLock !== null) {
        releaseOwned(true);
        setStatus('blocked');
      }
      return;
    }

    if (msg.type === 'released' && msg.tabId !== tabId) {
      if (status === 'blocked') {
        tryAcquire();
        // The other tab's Web Lock may still be releasing when this message arrives, so the attempt
        // above can find it busy. Keep a short retry queued; it is cancelled once we acquire.
        scheduleRetry(150);
      }
      return;
    }

    // Lease-mode races: two tabs can both find the lease free and both go 'active'. Each sends a
    // 'claim'; the lower tab ID wins, and the lease left in storage is always the winner's, whatever
    // order the messages arrive in. A Web Lock owner always wins against a lease-mode tab.
    if (msg.type === 'claim' && msg.tabId !== tabId && owned) {
      const webLock = releaseWebLock !== null;
      if (!webLock && msg.tabId < tabId) {
        yieldTo(msg.tabId);
        return;
      }
      // The claiming tab has just overwritten our lease; write it back before replying.
      writeLease(scope, tabId, Date.now());
      try { ch?.postMessage({ type: 'held', scope, ownerId: tabId, webLock } satisfies TabMessage); } catch { /* ignore */ }
      return;
    }

    if (msg.type === 'held' && msg.ownerId !== tabId && owned && releaseWebLock === null) {
      if (msg.webLock || msg.ownerId < tabId) {
        yieldTo(msg.ownerId);
      } else {
        // We win; the other tab yields when it handles our 'claim'. Make sure the lease is ours.
        writeLease(scope, tabId, Date.now());
      }
    }
  };

  ch?.addEventListener('message', onMessage);

  const onPageHide = () => {
    releaseOwned(true);
  };
  // A page restored from the back/forward cache released its lock on pagehide but still shows
  // 'active', so claim the lock again (or switch to 'blocked' if another tab took it meanwhile).
  const onPageShow = (e: PageTransitionEvent) => {
    if (e.persisted) tryAcquire();
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && status === 'blocked') {
      tryAcquire();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  tryAcquire();

  return {
    takeOver: () => {
      if (disposed || status === 'active') return;
      try { ch?.postMessage({ type: 'takeover', scope, tabId } satisfies TabMessage); } catch { /* ignore */ }
      // Retry shortly in case the previous tab already closed without sending a 'released' message
      // (or in fallback mode where a lease just expired).
      stopRetry();
      scheduleRetry(150);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      stopRetry();
      ch?.removeEventListener('message', onMessage);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', onPageHide);
        window.removeEventListener('pageshow', onPageShow);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      releaseOwned(true);
      try { ch?.close(); } catch { /* ignore */ }
    },
  };
}
