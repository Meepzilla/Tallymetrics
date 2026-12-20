-- The license database (Cloudflare D1). Apply with:
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/schema.sql
-- It holds licenses and the devices they are active on. It never holds student data, and it holds no names or card
-- details: the payment provider keeps those, linked here only by its own IDs. It does store the buyer's purchase
-- email on the license row (licenses.email), for license administration.

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  -- SHA-256 of the key in standard form (TM-XXXX-XXXX-XXXX-XXXX). The key itself is never stored.
  key_hash TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly', 'lifetime', 'site', 'developer')),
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
  key_vault_version INTEGER
);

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
