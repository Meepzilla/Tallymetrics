-- 0001-plan-list.sql: rebuild `licenses` so its plan CHECK is exactly the app's plans
-- ('monthly', 'yearly', 'lifetime', 'site', 'developer'), dropping the unused 'school'.
--
-- STATE (2026-12-20): APPLIED to production (tallymetrics-licenses), which was empty; verified identical to schema.sql
-- afterwards. NOT applied to staging, and it must not be (see below). To apply it to another database whose licenses
-- table was made from the old schema, once, with:
--   npx wrangler d1 export tallymetrics-licenses --remote --output backup-before-0001.sql     (always, first)
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/migrations/0001-plan-list.sql
--
-- Refuses nothing by itself, so CHECK FIRST, on the same database:
--   SELECT COUNT(*) FROM licenses WHERE plan NOT IN ('monthly','yearly','lifetime','site','developer');
-- It must be 0: a row on any other plan (for example 'school') makes the copy below fail on the new CHECK. The old
-- tables are not touched before that point, but the two working tables made first may be left behind; the first two
-- statements below drop them, so the file can simply be run again once the row is dealt with (change its plan, or
-- delete it).
--
-- DO NOT run it on a database that has the admin hierarchy (migrations/0001-admin-hierarchy.sql in the admin repo:
-- licenses.org_id, plan 'district_member'): this rebuild would drop org_id and reject member licenses. Staging is in
-- that state. A database with the hierarchy needs its own rebuild.
--
-- Rows are kept. Dropping the old table would delete its activations through ON DELETE CASCADE, so they are copied
-- aside first and put back after.

DROP TABLE IF EXISTS activations_backup;
DROP TABLE IF EXISTS licenses_new;

CREATE TABLE activations_backup AS SELECT * FROM activations;

CREATE TABLE licenses_new (
  id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'site', 'developer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'revoked')),
  expires_at INTEGER,
  max_devices INTEGER NOT NULL DEFAULT 5,
  note TEXT,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT UNIQUE,
  stripe_checkout_session_id TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  email TEXT,
  client_reference_id TEXT,
  key_ciphertext TEXT,
  key_nonce TEXT,
  key_last4 TEXT,
  key_vault_version INTEGER
);

INSERT INTO licenses_new (
  id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id, stripe_subscription_id,
  stripe_checkout_session_id, created_at, updated_at, email, client_reference_id, key_ciphertext, key_nonce,
  key_last4, key_vault_version
) SELECT
  id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id, stripe_subscription_id,
  stripe_checkout_session_id, created_at, updated_at, email, client_reference_id, key_ciphertext, key_nonce,
  key_last4, key_vault_version
FROM licenses;

DROP TABLE licenses;
ALTER TABLE licenses_new RENAME TO licenses;

INSERT INTO activations (license_id, device_id, app_version, first_seen, last_seen)
  SELECT license_id, device_id, app_version, first_seen, last_seen FROM activations_backup;
DROP TABLE activations_backup;
