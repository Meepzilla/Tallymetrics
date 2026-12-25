-- 0006-key-emailed.sql: adds `licenses.key_emailed_at`, when the key was last emailed to the license's email address. The
-- license server sets it after a purchase (key-email.ts), and the admin app when a key is emailed from a license's page.
--
-- STATE: applied to production 2026-12-25, not to staging. The license server and the admin app work without it: the key is still emailed,
-- but neither can say when.
--
-- Don't run 0001 to 0003 after it: they rebuild `licenses` from a fixed column list, which would drop this column.
-- Changes no existing row. Not safe to run twice: SQLite has no ADD COLUMN IF NOT EXISTS, so a second run stops with
-- "duplicate column name" and changes nothing. Apply with:
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/migrations/0006-key-emailed.sql

ALTER TABLE licenses ADD COLUMN key_emailed_at INTEGER;
