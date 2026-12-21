// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SINGLE_TAB_MODE_KEY,
  acquireSingleTabLock,
  getSingleTabMode,
  setSingleTabMode,
  subscribeSingleTabMode,
  type SingleTabStatus,
} from '../single-tab';

class MockBroadcastChannel {
  static channels = new Map<string, Set<MockBroadcastChannel>>();
  /** When set, messages are queued here instead of delivered, so a test can choose the delivery order. */
  static queue: { deliver: () => void; data: unknown }[] | null = null;
  readonly name: string;
  private listeners = new Set<(e: MessageEvent) => void>();
  private closed = false;

  constructor(name: string) {
    this.name = name;
    let group = MockBroadcastChannel.channels.get(name);
    if (!group) {
      group = new Set();
      MockBroadcastChannel.channels.set(name, group);
    }
    group.add(this);
  }

  addEventListener(type: string, listener: (e: MessageEvent) => void) {
    if (type === 'message') this.listeners.add(listener);
  }

  removeEventListener(type: string, listener: (e: MessageEvent) => void) {
    if (type === 'message') this.listeners.delete(listener);
  }

  postMessage(data: unknown) {
    if (this.closed) return;
    if (MockBroadcastChannel.queue) {
      MockBroadcastChannel.queue.push({ data, deliver: () => this.deliver(data) });
      return;
    }
    this.deliver(data);
  }

  private deliver(data: unknown) {
    const peers = MockBroadcastChannel.channels.get(this.name);
    if (!peers) return;
    for (const peer of [...peers]) {
      if (peer === this || peer.closed) continue;
      for (const listener of [...peer.listeners]) {
        listener({ data } as MessageEvent);
      }
    }
  }

  close() {
    this.closed = true;
    this.listeners.clear();
    MockBroadcastChannel.channels.get(this.name)?.delete(this);
  }
}

function createMockWebLocks() {
  const held = new Set<string>();
  return {
    request: async <T,>(
      name: string,
      options: { ifAvailable?: boolean },
      callback: (lock: { name: string } | null) => T | Promise<T>,
    ): Promise<T> => {
      if (options.ifAvailable && held.has(name)) {
        return callback(null);
      }
      held.add(name);
      try {
        return await callback({ name });
      } finally {
        held.delete(name);
      }
    },
  };
}

const flushMicrotasks = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

const originalBroadcastChannel = globalThis.BroadcastChannel;
const originalLocksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');

function setWebLocks(locks: unknown) {
  Object.defineProperty(navigator, 'locks', {
    value: locks,
    configurable: true,
    writable: true,
  });
}

beforeEach(() => {
  localStorage.clear();
  MockBroadcastChannel.channels.clear();
  MockBroadcastChannel.queue = null;
  (globalThis as unknown as { BroadcastChannel: typeof MockBroadcastChannel }).BroadcastChannel = MockBroadcastChannel;
  setWebLocks(undefined);
});

afterEach(() => {
  MockBroadcastChannel.channels.clear();
  if (originalBroadcastChannel) {
    globalThis.BroadcastChannel = originalBroadcastChannel;
  }
  if (originalLocksDescriptor) {
    Object.defineProperty(navigator, 'locks', originalLocksDescriptor);
  } else {
    delete (navigator as unknown as Record<string, unknown>).locks;
  }
});

