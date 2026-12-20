// The license database schema: worker/licensing/schema.sql and the migrations, run in memory (node:sqlite) and checked
// against the app's plan list and the statements the license server runs. Catches the repo schema and the code (or the
// live database) drifting apart.
import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { LICENSE_PLANS } from '../../src/lib/licensing/token';
import { D1LicenseStore, type LicenseRecord } from '../licensing/store';

const dir = path.resolve(import.meta.dirname, '../licensing');
const read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
const fresh = () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(read('schema.sql'));
  return db;
};

// This branch's schema.sql is the STAGING schema: production's plus the district hierarchy (org_id, district_member and
// the organization tables). The migration is a production file, so its tests run on the production part: schema.sql with
// that hierarchy cut out. Each cut is asserted, so this can't quietly stop cutting.
const cut = (sql: string, from: string | RegExp, to = '') => {
  const next = sql.replace(from, to);
  if (next === sql) throw new Error(`schema.sql no longer has what the production cut looks for: ${String(from)}`);
  return next;
};
let PROD_SQL = read('schema.sql');
PROD_SQL = PROD_SQL.slice(0, PROD_SQL.indexOf('-- District organizations'));
PROD_SQL = cut(PROD_SQL, /,\n  -- The district organization[^\n]*\n[^\n]*\n  org_id TEXT\n/, '\n');
PROD_SQL = cut(PROD_SQL, /CREATE INDEX IF NOT EXISTS idx_licenses_org[^\n]*\n\n/);
PROD_SQL = cut(PROD_SQL, ", 'developer', 'district_member'))", ", 'developer'))");
const freshProd = () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(PROD_SQL);
  return db;
};

// The schema before 0001-plan-list.sql: the live production database as it was.
const OLD_PLAN_LIST = cut(PROD_SQL,
  "CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'site', 'developer'))",
  "CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'school', 'site', 'developer'))",
);

const COLUMNS = [
  'id', 'key_hash', 'plan', 'status', 'expires_at', 'max_devices', 'note', 'stripe_customer_id', 'stripe_subscription_id',
  'stripe_checkout_session_id', 'created_at', 'updated_at', 'email', 'client_reference_id', 'key_ciphertext', 'key_nonce',
  'key_last4', 'key_vault_version', 'org_id',
];
const columns = (db: DatabaseSync) => (db.prepare("SELECT name FROM pragma_table_info('licenses')").all() as { name: string }[]).map(r => r.name);
const insertLicense = (db: DatabaseSync, id: string, plan: string, extra: Record<string, unknown> = {}) => {
  const row = {
    id, key_hash: `hash-${id}`, plan, status: 'active', expires_at: null, max_devices: 5, note: null, stripe_customer_id: null,
    stripe_subscription_id: null, stripe_checkout_session_id: null, created_at: 1, updated_at: 1, ...extra,
  };
  const names = Object.keys(row);
  db.prepare(`INSERT INTO licenses (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`).run(...(Object.values(row) as never[]));
};

