-- 0003-device-default.sql: rebuild `licenses` so the max_devices column default is 3, the device limit an
-- individual (Solo) license now carries (decided 2026-12-21, matching the landing page and the license server's
-- DEFAULT_MAX_DEVICES). Stored max_devices values on existing rows are copied unchanged: a key issued with its
-- own number keeps it. Only the fallback for a row inserted without a number changes.
--
-- It also makes the plan CHECK accept 'district_member', so it does everything 0002-district-member.sql does.
--
-- STATE (2026-12-22): APPLIED to production, on its own (0002 was skipped), after an export and a Time Travel bookmark
-- (0000002e-00000000-00005149-7dd3d652d0a00a1bb5515d858c3bfcd8). The 1 license and 2 devices came through identical.
-- Do not run it there again. NOT applied to staging, which already accepts 'district_member'; run it there only if its
-- max_devices default should match too.
--
-- NEEDS the admin repository's migrations/0001-admin-hierarchy.sql first (it adds licenses.org_id; production has
-- it). Without that column the copy below fails before the old table is touched. It does not need 0002.
--
-- Apply once, at a quiet moment, with:
--   npx wrangler d1 export tallymetrics-licenses --remote --output backup-before-0003.sql     (always, first)
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/migrations/0003-device-default.sql
-- The first two statements drop the working tables, so the file can be run again if it failed BEFORE `DROP TABLE licenses`
-- (or finished). If it stopped after that line, DO NOT run it again: licenses_new and activations_backup may then hold the
-- only copy of the rows, and those first two statements would delete them. Finish the remaining statements by hand, or
-- restore the export.
--
-- Rows are kept. Dropping the old table would delete its activations through ON DELETE CASCADE, so they are copied
-- aside first and put back after.

DROP TABLE IF EXISTS activations_backup;
DROP TABLE IF EXISTS licenses_new;

CREATE TABLE activations_backup AS SELECT * FROM activations;

CREATE TABLE licenses_new (
  id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'site', 'developer', 'district_member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'revoked')),
  expires_at INTEGER,
  max_devices INTEGER NOT NULL DEFAULT 3,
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
  key_vault_version INTEGER,
  org_id TEXT
);

INSERT INTO licenses_new (
  id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id, stripe_subscription_id,
  stripe_checkout_session_id, created_at, updated_at, email, client_reference_id, key_ciphertext, key_nonce,
  key_last4, key_vault_version, org_id
) SELECT
  id, key_hash, plan, status, expires_at, max_devices, note, stripe_customer_id, stripe_subscription_id,
  stripe_checkout_session_id, created_at, updated_at, email, client_reference_id, key_ciphertext, key_nonce,
  key_last4, key_vault_version, org_id
FROM licenses;

DROP TABLE licenses;
ALTER TABLE licenses_new RENAME TO licenses;
CREATE INDEX IF NOT EXISTS idx_licenses_org ON licenses (org_id);

INSERT INTO activations (license_id, device_id, app_version, first_seen, last_seen)
  SELECT license_id, device_id, app_version, first_seen, last_seen FROM activations_backup;
DROP TABLE activations_backup;