describe('single-tab mode preference', () => {
  it('defaults to off and ignores invalid stored values', () => {
    expect(getSingleTabMode()).toBe(false);
    localStorage.setItem(SINGLE_TAB_MODE_KEY, 'not-a-bool');
    expect(getSingleTabMode()).toBe(false);
  });

  it('persists changes and notifies listeners in the same tab and other tabs', () => {
    const listener = vi.fn();
    const unsub = subscribeSingleTabMode(listener);

    expect(setSingleTabMode(true)).toBe(true);
    expect(getSingleTabMode()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    expect(setSingleTabMode(false)).toBe(true);
    expect(getSingleTabMode()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    // Simulated cross-tab storage event
    window.dispatchEvent(new StorageEvent('storage', { key: SINGLE_TAB_MODE_KEY, newValue: 'true' }));
    expect(listener).toHaveBeenCalledTimes(3);

    unsub();
  });
});

describe('acquireSingleTabLock (Web Locks mode)', () => {
  beforeEach(() => {
    setWebLocks(createMockWebLocks());
  });

  it('allows the first tab, blocks the second tab for the same scope, and keeps other scopes independent', async () => {
    const s1: SingleTabStatus[] = [];
    const s2: SingleTabStatus[] = [];
    const sPasscode: SingleTabStatus[] = [];

    const h1 = acquireSingleTabLock('data-entry', s => s1.push(s));
    await flushMicrotasks();
    const h2 = acquireSingleTabLock('data-entry', s => s2.push(s));
    const hPass = acquireSingleTabLock('passcode-settings', s => sPasscode.push(s));
    await flushMicrotasks();

    expect(s1).toEqual(['active']);
    expect(s2).toEqual(['blocked']);
    expect(sPasscode).toEqual(['active']);

    // Closing tab 1 automatically unblocks tab 2.
    h1.dispose();
    await flushMicrotasks();
    expect(s2).toEqual(['blocked', 'active']);

    h2.dispose();
    hPass.dispose();
  });

  it('transfers ownership cleanly on takeOver() so only one tab is active', async () => {
    const s1: SingleTabStatus[] = [];
    const s2: SingleTabStatus[] = [];

    const h1 = acquireSingleTabLock('passcode-settings', s => s1.push(s));
    await flushMicrotasks();
    const h2 = acquireSingleTabLock('passcode-settings', s => s2.push(s));
    await flushMicrotasks();

    expect(s1).toEqual(['active']);
    expect(s2).toEqual(['blocked']);

    h2.takeOver();
    await flushMicrotasks();

    expect(s1).toEqual(['active', 'blocked']);
    expect(s2).toEqual(['blocked', 'active']);

    h1.dispose();
    h2.dispose();
  });

  it('keeps retrying after takeOver() when the old Web Lock is still being released (S1-M4)', async () => {
    // Real browsers release a Web Lock asynchronously, so the 'released' message can arrive
    // before the lock is actually free. Simulate a release that takes ~40ms to finish.
    const held = new Set<string>();
    setWebLocks({
      request: async <T,>(
        name: string,
        options: { ifAvailable?: boolean },
        callback: (lock: { name: string } | null) => T | Promise<T>,
      ): Promise<T> => {
        if (options.ifAvailable && held.has(name)) return callback(null);
        held.add(name);
        try {
          return await callback({ name });
        } finally {
          setTimeout(() => held.delete(name), 40);
        }
      },
    });

    const s1: SingleTabStatus[] = [];
    const s2: SingleTabStatus[] = [];
    const h1 = acquireSingleTabLock('data-entry', s => s1.push(s));
    await flushMicrotasks();
    const h2 = acquireSingleTabLock('data-entry', s => s2.push(s));
    await flushMicrotasks();
    expect(s2).toEqual(['blocked']);

    h2.takeOver();
    await new Promise(resolve => setTimeout(resolve, 400));

    expect(s1).toEqual(['active', 'blocked']);
    expect(s2).toEqual(['blocked', 'active']);

    h1.dispose();
    h2.dispose();
  });

  it('re-acquires the lock when the page is restored from the back/forward cache (S1-M5)', async () => {
    const s1: SingleTabStatus[] = [];
    const s2: SingleTabStatus[] = [];
    const h1 = acquireSingleTabLock('data-entry', s => s1.push(s));
    await flushMicrotasks();
    expect(s1).toEqual(['active']);

    // Navigating away puts the page in the bfcache; coming back restores it with persisted = true.
    window.dispatchEvent(new Event('pagehide'));
    await flushMicrotasks();
    const pageshow = new Event('pageshow');
    Object.defineProperty(pageshow, 'persisted', { value: true });
    window.dispatchEvent(pageshow);
    await flushMicrotasks();

    // The restored tab must hold the lock again, so a new tab is blocked.
    const h2 = acquireSingleTabLock('data-entry', s => s2.push(s));
    await flushMicrotasks();
    expect(s1).toEqual(['active']);
    expect(s2).toEqual(['blocked']);

    h1.dispose();
    h2.dispose();
  });

  it('falls back to the localStorage lease when navigator.locks.request() rejects (S1-M7)', async () => {
    setWebLocks({ request: () => Promise.reject(new DOMException('Not allowed', 'SecurityError')) });

    const s1: SingleTabStatus[] = [];
    const s2: SingleTabStatus[] = [];
    const h1 = acquireSingleTabLock('data-entry', s => s1.push(s));
    await flushMicrotasks();
    const h2 = acquireSingleTabLock('data-entry', s => s2.push(s));
    await flushMicrotasks();

    expect(s1).toEqual(['active']);
    expect(s2).toEqual(['blocked']);

    h1.dispose();
    h2.dispose();
  });

  it('blocks a tab whose Web Locks requests fail while another tab holds the Web Lock (S1-M7)', async () => {
    const working = createMockWebLocks();
    let fail = false;
    setWebLocks({
      request: (...args: Parameters<typeof working.request>) =>
        fail ? Promise.reject(new DOMException('Not allowed', 'SecurityError')) : working.request(...args),
    });
    // Give the racing lease-mode tab the lowest ID, so it would win a lease-only tie-break.
    vi.spyOn(crypto, 'randomUUID')
      .mockReturnValueOnce('00000000-0000-4000-8000-00000000000b')
      .mockReturnValueOnce('00000000-0000-4000-8000-00000000000c')
      .mockReturnValueOnce('00000000-0000-4000-8000-00000000000a');

    const sWeb: SingleTabStatus[] = [];
    const sLease: SingleTabStatus[] = [];
    const sRace: SingleTabStatus[] = [];
    const hWeb = acquireSingleTabLock('data-entry', s => sWeb.push(s));
    await flushMicrotasks();
    fail = true;
    // The Web Lock owner also writes the lease, so the lease-mode tab sees the scope is taken.
    const hLease = acquireSingleTabLock('data-entry', s => sLease.push(s));
    await flushMicrotasks();
    expect(sWeb).toEqual(['active']);
    expect(sLease).toEqual(['blocked']);

    // Even if a lease-mode tab misses the lease, the Web Lock owner's 'held' reply makes it yield.
    for (const k of Object.keys(localStorage)) if (k.includes('single_tab_lease_')) localStorage.removeItem(k);
    const hRace = acquireSingleTabLock('data-entry', s => sRace.push(s));
    await flushMicrotasks();
    expect(sRace).toEqual(['active', 'blocked']);
    expect(sWeb).toEqual(['active']);

    hWeb.dispose();
    hLease.dispose();
    hRace.dispose();
    vi.restoreAllMocks();
  });
});

describe('acquireSingleTabLock (localStorage lease fallback when Web Locks is unavailable)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const ID_A = '00000000-0000-4000-8000-00000000000a';
  const ID_B = '00000000-0000-4000-8000-00000000000b';
  const ID_C = '00000000-0000-4000-8000-00000000000c';
  const leaseOwner = () => {
    const key = Object.keys(localStorage).find(k => k.includes('single_tab_lease_data-entry'));
    return key ? (JSON.parse(localStorage.getItem(key)!) as { tabId: string }).tabId : null;
  };
  const clearLease = () => {
    for (const k of Object.keys(localStorage)) if (k.includes('single_tab_lease_')) localStorage.removeItem(k);
  };

  // Both racing tabs find the lease free, both go 'active', and both post a 'claim' before either
  // handles the other's. Try every delivery order and both ID orders (S1-M8).
  for (const firstIsLower of [true, false]) {
    for (const claimOrder of [[0, 1], [1, 0]] as const) {
      it(`resolves a same-tick race to the lower ID and keeps its lease (first tab ${firstIsLower ? 'lower' : 'higher'}, claims delivered ${claimOrder.join(',')}) (S1-M8)`, async () => {
        vi.spyOn(crypto, 'randomUUID')
          .mockReturnValueOnce(firstIsLower ? ID_A : ID_B)
          .mockReturnValueOnce(firstIsLower ? ID_B : ID_A)
          .mockReturnValueOnce(ID_C);

        const queue: { deliver: () => void; data: unknown }[] = [];
        MockBroadcastChannel.queue = queue;
        const s1: SingleTabStatus[] = [];
        const s2: SingleTabStatus[] = [];
        const h1 = acquireSingleTabLock('data-entry', s => s1.push(s));
        // Tab 2 read the lease before tab 1 wrote it.
        clearLease();
        const h2 = acquireSingleTabLock('data-entry', s => s2.push(s));
        expect(s1).toEqual(['active']);
        expect(s2).toEqual(['active']);

        // Deliver both claims, then everything they cause.
        const claims = queue.splice(0, queue.length);
        expect(claims.map(c => (c.data as { type: string }).type)).toEqual(['claim', 'claim']);
        for (const i of claimOrder) claims[i].deliver();
        MockBroadcastChannel.queue = null;
        for (const m of queue.splice(0, queue.length)) m.deliver();
        await flushMicrotasks();

        const [lower, higher] = firstIsLower ? [s1, s2] : [s2, s1];
        expect(lower).toEqual(['active']);
        expect(higher).toEqual(['active', 'blocked']);
        expect(leaseOwner()).toBe(ID_A);

        const s3: SingleTabStatus[] = [];
        const h3 = acquireSingleTabLock('data-entry', s => s3.push(s));
        await flushMicrotasks();
        expect(s3).toEqual(['blocked']);
        expect(lower).toEqual(['active']);

        h1.dispose();
        h2.dispose();
        h3.dispose();
      });
    }
  }

  it('an owner with a higher ID yields to a claim from a lower ID, so both tabs never stay active', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce(ID_B).mockReturnValueOnce(ID_A);

    const sOwner: SingleTabStatus[] = [];
    const sNew: SingleTabStatus[] = [];
    const hOwner = acquireSingleTabLock('data-entry', s => sOwner.push(s));
    // The new tab finds the lease missing (for example it expired while the owner's timers were throttled).
    clearLease();
    const hNew = acquireSingleTabLock('data-entry', s => sNew.push(s));
    await flushMicrotasks();

    expect(sOwner).toEqual(['active', 'blocked']);
    expect(sNew).toEqual(['active']);
    expect(leaseOwner()).toBe(ID_A);

    hOwner.dispose();
    hNew.dispose();
  });

  it('blocks a second tab, promotes it on dispose, and supports takeOver()', async () => {
    const s1: SingleTabStatus[] = [];
    const s2: SingleTabStatus[] = [];

    const h1 = acquireSingleTabLock('data-entry', s => s1.push(s));
    const h2 = acquireSingleTabLock('data-entry', s => s2.push(s));
    await flushMicrotasks();

    expect(s1).toEqual(['active']);
    expect(s2).toEqual(['blocked']);

    h2.takeOver();
    await flushMicrotasks();

    expect(s1).toEqual(['active', 'blocked']);
    expect(s2).toEqual(['blocked', 'active']);

    // Disposing the new owner promotes tab 1 back.
    h2.dispose();
    await flushMicrotasks();
    expect(s1).toEqual(['active', 'blocked', 'active']);

    h1.dispose();
  });
});
