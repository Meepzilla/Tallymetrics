# Licensing

Status: **built, not turned on.** One constant, `LICENSING_ENABLED` in `src/lib/licensing/config.ts`, is `false`, so the shipped app behaves exactly as before: full access for everyone, no License card, no license requests, nothing stored. The Worker's `/api/license/` routes answer 404.

There is no other way to turn licensing on or off: no environment variable, URL parameter, localStorage value, special key or developer mode. `license-entitlement.test.ts` fails if the switch is changed without updating that test, or if the licensing code reads an environment variable or the address bar. The trial, grace and read-only states are exercised only in tests, which pass `enabled: true` (or mock the switch), and on the staging Worker below, whose app build comes from a branch that is never merged.

## How it works

- **License server**: `worker/licensing/` runs on the app's existing Cloudflare Worker, under `/api/license/`. It is on the app's own address, so the Content Security Policy (`connect-src 'self'`) is unchanged.
- **Database**: Cloudflare D1 (`worker/licensing/schema.sql`) holds licenses and the devices they are active on. It holds no student data, names, email addresses or card details. Keys are stored only as SHA-256 hashes.
- **Plans and prices** (`src/lib/licensing/plans.ts`):
  | Plan | Price | Sold by |
  |---|---|---|
  | `monthly` | $20 a month | Stripe checkout |
  | `yearly` | $199 a year | Stripe checkout |
  | `school` | $179 per clinician per year | quote and invoice, issued by hand |
  | `site` (district) | $149 per clinician per year | quote and invoice, issued by hand |
  | `lifetime` | not sold | issued by hand, for the owner's own account |
  | `developer` | not sold | issued by hand, for testing |
  | `district_member` | seat in a district's pool | issued by hand from the admin app, see District organizations |
- **Devices**: each key works on up to 5 devices unless issued with another `maxDevices` (school and district keys are issued with their seat count). A sixth device is refused with "device limit"; removing the license from a device frees its place.
- **Payments**: Stripe webhooks keep the database in step with monthly and yearly checkouts, renewals and cancellations (`worker/licensing/stripe.ts`). Checkout refuses any other plan.
- **On the device**: the app activates a key and keeps a token signed by the server (ECDSA P-256). The app checks the token with the public key built into it, so licensing works offline.
  - **Subscriptions**: the token runs to the end of the paid period.
  - **Lifetime, site and developer keys**: the token lasts 180 days, or until the key's own end date if that comes sooner.
  - **Grace period**: a license keeps working for 30 days after its token expires.
  - **Refresh**: the app asks for a fresh token when online once its token is an hour old.
- **What is sent**: the license key, a random device ID and the app version. Never student data (`license-client.test.ts` checks this).
- **Free trial**: 30 days, no card. It starts on a device the first time the app runs with licensing on (`src/lib/licensing/trial.ts`); the start day is kept on the device. Clearing the browser's storage starts a new one: it is a courtesy, not a lock.
- **Entitlement**: `src/lib/licensing/entitlement.ts` is the single place enforcement is decided. While licensing is off it always gives full access.
  - An active license gives full access, and a license in its grace period gives full access with a reminder.
  - Without one, the trial gives full access with a "days left" notice.
  - Otherwise the app is read-only (`canEdit` false).
  - `canView`, `canExport` and `canDelete` are always true: viewing, backups, restores, CSV export, printed reports and deleting one's own data are never locked.
- **Enforcement** (`src/lib/licensing/entitlement-store.ts`):
  - `LicenseBanner`, on every page, keeps the entitlement current (on load, on focus and hourly) and shows the trial, grace or read-only notice.
  - Every action in the data provider (`use-student-data.tsx`) that adds or changes data is refused while read-only, with a notice: recording and editing sessions, adding and editing students and goals, templates, imports and merges. Deletes, backup restore and export are not checked.
  - So are student groups, custom goal types, ABC lists and communication functions. Restoring a backup still writes all of them.
  - While licensing is off, `canEditNow()` is always true and none of this reads or stores anything.
