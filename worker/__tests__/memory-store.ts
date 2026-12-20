// An in-memory LicenseStore for tests, behaving like the D1 one.
import type { LicenseRecord, LicenseStore, OrganizationRecord, LicenseUpdate, StripeLookup } from '../licensing/store';

export class MemoryLicenseStore implements LicenseStore {
  licenses = new Map<string, LicenseRecord>();
  devices = new Map<string, Map<string, { appVersion: string; firstSeen: number; lastSeen: number }>>();
  events = new Set<string>();
  organizations = new Map<string, OrganizationRecord>();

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
    for (const l of this.licenses.values()) {
      if (l.key_hash === record.key_hash) throw new Error('UNIQUE constraint failed: licenses.key_hash');
    }
    this.licenses.set(record.id, { ...record });
  }
  async update(id: string, changes: LicenseUpdate, now: number) {
    const l = this.licenses.get(id);
    if (l) this.licenses.set(id, { ...l, ...changes, updated_at: now });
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
  async hasEvent(id: string) {
    return this.events.has(id);
  }
  async recordEvent(id: string) {
    this.events.add(id);
  }
}
