-- 0001-admin-hierarchy.sql (license server). Phase 1 of the license admin hierarchy, for an EXISTING database.
-- A fresh database gets all of this from schema.sql and must NOT run this file.
--
-- APPLY EXACTLY ONCE, to staging D1 first (tallymetrics-licenses-staging). Not applied to any database by whoever
-- wrote it; the reviewer applies it:
--   npx wrangler d1 export tallymetrics-licenses-staging --remote --output licenses-staging-before-0001.sql   (backup)
--   npx wrangler d1 execute tallymetrics-licenses-staging --remote --file worker/licensing/migrations/0001-admin-hierarchy.sql
-- Before and after, these counts must match (run them with `wrangler d1 execute ... --command`):
--   SELECT COUNT(*) FROM licenses;     SELECT COUNT(*) FROM activations;
--
-- What it does:
--   1. Creates the Phase 1 tables (organizations, org_admins, org_invites, portal_sessions, audit_log) and indexes.
--   2. Rebuilds licenses so the plan CHECK also allows 'district_member' (SQLite cannot alter a CHECK in place) and
--      the table has org_id. Every row and every existing column is copied across unchanged: id, key_hash, plan,
--      status, expires_at, max_devices, note, the three Stripe IDs, created_at, updated_at, email,
--      client_reference_id, key_ciphertext, key_nonce, key_last4, key_vault_version. org_id is NULL on every
--      existing row. The UNIQUE constraints (key_hash, stripe_subscription_id, stripe_checkout_session_id) are kept.
--   3. Recreates idx_licenses_org. activations keeps its foreign key to licenses (id).
--
-- activations has ON DELETE CASCADE to licenses. If foreign keys are enforced when licenses is dropped, SQLite would
-- cascade-delete every activation. So activations is copied to activations_backup first and its rows are put back
-- afterwards (INSERT OR IGNORE: a no-op when nothing was deleted). Whether D1 enforces foreign keys during a
-- --file batch is UNVERIFIED here (the copy is the guard either way). Verified locally with SQLite, foreign keys ON.
--
-- Do NOT re-run this file once it has succeeded: the rebuild copies only the 18 pre-existing columns, so a second run
-- would reset org_id to NULL on every district_member license. If the run fails part way, restore from the backup
-- and report the error; do not retry blindly.
--
-- If the admin repo's own migration (tm-admin migrations/0001-admin-hierarchy.sql) was ALREADY applied to this
-- database, licenses already has org_id with real values. Then edit the two column lists in step 2 below to add
-- org_id at the end of both before running. Check first:
--   SELECT name FROM pragma_table_info('licenses') WHERE name = 'org_id';    -- a row means org_id exists already
-- If it was not applied, run this file as written and skip that migration (its ALTER would then fail harmlessly).

PRAGMA defer_foreign_keys = on;

-- 1. New tables.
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

-- 2. Rebuild licenses.
DROP TABLE IF EXISTS activations_backup;
CREATE TABLE activations_backup AS SELECT * FROM activations;

DROP TABLE IF EXISTS licenses_new;
CREATE TABLE licenses_new (
  id TEXT PRIMARY KEY,
  -- SHA-256 of the key in standard form (TM-XXXX-XXXX-XXXX-XXXX). The key itself is never stored.
  key_hash TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'school', 'site', 'developer', 'district_member')),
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
  -- none, and on licenses issued by hand.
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
  -- school, site, developer). No REFERENCES clause, so the table can be rebuilt without constraint trouble.
  org_id TEXT
);

INSERT INTO licenses_new (id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id, created_at, updated_at, email, client_reference_id, key_ciphertext, key_nonce, key_last4, key_vault_version)
  SELECT id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id, created_at, updated_at, email, client_reference_id, key_ciphertext, key_nonce, key_last4, key_vault_version FROM licenses;

DROP TABLE licenses;
ALTER TABLE licenses_new RENAME TO licenses;

INSERT OR IGNORE INTO activations SELECT * FROM activations_backup;
DROP TABLE activations_backup;

CREATE INDEX IF NOT EXISTS idx_licenses_org ON licenses (org_id);
