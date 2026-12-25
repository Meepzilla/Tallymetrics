-- 0004-trial-starts.sql: adds `trial_starts`, how many free trials started on each day. The license server adds to it
-- (trial-start in api.ts) and the admin app's Trials page reads it. Only totals: nothing says which device or person a
-- trial belongs to.
--
-- STATE: applied to production, and in use when checked on 2026-12-25 (the day it was applied wasn't noted). On a database
-- without it, the app's trial messages are refused with an error and each device tries again later, so no trial that is
-- still running is lost.
--
-- Changes no existing table or row, and is safe to run again. Apply with:
--   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/migrations/0004-trial-starts.sql

CREATE TABLE IF NOT EXISTS trial_starts (
  -- The day the trials started, on the device's own calendar (YYYY-MM-DD).
  day TEXT PRIMARY KEY,
  trials INTEGER NOT NULL
);
