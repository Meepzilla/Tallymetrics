# License database migrations

`../schema.sql` creates a new database. It cannot change one that exists (every statement is `IF NOT EXISTS`), so a
change to a live database is a numbered file here, applied once, in order, with `wrangler d1 execute <db> --remote
--file …`. Take a backup first (`wrangler d1 export`). Each file's header says what to check before running it.

| File | What it does | State |
| --- | --- | --- |
| `0001-plan-list.sql` | Rebuilds `licenses` so the plan CHECK is the app's five plans (drops the unused `school`). | **Applied to production 2026-12-20** (it had no licenses, so nothing was copied); the result was checked against `schema.sql`. Do not run on staging (see its header): staging was rebuilt on 2026-12-20 with its own file, `tallymetrics-admin` `migrations/staging/0002-staging-plan-list.sql`, which keeps `org_id` and `district_member`. |
| `0002-district-member.sql` | Rebuilds `licenses` so the plan CHECK also accepts `district_member`, keeping `org_id`. Needs the admin app's `0001-admin-hierarchy.sql` first. | **Superseded by `0003`; do not run.** Never applied to production, where it would now set the `max_devices` default back to 5. Not needed on staging. |
| `0003-device-default.sql` | Rebuilds `licenses` so the `max_devices` column default is 3 (the Solo device limit decided 2026-12-21), keeping `org_id`. Stored `max_devices` values are copied unchanged. Its plan CHECK also accepts `district_member`, so it replaces `0002`. Needs the admin app's `0001-admin-hierarchy.sql` first. | **Applied to production 2026-12-22**, without `0002`; the license and its devices came through identical. Not applied to staging. |
| `0004-trial-starts.sql` | Adds `trial_starts`, the number of free trials that started on each day, for the admin app's Trials page. Changes nothing that exists. | **Applied to production**: found there, the same as this file and in use, on 2026-12-25 (the day it was applied wasn't noted). Staging not checked. |
| `0005-device-kind.sql` | Adds the kind of device and browser to `activations`, and `trial_devices`, the free trials that share their device ID. Changes no existing row. Not safe to run twice (see its header). Goes with the admin app's `0006-org-record-device-type.sql`. | Applied 2026-12-25 to staging, then production, after `0006`. |
| `0006-key-emailed.sql` | Adds `licenses.key_emailed_at`, when the key was last emailed. Changes no existing row. Not safe to run twice (see its header). | **Applied to production 2026-12-25.** Not applied to staging. The code works without it. |

The live databases were made before this folder existed. Production already has the email and key-vault columns that
`schema.sql` now lists. Both also have the admin app's organization tables and `licenses.org_id`, which come from the
admin repository (`tallymetrics-admin`, `migrations/`) and are not in `schema.sql`. Staging's plan CHECK already accepts
`district_member`, and so does production's since `0003` (2026-12-22).

`worker/__tests__/schema.test.ts` runs `schema.sql` and these files in memory and checks them against the code.
