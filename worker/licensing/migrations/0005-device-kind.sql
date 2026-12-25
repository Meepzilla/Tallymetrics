-- 0005-device-kind.sql: the kind of device and browser on each activation, and `trial_devices`, the free trials that share
-- their device ID. The license server writes both (activate, trial-device and trial-forget in api.ts); the admin app shows them.
--
-- STATE: applied 2026-12-25 to staging, then production, straight after the admin app's 0006. Do NOT run it again there.
-- On a database without it, licenses work as before: the kind of device isn't kept, and trials try again later.
--
-- Changes no existing row. NOT safe to run twice (SQLite has no ADD COLUMN IF NOT EXISTS), so check first that this is empty:
--   SELECT name FROM pragma_table_info('activations') WHERE name IN ('device_type', 'browser');
-- Apply with:
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/migrations/0005-device-kind.sql
--
-- The admin app's 0006-org-record-device-type.sql goes with it: until that is applied, nothing is kept for district licenses.

ALTER TABLE activations ADD COLUMN device_type TEXT;
ALTER TABLE activations ADD COLUMN browser TEXT;

CREATE TABLE IF NOT EXISTS trial_devices (
  -- The app's random device ID (not a hardware ID). A purchase made on the same device has it as licenses.client_reference_id.
  device_id TEXT PRIMARY KEY,
  -- The day the trial started, on the device's own calendar (YYYY-MM-DD).
  started_on TEXT NOT NULL,
  device_type TEXT,
  browser TEXT
);