describe('schema.sql', () => {
  it('has the expected columns (the production schema, kept in step by hand: see migrations/README.md)', () => {
    expect(columns(fresh())).toEqual(COLUMNS);
  });

  it('accepts exactly the app\'s plans', () => {
    const db = fresh();
    const ddl = (db.prepare("SELECT sql FROM sqlite_master WHERE name = 'licenses'").get() as { sql: string }).sql;
    const inCheck = [...ddl.match(/plan TEXT NOT NULL CHECK \(plan IN \(([^)]*)\)/)![1].matchAll(/'([^']+)'/g)].map(m => m[1]);
    expect([...inCheck].sort()).toEqual([...LICENSE_PLANS].sort());
    for (const plan of LICENSE_PLANS) insertLicense(db, `ok-${plan}`, plan, plan === 'monthly' || plan === 'yearly' ? { expires_at: 5 } : {});
    for (const plan of ['school', 'free', '']) {
      expect(() => insertLicense(db, `bad-${plan}`, plan)).toThrow(/CHECK constraint failed/);
    }
  });

  it('is safe to run again on a database that already has it', () => {
    const db = fresh();
    insertLicense(db, 'a', 'lifetime');
    db.exec(read('schema.sql'));
    expect(db.prepare('SELECT COUNT(*) AS n FROM licenses').get()).toEqual({ n: 1 });
  });

  it('runs every statement the license server uses', () => {
    const db = fresh();
    insertLicense(db, 'a', 'developer');
    // store.ts: the lookups, the insert, the update and the activation claim.
    db.prepare('SELECT * FROM licenses WHERE key_hash = ?').get('hash-a');
    for (const field of ['stripe_customer_id', 'stripe_subscription_id', 'stripe_checkout_session_id']) {
      db.prepare(`SELECT * FROM licenses WHERE ${field} = ?`).get('x');
    }
    db.prepare('UPDATE licenses SET status = ?, expires_at = ?, max_devices = ?, note = ?, updated_at = ? WHERE id = ?').run('revoked', 9, 3, 'n', 2, 'a');
    const claim = db.prepare(
      `INSERT INTO activations (license_id, device_id, app_version, first_seen, last_seen)
       SELECT ?, ?, ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM activations WHERE license_id = ? AND device_id = ?)
          OR (SELECT COUNT(*) FROM activations WHERE license_id = ?) < ?
       ON CONFLICT (license_id, device_id) DO UPDATE SET app_version = excluded.app_version, last_seen = excluded.last_seen`,
    );
    expect(claim.run('a', 'dev-1', '6.0.0', 1, 1, 'a', 'dev-1', 'a', 1).changes).toBe(1);
    expect(claim.run('a', 'dev-2', '6.0.0', 1, 1, 'a', 'dev-2', 'a', 1).changes).toBe(0);
    db.prepare('SELECT device_id FROM activations WHERE license_id = ?').all('a');
    db.prepare('DELETE FROM activations WHERE license_id = ? AND device_id = ?').run('a', 'dev-1');
    db.prepare('INSERT OR IGNORE INTO stripe_events (id, type, received_at) VALUES (?, ?, ?)').run('evt_1', 't', 1);
    db.prepare('SELECT id FROM stripe_events WHERE id = ?').get('evt_1');
  });

  it('deletes a license\'s devices with it', () => {
    const db = fresh();
    insertLicense(db, 'a', 'developer');
    db.prepare('INSERT INTO activations (license_id, device_id, first_seen, last_seen) VALUES (?, ?, 1, 1)').run('a', 'dev-1');
    db.prepare('DELETE FROM licenses WHERE id = ?').run('a');
    expect(db.prepare('SELECT COUNT(*) AS n FROM activations').get()).toEqual({ n: 0 });
  });
});