- **Revoking**: a revoked key can't be activated or refreshed. Devices check in with the server at launch (and when the app comes back into focus or on its hourly check), at most once an hour. A revoked or deleted license drops the device to read-only at its next online check: the app removes the stored key and token, so the device is unlicensed (a device still in its free trial keeps the trial). A device that stays offline keeps working until its token runs out, plus the 30-day grace period. For a subscription that is the end of the paid period; for a hand-issued key, up to 180 days. A failed check for any other reason (no connection, a server error) keeps the license on the device.
- **No developer mode**: the app has no built-in switch that unlocks it. Its code is public, so a switch would be a free license for everyone. Developers and testers use a **developer code**, a `developer` license issued from the database that can be limited by date and device count, and revoked.

## District organizations (admin hierarchy, Phase 1)

A district is an **organization** in the license database (`organizations`, with `org_admins`, `org_invites`, `portal_sessions` and `audit_log` alongside; see `worker/licensing/schema.sql`). The admin app creates and manages them. The license server only reads an organization's `status` and `term_end` when a member's key checks in.

- **Seat pool**: the organization has a `seat_limit`. Each teacher gets their own key, a `district_member` license with `org_id` set, issued from the admin app (never from this Worker's `admin/issue` route, which refuses that plan). One key per teacher, not one shared key.
- **Devices**: a district member key allows **3 devices**; a solo key (monthly, yearly) allows **5**. The cap is the `max_devices` on the license's own row, set when the key is issued, and the activation path enforces that row value for every plan.
- **Solo licenses are unchanged**: a license with `org_id` NULL (every license that existed before this) never looks at organizations. Trial, Stripe, activation and the device cap behave exactly as before.
- **Suspend and close**: the app checks in at launch, on focus and every few minutes (see Revoking). At each check-in the server looks up the member's organization. If it is missing, or its status is not `active`, the key is refused as `revoked`, and the device removes its key and token through the existing revoked path. Reactivating the organization lets a member back in at its next check-in, but only if that license was not revoked on its own: an individually revoked or cancelled license keeps failing whatever the organization's state.
- **Term**: a member's effective end is the **earlier** of the license's `expires_at` and the organization's `term_end`. Past it, the server answers `expired` and the device removes its key and token, so shortening an organization's term cuts access at the next check-in. A later `term_end` than the license's expiry changes nothing: access ends at the license's own date. Tokens issued to a member never outlive the effective end. After a term ends and is renewed, a teacher enters their key again; the same key works.
- **Existing databases**: `worker/licensing/migrations/0001-admin-hierarchy.sql` rebuilds `licenses` (widening the plan CHECK, adding `org_id`) and creates the new tables. SQLite cannot alter a CHECK in place. Apply it once to staging D1 by hand (instructions and the before/after row counts are in the file's header). Fresh databases use `schema.sql` and skip it.
- **Phase 2 portal (not built here)**: a separate Worker, invite-only login (no self-signup), for district admins. A district admin can **reissue** a teacher's key and can **never reveal** one. They see only: the teacher's email, the license status, the device count, the last check-in, and the key's last 4 characters. Nothing else. No student data exists in this system, and none is added.

## Not built yet

- **Payment links, portal link and a quote contact**: `src/lib/licensing/plans.ts` has the prices but no links yet. A plan without a link shows "Not available yet".
- **Screens that look read-only**: while read-only, saving is refused with a notice and the banner explains why, but editing buttons still show. Disabling them screen by screen can follow.
- **Android**: the Android app runs from its own local address, so it would need the server's full address and a CSP change.
- **Rate limiting**: a Cloudflare rate-limiting rule on `/api/license/activate`. Keys carry 80 random bits, so they can't be guessed, but a rule still limits load.
- **Privacy documents**: before launch, update the Privacy Notice, `it-overview.md`, `data-privacy-agreement-prep.md` and `SECURITY.md`. They currently say the app contacts no server.

## Turning it on

Do these in order. Each step is safe on its own: licensing stays off until the last one.

1. **Make the signing keys** (on your own computer):
   ```bash
   node scripts/license-keygen.mjs
   ```
   - Paste the public key into `LICENSE_PUBLIC_KEY` in `src/lib/licensing/config.ts` and commit it.
   - Keep the private key in a password manager. Never commit it.
2. **Create the database**:
   ```bash
   npx wrangler d1 create tallymetrics-licenses
   npx wrangler d1 execute tallymetrics-licenses --remote --file worker/licensing/schema.sql
   ```
   Then add the binding to `wrangler.jsonc`, with the ID that `d1 create` printed:
   ```jsonc
   "d1_databases": [{ "binding": "LICENSE_DB", "database_name": "tallymetrics-licenses", "database_id": "…" }]
   ```
3. **Add the Worker secrets**: `npx wrangler secret put <NAME>` for each:
   - `LICENSE_SIGNING_KEY`: the private key from step 1.
   - `LICENSE_KEY_SECRET`: a long random string (`openssl rand -hex 32`). Never change it once buyers have keys, because it works out each buyer's key from their checkout.
   - `ADMIN_TOKEN`: another long random string, at least 32 characters, for issuing developer codes.
   - `STRIPE_WEBHOOK_SECRET`: from step 4.
4. **Set up Stripe**:
   - Make the two products ($20 a month, $199 a year), and a Payment Link for each, with metadata `plan` set to `monthly` or `yearly`.
   - Set each Payment Link's success URL to `https://<app address>/license-purchased/?session_id={CHECKOUT_SESSION_ID}`.
   - Turn on the customer portal (Settings → Billing → Customer portal) and copy its login link.
   - Put the Payment Links, the portal link and a school and district contact (an email address or a quote page) in `src/lib/licensing/plans.ts`.
   - Add a webhook endpoint at `https://<app address>/api/license/stripe-webhook` for these events:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`
5. **Turn on the server**: set the Worker variable `LICENSING_ENABLED` to `true`.
6. **Turn on the app**: in a reviewed pull request, set `LICENSING_ENABLED` to `true` in `src/lib/licensing/config.ts` and update `license-entitlement.test.ts` to match. The License card appears in Settings.

Try the whole flow on staging (below) before doing these for production.

## Staging

A second Worker, `tallymetrics-staging` (`wrangler.staging.jsonc`), with its **own** database, signing keys, secrets and a Stripe **test-mode** account. Nothing is shared with production, and production never has a way to switch licensing on: the staging app is built from a branch that is never merged.

**Set up** (each of these needs the owner's go-ahead, one at a time):
1. Signing keys for staging: `node scripts/license-keygen.mjs` (a different pair from production).
2. Database: `npx wrangler d1 create tallymetrics-licenses-staging`, then `npx wrangler d1 execute tallymetrics-licenses-staging --remote --file worker/licensing/schema.sql`, then add the binding to `wrangler.staging.jsonc`.
3. Secrets, with `npx wrangler secret put <NAME> -c wrangler.staging.jsonc`: `LICENSE_SIGNING_KEY`, `LICENSE_KEY_SECRET`, `ADMIN_TOKEN`, `STRIPE_WEBHOOK_SECRET`.
   - Optional, `KEY_VAULT_SECRET_V2`: the admin app's version 2 key vault secret (base64 of 32 bytes). When it is set, each license a Stripe checkout creates also stores an encrypted copy of its key (`key_ciphertext`, `key_nonce`, `key_last4`, `key_vault_version` 2), which the admin app can reveal. Without it, Stripe keys stay hash-only, as before. A vault problem (bad secret, missing columns) never fails a purchase: the license is stored hash-only instead. The vault columns come from the admin app's D1 migration, not from `schema.sql`.
4. Stripe, in test mode: the two products and Payment Links (success URL on the staging address), the customer portal, and a webhook to `https://<staging address>/api/license/stripe-webhook`.

**Build and deploy**:
1. Make a branch named `staging/licensing` from master. On it, in `src/lib/licensing/config.ts`, set `LICENSING_ENABLED` to `true` and `LICENSE_PUBLIC_KEY` to the staging public key, and put the test-mode links in `plans.ts`.
   - `license-entitlement.test.ts` fails on this branch. That is deliberate: its checks stay red, so it can't be merged by mistake. Never open a pull request from it.
2. `npm run build:static && npx wrangler deploy -c wrangler.staging.jsonc`

**End-to-end checklist** (on the staging address; Stripe test card `4242 4242 4242 4242`):
- [ ] **Trial**: a fresh browser shows "Free trial: 30 days left"; recording a session works.
- [ ] **Trial ends**: set the device's date more than 30 days ahead and reload. The read-only notice shows; saving a session, a student edit, a goal and a group are refused; deleting a session, exporting CSV, a backup and a restore all work.
- [ ] **Buy**: Settings → License → Monthly. Pay with the test card. The purchase page shows the key; "Activate on this device" activates it and the notice goes.
- [ ] **Activate elsewhere**: the same key on four more browsers works; a sixth is refused with the device limit. Removing it from one frees a place.
- [ ] **Renew**: on a Stripe test clock, advance past the renewal. In the database the license's `expires_at` moves on; re-entering the key on the device shows the new date.
- [ ] **Lapse**: cancel in the customer portal and advance the test clock past the period end. With the date moved past that end, the device shows the grace reminder; more than 30 days past it, read-only.
- [ ] **Revoke**: issue a developer code with `admin/issue`, activate it, then `admin/revoke` it. Activating it again is refused with "no longer active"; an hour after the device's last check, relaunch it online and it drops to read-only (see Revoking above).
- [ ] **Export while lapsed**: with the device read-only, CSV export, printed reports, a backup and restoring that backup all work.
- [ ] **Offline**: with the network off, a licensed device keeps full access.

## Selling

**Clinicians buy for themselves.**
1. They see the plans in Settings → License, which links to Stripe's checkout.
2. After paying, Stripe sends them to `/license-purchased/`. That page asks the license server for their key, shows it with Copy and "Activate on this device" buttons, and then removes the checkout ID from the address bar.
3. Subscribers cancel or change cards through the "Manage subscription" link, which goes to Stripe's customer portal.

If a buyer loses their key, find the checkout's ID (`cs_…`) in the Stripe dashboard and call the same route: `POST /api/license/checkout-key` with `{"sessionId":"cs_…"}`. The key is worked out from the checkout, so it can always be recovered, even though it isn't stored.

**Districts buy by quote and invoice.**
1. A district asks for a quote through the contact in Settings → License.
2. Send a quote, then a Stripe invoice (net 30, purchase orders accepted).
3. Once it's paid, issue a license (below) with `"plan":"school"` for one school or `"plan":"site"` for a district, `maxDevices` set to the number of clinicians, and `expiresAt` at the end of the term. Send the key to their IT contact.

Districts usually also ask for a data privacy agreement, a W-9 and an accessibility statement (the VPAT). Before selling to any district, check with your employer about ownership of the app and any conflict-of-interest rules, which matter most for a district you work for.

## Issuing developer codes

```bash
curl -X POST https://<app address>/api/license/admin/issue \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"plan":"developer","maxDevices":3,"expiresAt":"2027-06-30","note":"QA iPad"}'
```

- The key is shown once, in the reply. Only its hash is kept.
- Leave out `expiresAt` for a code with no end date.
- The same route issues `school` and `site` keys for schools and districts paying by invoice, and the `lifetime` key for the owner's own account (`{"plan":"lifetime","note":"owner"}`). Lifetime keys are never sold.
- To revoke a key, call `admin/revoke` with `{"key":"TM-…"}`.
