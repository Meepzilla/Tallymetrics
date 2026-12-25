// An in-memory LicenseStore for tests, behaving like the D1 one.
import type { LicenseRecord, LicenseStore, LicenseUpdate, OrganizationRecord, StripeLookup } from '../licensing/store';

export class MemoryLicenseStore implements LicenseStore {
  licenses = new Map<string, LicenseRecord>();
  devices = new Map<string, Map<string, { appVersion: string; firstSeen: number; lastSeen: number }>>();
  events = new Set<string>();
  trialStarts = new Map<string, number>();
  organizations = new Map<string, OrganizationRecord>();
  deviceKinds = new Map<string, { deviceType: string | null; browser: string | null }>();
  trialDevices = new Map<string, { startedOn: string; deviceType: string | null; browser: string | null }>();

  async findByKeyHash(keyHash: string) {
    return [...this.licenses.values()].find(l => l.key_hash === keyHash) ?? null;
  }
  async findByStripe(field: StripeLookup, value: string) {
    return [...this.licenses.values()].find(l => l[field] === value) ?? null;
  }
  async findOrganization(id: string) {
    return this.organizations.get(id) ?? null;
  }
  async insert(record: LicenseRecord) {
    // The same UNIQUE columns as schema.sql. NULL never counts as a duplicate, as in SQLite.
    for (const l of this.licenses.values()) {
      for (const column of ['key_hash', 'stripe_subscription_id', 'stripe_checkout_session_id'] as const) {
        if (record[column] !== null && l[column] === record[column]) throw new Error(`UNIQUE constraint failed: licenses.${column}`);
      }
    }
    this.licenses.set(record.id, { ...record });
  }
  async update(id: string, changes: LicenseUpdate, now: number) {
    const l = this.licenses.get(id);
    if (l) this.licenses.set(id, { ...l, ...changes, updated_at: now });
  }
  async markKeyEmailed(id: string, now: number) {
    const l = this.licenses.get(id);
    if (l) this.licenses.set(id, { ...l, key_emailed_at: now });
  }
  async activations(licenseId: string) {
    return [...(this.devices.get(licenseId)?.keys() ?? [])];
  }
  // No await between the check and the write, so (like the D1 statement) parallel calls can't pass the limit together.
  async claimActivation(licenseId: string, deviceId: string, appVersion: string, now: number, limit: number) {
    const map = this.devices.get(licenseId) ?? new Map();
    const existing = map.get(deviceId);
    if (!existing && map.size >= limit) return false;
    map.set(deviceId, { appVersion, firstSeen: existing?.firstSeen ?? now, lastSeen: now });
    this.devices.set(licenseId, map);
    return true;
  }
  async removeActivation(licenseId: string, deviceId: string) {
    this.devices.get(licenseId)?.delete(deviceId);
  }
  async recordDeviceKind(licenseId: string, deviceId: string, deviceType: string | null, browser: string | null) {
    this.deviceKinds.set(`${licenseId}/${deviceId}`, { deviceType, browser });
  }
  async recordTrialDevice(deviceId: string, startedOn: string, deviceType: string | null, browser: string | null) {
    this.trialDevices.set(deviceId, { startedOn, deviceType, browser });
  }
  async forgetTrialDevice(deviceId: string) {
    this.trialDevices.delete(deviceId);
  }
  async purgeTrialDevices(before: string) {
    for (const [id, t] of this.trialDevices) if (t.startedOn < before) this.trialDevices.delete(id);
  }
  async hasEvent(id: string) {
    return this.events.has(id);
  }
  async recordEvent(id: string) {
    this.events.add(id);
  }
  async countTrialStart(day: string) {
    this.trialStarts.set(day, (this.trialStarts.get(day) ?? 0) + 1);
  }
}