// A table's definition with comments, quoting and whitespace removed, so a rebuilt table can be compared with schema.sql's.
const normalizedDdl = (db: DatabaseSync, table: string) =>
  (db.prepare("SELECT sql FROM sqlite_master WHERE name = ?").get(table) as { sql: string }).sql
    .replace(/--[^\n]*/g, '').replace(/"/g, '').replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').replace(/ ,/g, ',').trim();

describe('migrations/0001-plan-list.sql', () => {
  const oldDb = () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(OLD_PLAN_LIST);
    return db;
  };

  it('starts from a schema that accepts school, and ends with the same columns as schema.sql and no school', () => {
    const db = oldDb();
    insertLicense(db, 'school-row', 'school');
    db.prepare('DELETE FROM licenses').run();
    db.exec(read('migrations/0001-plan-list.sql'));
    expect(columns(db)).toEqual(columns(freshProd()));
    // The same definition, not just the same column names: constraints, UNIQUEs and defaults survive the rebuild.
    for (const table of ['licenses', 'activations']) expect(normalizedDdl(db, table)).toBe(normalizedDdl(freshProd(), table));
    insertLicense(db, 'dup', 'site', { stripe_subscription_id: 'sub_1', stripe_checkout_session_id: 'cs_1' });
    expect(() => insertLicense(db, 'dup2', 'site', { key_hash: 'hash-dup' })).toThrow(/UNIQUE/);
    expect(() => insertLicense(db, 'dup3', 'site', { stripe_subscription_id: 'sub_1' })).toThrow(/UNIQUE/);
    expect(() => insertLicense(db, 'dup4', 'site', { stripe_checkout_session_id: 'cs_1' })).toThrow(/UNIQUE/);
    expect(() => insertLicense(db, 'badstatus', 'site', { status: 'paused' })).toThrow(/CHECK constraint failed/);
    db.prepare("INSERT INTO licenses (id, key_hash, plan, created_at, updated_at) VALUES ('d', 'hd', 'site', 1, 1)").run();
    expect(db.prepare("SELECT max_devices, status FROM licenses WHERE id = 'd'").get()).toEqual({ max_devices: 5, status: 'active' });
    db.prepare('DELETE FROM licenses').run();
    expect(() => insertLicense(db, 'again', 'school')).toThrow(/CHECK constraint failed/);
    insertLicense(db, 'fine', 'site');
  });

  it('keeps every license, its vault columns and its devices', () => {
    const db = oldDb();
    insertLicense(db, 'a', 'yearly', {
      expires_at: 99, email: 'buyer@example.com', client_reference_id: 'install-1', key_ciphertext: 'ct', key_nonce: 'nn', key_last4: 'ABCD',
      key_vault_version: 2, stripe_subscription_id: 'sub_1',
    });
    insertLicense(db, 'b', 'lifetime');
    const act = db.prepare('INSERT INTO activations (license_id, device_id, app_version, first_seen, last_seen) VALUES (?, ?, ?, ?, ?)');
    act.run('a', 'dev-1', '6.0.0', 10, 20);
    act.run('a', 'dev-2', null, 11, 21);
    act.run('b', 'dev-3', '6.0.0', 12, 22);
    const before = db.prepare('SELECT * FROM licenses ORDER BY id').all();
    const devicesBefore = db.prepare('SELECT * FROM activations ORDER BY license_id, device_id').all();

    db.exec(read('migrations/0001-plan-list.sql'));

    expect(db.prepare('SELECT * FROM licenses ORDER BY id').all()).toEqual(before);
    expect(db.prepare('SELECT * FROM activations ORDER BY license_id, device_id').all()).toEqual(devicesBefore);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'activations_backup'").all()).toEqual([]);
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    // The foreign key still works after the rebuild.
    db.prepare('DELETE FROM licenses WHERE id = ?').run('a');
    expect(db.prepare('SELECT COUNT(*) AS n FROM activations').get()).toEqual({ n: 1 });
  });

  it('can be run again after a failed first run', () => {
    const db = oldDb();
    insertLicense(db, 'school-row', 'school');
    expect(() => db.exec(read('migrations/0001-plan-list.sql'))).toThrow(/CHECK constraint failed/);
    db.prepare('UPDATE licenses SET plan = ?').run('site');
    db.exec(read('migrations/0001-plan-list.sql'));
    expect(db.prepare('SELECT plan FROM licenses').all()).toEqual([{ plan: 'site' }]);
  });

  it('fails, changing nothing, when a license is on a plan the app does not accept', () => {
    const db = oldDb();
    insertLicense(db, 'school-row', 'school');
    expect(() => db.exec(`BEGIN; ${read('migrations/0001-plan-list.sql')}`)).toThrow(/CHECK constraint failed/);
    db.exec('ROLLBACK');
    expect(db.prepare('SELECT plan FROM licenses').all()).toEqual([{ plan: 'school' }]);
  });
});

// The real D1LicenseStore, run against the schema through a minimal D1 shim over node:sqlite.
describe('D1LicenseStore on schema.sql', () => {
  const shim = (db: DatabaseSync) => ({
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => ({
        first: async () => (db.prepare(sql).get(...(args as never[])) as unknown) ?? null,
        run: async () => { db.prepare(sql).run(...(args as never[])); },
      }),
    }),
  }) as never;
  const record = (extra: Partial<LicenseRecord> = {}): LicenseRecord => ({
    id: 'lic-1', key_hash: 'h1', plan: 'monthly', status: 'active', expires_at: null, max_devices: 5, note: null,
    stripe_customer_id: 'cus_1', stripe_subscription_id: 'sub_1', stripe_checkout_session_id: 'cs_1', created_at: 1, updated_at: 1, ...extra,
  });

  it('stores and reads back the buyer email, client reference and vault copy', async () => {
    const db = fresh();
    const store = new D1LicenseStore(shim(db));
    await store.insert(record({
      email: 'b@example.com', client_reference_id: 'dev-1', key_ciphertext: 'ct', key_nonce: 'nn', key_last4: 'ABCD', key_vault_version: 2,
    }));
    expect(await store.findByStripe('stripe_subscription_id', 'sub_1')).toMatchObject({
      email: 'b@example.com', client_reference_id: 'dev-1', key_ciphertext: 'ct', key_nonce: 'nn', key_last4: 'ABCD', key_vault_version: 2,
    });
  });

  it('stores a hash-only license with the vault columns NULL', async () => {
    const db = fresh();
    const store = new D1LicenseStore(shim(db));
    await store.insert(record({ email: 'b@example.com' }));
    expect(await store.findByKeyHash('h1')).toMatchObject({ email: 'b@example.com', key_ciphertext: null, key_vault_version: null });
  });
});
