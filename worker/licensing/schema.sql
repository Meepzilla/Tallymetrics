-- The license database (Cloudflare D1). For a NEW database, apply with:
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/schema.sql
-- For a database that already exists, apply the files in worker/licensing/migrations/ instead (see its README):
-- every statement here is CREATE ... IF NOT EXISTS, so running this file on an existing database changes nothing.
--
-- This file is the schema of the live production database (tallymetrics-licenses), with the plan list settled.
-- It holds licenses and the devices they are active on. It never holds student data, and it holds no names or card
-- details: the payment provider keeps those, linked here only by its own IDs.
--
-- It does hold, written by the license server's Stripe webhook:
--   * the buyer's checkout email (licenses.email), for license administration;
--   * an encrypted, recoverable copy of each purchase key (key_ciphertext, key_nonce, key_last4, key_vault_version),
--     which only the private admin app can decrypt, with a secret this database never holds.
-- Keys are otherwise looked up by SHA-256 hash.

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  -- SHA-256 of the key in standard form (TM-XXXX-XXXX-XXXX-XXXX). The key itself is never stored in this column.
  key_hash TEXT NOT NULL UNIQUE,
  -- Exactly the app's LICENSE_PLANS (src/lib/licensing/token.ts): a plan outside it would give a token the app rejects.
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'site', 'developer', 'district_member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'revoked')),
  -- When the license stops (ms since 1970): the end of the paid period for a subscription, an end date for a
  -- developer code or site license. NULL means it doesn't (lifetime, or a code with no end date).
  expires_at INTEGER,
  max_devices INTEGER NOT NULL DEFAULT 5,
  -- Who a developer code or site license was issued to, for the issuer's own records.
  note TEXT,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT UNIQUE,
  stripe_checkout_session_id TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  -- The buyer's purchase email from the Stripe checkout, for license administration. NULL when the checkout had
  -- none, and on licenses issued by hand without one.
  email TEXT,
  -- Stripe's client_reference_id from the checkout: the random device ID of the app install that clicked Buy (set on
  -- the payment link). NULL when the checkout had none, and on licenses issued by hand.
  client_reference_id TEXT,
  -- Key vault: the key encrypted so the admin app can reveal it (AES-GCM, base64), its last 4 characters and the
  -- vault secret's version (2 is the Stripe checkout copy). All NULL on a hash-only license.
  key_ciphertext TEXT,
  key_nonce TEXT,
  key_last4 TEXT,
  key_vault_version INTEGER,
  -- The district organization a district_member license belongs to. NULL for every other license (solo, lifetime,
  -- site, developer). No REFERENCES clause, so the table can be rebuilt without constraint trouble.
  org_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_licenses_org ON licenses (org_id);

CREATE TABLE IF NOT EXISTS activations (
  license_id TEXT NOT NULL REFERENCES licenses (id) ON DELETE CASCADE,
  -- The app's random device ID (not a hardware ID).
  device_id TEXT NOT NULL,
  app_version TEXT,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (license_id, device_id)
);

-- Stripe webhook events already handled, so a retried delivery isn't applied twice.
CREATE TABLE IF NOT EXISTS stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  received_at INTEGER NOT NULL
);

-- District organizations (Phase 1 of the admin hierarchy). The admin app writes these; the license server only reads
-- an organization's status and term_end when it checks a district_member license. Timestamps are ms since 1970.
-- Token and session columns hold only SHA-256 hex hashes; raw tokens are never stored.
CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  seat_limit INTEGER NOT NULL DEFAULT 0 CHECK (seat_limit >= 0),
  term_start INTEGER,
  term_end INTEGER,
  billing_status TEXT NOT NULL DEFAULT 'po_pending' CHECK (billing_status IN ('trial', 'po_pending', 'paid', 'past_due')),
  contact_name TEXT,
  contact_email TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS org_admins (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organizations (id),
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('district_admin', 'building_admin')),
  -- Building or program inside the district. Data model only in this build (Phase 3 UI).
  unit TEXT,
  invited_by TEXT,
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'removed')),
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS org_invites (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organizations (id),
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('district_admin', 'building_admin')),
  -- SHA-256 hex of the invite token. The token itself is never stored.
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  accepted_at INTEGER,
  created_by TEXT
);

CREATE TABLE IF NOT EXISTS portal_sessions (
  id TEXT PRIMARY KEY,
  org_admin_id TEXT NOT NULL REFERENCES org_admins (id),
  -- SHA-256 hex of the session token. The token itself is never stored.
  session_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('super_admin', 'district_admin', 'building_admin')),
  -- NULL for actions that are not tied to one organization.
  org_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  -- JSON object. Never holds a key, token, hash, or secret.
  detail TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_org_admins_org ON org_admins (org_id);
CREATE INDEX IF NOT EXISTS idx_org_invites_org ON org_invites (org_id);
CREATE INDEX IF NOT EXISTS idx_portal_sessions_admin ON portal_sessions (org_admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_org_time ON audit_log (org_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_time ON audit_log (created_at);
