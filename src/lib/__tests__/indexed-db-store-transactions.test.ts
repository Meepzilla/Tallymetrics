import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyDatabase, putRecords, replaceStoreRecords } from '../indexed-db-store';

// The real-IndexedDB path of the wrapper (not the in-memory fallback), run against a small fake of the IndexedDB API:
// node has no indexedDB. Each request completes on a later task, as in a browser, and a transaction completes once
// its last request has, or aborts when a request fails. The log records when requests are issued and complete, so a
// test can tell whether a transaction's requests were all queued at once.

type Row = Record<string, unknown>;

interface FakeOptions {
  /** A put of this row key fails (e.g. storage full), aborting its transaction. */
  failPutKey?: string;
}

function fakeIndexedDb(options: FakeOptions = {}) {
  const databases = new Map<string, Map<string, Map<string, Row>>>();
  const log: string[] = [];

  function database(name: string) {
    let db = databases.get(name);
    if (!db) {
      db = new Map();
      databases.set(name, db);
    }
    return db;
  }

  function openDatabase(name: string) {
    const stores = database(name);
    const store = (storeName: string) => {
      let rows = stores.get(storeName);
      if (!rows) {
        rows = new Map();
        stores.set(storeName, rows);
      }
      return rows;
    };
    return {
      objectStoreNames: { contains: (storeName: string) => stores.has(storeName) },
      createObjectStore: (storeName: string) => store(storeName),
      close: () => {},
      transaction: () => {
        let pending = 0;
        let finished = false;
        const tx: Record<string, unknown> & { error: unknown } = { error: null };
        const finish = (kind: 'complete' | 'abort') => {
          if (finished) return;
          finished = true;
          setTimeout(() => {
            log.push(`tx ${kind}`);
            const handler = tx[kind === 'complete' ? 'oncomplete' : 'onabort'] as (() => void) | undefined;
            handler?.();
          });
        };
        const request = (label: string, run: () => unknown, fail = false) => {
          pending++;
          log.push(`issue ${label}`);
          const req: Record<string, unknown> = {};
          setTimeout(() => {
            pending--;
            if (finished) return;
            if (fail) {
              log.push(`error ${label}`);
              req.error = tx.error = new DOMException('Storage is full', 'QuotaExceededError');
              (req.onerror as (() => void) | undefined)?.();
              finish('abort');
              return;
            }
            req.result = run();
            log.push(`done ${label}`);
            (req.onsuccess as (() => void) | undefined)?.();
            // A transaction commits once nothing is left pending after the success handlers (and their microtasks).
            setTimeout(() => {
              if (pending === 0) finish('complete');
            });
          });
          return req;
        };
        tx.objectStore = (storeName: string) => {
          const rows = store(storeName);
          const keyOf = (row: Row) => String(row.k ?? row.key);
          return {
            put: (row: Row) => request(`put ${storeName}/${keyOf(row)}`, () => void rows.set(keyOf(row), row), keyOf(row) === options.failPutKey),
            delete: (key: string) => request(`delete ${storeName}/${key}`, () => void rows.delete(key)),
            clear: () => request(`clear ${storeName}`, () => void rows.clear()),
            getAll: () => request(`getAll ${storeName}`, () => [...rows.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, row]) => row)),
            count: () => request(`count ${storeName}`, () => rows.size),
            get: (key: string) => request(`get ${storeName}/${key}`, () => rows.get(key)),
          };
        };
        return tx;
      },
    };
  }

  const indexedDB = {
    open: (name: string) => {
      const req: Record<string, unknown> = {};
      setTimeout(() => {
        const isNew = !databases.has(name);
        req.result = openDatabase(name);
        if (isNew) (req.onupgradeneeded as ((event: unknown) => void) | undefined)?.({ oldVersion: 0 });
        (req.onsuccess as (() => void) | undefined)?.();
      });
      return req;
    },
  };
  return { indexedDB, log, databases };
}

const unhandled: unknown[] = [];
const onUnhandled = (reason: unknown) => void unhandled.push(reason);
const realIndexedDb = (globalThis as { indexedDB?: unknown }).indexedDB;

beforeEach(() => {
  unhandled.length = 0;
  process.on('unhandledRejection', onUnhandled);
});

afterEach(() => {
  process.off('unhandledRejection', onUnhandled);
  (globalThis as { indexedDB?: unknown }).indexedDB = realIndexedDb;
});

const settle = () => new Promise(resolve => setTimeout(resolve, 20));

describe('indexed-db-store transactions (real IndexedDB path)', () => {
  it('a failed write rejects its caller without also leaving an unhandled rejection from the aborted transaction', async () => {
    const fake = fakeIndexedDb({ failPutKey: 's2' });
    (globalThis as { indexedDB?: unknown }).indexedDB = fake.indexedDB;
    await expect(
      putRecords('students', [
        { k: 's1', v: 'one', o: 0 },
        { k: 's2', v: 'two', o: 1 },
      ]),
    ).rejects.toThrow('Storage is full');
    // The transaction's abort arrives after the request's error; give it time to land.
    await settle();
    expect(fake.log).toContain('tx abort');
    expect(unhandled).toEqual([]);
  });

  it('replaceStoreRecords queues the clear and every put at once, in the same turn', async () => {
    const fake = fakeIndexedDb();
    (globalThis as { indexedDB?: unknown }).indexedDB = fake.indexedDB;
    await replaceStoreRecords('sessions', [
      { k: 'x1', v: 'one', o: 0 },
      { k: 'x2', v: 'two', o: 1 },
    ]);
    const firstDone = fake.log.findIndex(line => line.startsWith('done'));
    expect(fake.log.slice(0, firstDone)).toEqual(['issue clear sessions', 'issue put sessions/x1', 'issue put sessions/x2']);
    expect(fake.log).toContain('tx complete');
    expect([...fake.databases.get('tallymetrics')!.get('sessions')!.keys()]).toEqual(['x1', 'x2']);
  });

  it('copyDatabase reads every store of the source in one go, not one request after another', async () => {
    const fake = fakeIndexedDb();
    (globalThis as { indexedDB?: unknown }).indexedDB = fake.indexedDB;
    await putRecords('students', [{ k: 's1', v: 'one', o: 0 }]);
    fake.log.length = 0;
    await copyDatabase('tallymetrics', 'copy');
    const firstDone = fake.log.findIndex(line => line.startsWith('done'));
    expect(fake.log.slice(0, firstDone)).toEqual([
      'issue getAll students',
      'issue getAll goalTemplates',
      'issue getAll sessions',
      'issue getAll meta',
    ]);
    expect([...fake.databases.get('copy')!.get('students')!.keys()]).toEqual(['s1']);
    expect(unhandled).toEqual([]);
  });
});
