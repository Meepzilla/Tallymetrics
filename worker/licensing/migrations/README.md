# License database migrations

`../schema.sql` creates a new database. It cannot change one that exists (every statement is `IF NOT EXISTS`), so a
change to a live database is a numbered file here, applied once, in order, with `wrangler d1 execute <db> --remote
--file …`. Take a backup first (`wrangler d1 export`). Each file's header says what to check before running it.

| File | What it does | State |
| --- | --- | --- |
| `0001-plan-list.sql` | Rebuilds `licenses` so the plan CHECK is the app's five plans (drops the unused `school`). | **Applied to production 2026-12-20** (it had no licenses, so nothing was copied); the result was checked against `schema.sql`. Do not run on staging (see its header): staging was rebuilt on 2026-12-20 with its own file, `tallymetrics-admin` `migrations/staging/0002-staging-plan-list.sql`, which keeps `org_id` and `district_member`. |
| `0002-district-member.sql` | Rebuilds `licenses` so the plan CHECK also accepts `district_member`, keeping `org_id`. Needs the admin app's `0001-admin-hierarchy.sql` first. | **Not applied to production yet** (checked 2026-12-22). Not needed on staging. |
| `0003-device-default.sql` | Rebuilds `licenses` so the `max_devices` column default is 3 (the Solo device limit decided 2026-12-21), keeping `org_id`. Stored `max_devices` values are copied unchanged. Needs `0001-admin-hierarchy.sql` and `0002` first. | **Not applied to production or staging** (2026-12-21). |

The live databases were made before this folder existed. Production already has the email and key-vault columns that
`schema.sql` now lists. Both also have the admin app's organization tables and `licenses.org_id`, which come from the
admin repository (`tallymetrics-admin`, `migrations/`) and are not in `schema.sql`. Staging's plan CHECK already accepts
`district_member`; production's does after `0002`.

`worker/__tests__/schema.test.ts` runs `schema.sql` and these files in memory and checks them against the code.
