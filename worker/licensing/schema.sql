-- The license database (Cloudflare D1). For a NEW database, apply with:
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/schema.sql
-- For a database that already exists, apply the files in worker/licensing/migrations/ instead (see its README):
-- every statement here is CREATE ... IF NOT EXISTS, so running this file on an existing database changes nothing.
--
-- The admin app's tables (organizations, audit log and so on) and licenses.org_id are not here: after this file, apply
-- the admin repository's migrations (tallymetrics-admin, migrations/*.sql, in order), which add them. A district_member
-- license needs both.
--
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
  max_devices INTEGER NOT NULL DEFAULT 3,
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
  -- When the key was last emailed to the address above (ms since 1970). NULL when it never was.
  key_emailed_at INTEGER
);

CREATE TABLE IF NOT EXISTS activations (
  license_id TEXT NOT NULL REFERENCES licenses (id) ON DELETE CASCADE,
  -- The app's random device ID (not a hardware ID).
  device_id TEXT NOT NULL,
  app_version TEXT,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  -- The kind of device and browser, from the fixed lists in src/lib/licensing/device-kind.ts. Null when not known, or when
  -- the district asked for it not to be kept.
  device_type TEXT,
  browser TEXT,
  PRIMARY KEY (license_id, device_id)
);

-- Stripe webhook events already handled, so a retried delivery isn't applied twice.
CREATE TABLE IF NOT EXISTS stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  received_at INTEGER NOT NULL
);

-- How many free trials started on each day. Only totals: nothing says which device or person a trial belongs to.
CREATE TABLE IF NOT EXISTS trial_starts (
  -- The day the trials started, on the device's own calendar (YYYY-MM-DD).
  day TEXT PRIMARY KEY,
  trials INTEGER NOT NULL
);

-- Free trials whose user hasn't turned sharing off, one row per device. Deleted when they turn it off, when the device gets
-- a district license, and 24 months after the trial started (when a new one comes in, and by the portal's daily job in tallymetrics-admin).
CREATE TABLE IF NOT EXISTS trial_devices (
  -- The app's random device ID (not a hardware ID). A purchase made on the same device has it as licenses.client_reference_id.
  device_id TEXT PRIMARY KEY,
  -- The day the trial started, on the device's own calendar (YYYY-MM-DD).
  started_on TEXT NOT NULL,
  device_type TEXT,
  browser TEXT
);
