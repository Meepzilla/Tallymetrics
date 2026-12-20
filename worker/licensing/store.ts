// Where the license server keeps licenses: the LicenseStore interface, and its Cloudflare D1 version (schema.sql).
// Tests use an in-memory version (worker/__tests__/memory-store.ts) through the same interface.

import type { LicensePlan } from '../../src/lib/licensing/token';

export type LicenseRecordStatus = 'active' | 'cancelled' | 'revoked';

export interface LicenseRecord {
  id: string;
  key_hash: string;
  plan: LicensePlan;
  status: LicenseRecordStatus;
  expires_at: number | null;
  max_devices: number;
  note: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_checkout_session_id: string | null;
  created_at: number;
  updated_at: number;
}

export type StripeLookup = 'stripe_subscription_id' | 'stripe_checkout_session_id';

export type LicenseUpdate = Partial<Pick<LicenseRecord, 'status' | 'expires_at' | 'max_devices' | 'note'>>;

export interface LicenseStore {
  findByKeyHash(keyHash: string): Promise<LicenseRecord | null>;
  findByStripe(field: StripeLookup, value: string): Promise<LicenseRecord | null>;
  insert(record: LicenseRecord): Promise<void>;
  update(id: string, changes: LicenseUpdate, now: number): Promise<void>;
  /** The device IDs the license is active on. */
  activations(licenseId: string): Promise<string[]>;
  /**
   * Updates when the device was last seen if it is already counted, or adds it if the license is active on fewer than
   * `limit` devices (0 refreshes only a device already counted). The check and the write are one step, so parallel
   * requests can't pass the limit together. Whether the device is (now) counted.
   */
  claimActivation(licenseId: string, deviceId: string, appVersion: string, now: number, limit: number): Promise<boolean>;
  removeActivation(licenseId: string, deviceId: string): Promise<void>;
  /** Whether this Stripe event was already handled. */
  hasEvent(id: string): Promise<boolean>;
  recordEvent(id: string, type: string, now: number): Promise<void>;
}

// The parts of Cloudflare's D1 API used here (so the app's type check needs no Workers type package).
export interface D1Result<T> { results: T[] }
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
}

const LOOKUP_COLUMNS: readonly StripeLookup[] = ['stripe_subscription_id', 'stripe_checkout_session_id'];
const UPDATE_COLUMNS = ['status', 'expires_at', 'max_devices', 'note'] as const;

export class D1LicenseStore implements LicenseStore {
  constructor(private readonly db: D1Database) {}

  findByKeyHash(keyHash: string) {
    return this.db.prepare('SELECT * FROM licenses WHERE key_hash = ?').bind(keyHash).first<LicenseRecord>();
  }

  findByStripe(field: StripeLookup, value: string) {
    // The column name is checked against a fixed list, never taken from a request.
    if (!LOOKUP_COLUMNS.includes(field)) throw new Error(`Unknown lookup ${field}`);
    return this.db.prepare(`SELECT * FROM licenses WHERE ${field} = ?`).bind(value).first<LicenseRecord>();
  }

  async insert(r: LicenseRecord) {
    await this.db.prepare(
      `INSERT INTO licenses (id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id,
        stripe_subscription_id, stripe_checkout_session_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      r.id, r.key_hash, r.plan, r.status, r.expires_at, r.max_devices, r.note, r.stripe_customer_id,
      r.stripe_subscription_id, r.stripe_checkout_session_id, r.created_at, r.updated_at,
    ).run();
  }

  async update(id: string, changes: LicenseUpdate, now: number) {
    const columns = UPDATE_COLUMNS.filter(c => c in changes);
    if (columns.length === 0) return;
    const sets = [...columns.map(c => `${c} = ?`), 'updated_at = ?'].join(', ');
    await this.db.prepare(`UPDATE licenses SET ${sets} WHERE id = ?`)
      .bind(...columns.map(c => changes[c] ?? null), now, id).run();
  }

  async activations(licenseId: string) {
    const { results } = await this.db.prepare('SELECT device_id FROM activations WHERE license_id = ?')
      .bind(licenseId).all<{ device_id: string }>();
    return results.map(r => r.device_id);
  }

  async claimActivation(licenseId: string, deviceId: string, appVersion: string, now: number, limit: number) {
    // One statement, so D1 runs the count and the insert together. The SELECT gives a row (and the insert or update
    // happens) only when the device is already counted or there is room; the primary key (license_id, device_id)
    // serves both lookups.
    const result = await this.db.prepare(
      `INSERT INTO activations (license_id, device_id, app_version, first_seen, last_seen)
       SELECT ?, ?, ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM activations WHERE license_id = ? AND device_id = ?)
          OR (SELECT COUNT(*) FROM activations WHERE license_id = ?) < ?
       ON CONFLICT (license_id, device_id) DO UPDATE SET app_version = excluded.app_version, last_seen = excluded.last_seen`,
    ).bind(licenseId, deviceId, appVersion, now, now, licenseId, deviceId, licenseId, limit).run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async removeActivation(licenseId: string, deviceId: string) {
    await this.db.prepare('DELETE FROM activations WHERE license_id = ? AND device_id = ?').bind(licenseId, deviceId).run();
  }

  async hasEvent(id: string) {
    return (await this.db.prepare('SELECT id FROM stripe_events WHERE id = ?').bind(id).first()) !== null;
  }

  async recordEvent(id: string, type: string, now: number) {
    await this.db.prepare('INSERT OR IGNORE INTO stripe_events (id, type, received_at) VALUES (?, ?, ?)').bind(id, type, now).run();
  }
}
