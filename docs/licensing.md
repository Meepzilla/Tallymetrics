# Licensing

Status: **on in production** (Dec 20, 2026). `LICENSING_ENABLED` in `src/lib/licensing/config.ts` is `true` with the production public key, and the Worker has the production `LICENSE_DB` binding and `LICENSING_ENABLED` set to `true`. The app runs the 60-day free trial, the License card and license checks, and the Stripe live-mode webhook and customer portal are set up. Solo checkout is on since December 25, 2026 (see [Solo checkout](#solo-checkout)). With the switch off, the app would behave exactly as before and the Worker's `/api/license/` routes would answer 404.

There is no other way to turn licensing on or off: no environment variable, URL parameter, localStorage value, special key or developer mode. `license-entitlement.test.ts` fails if the switch is changed without updating that test, or if the licensing code reads an environment variable or the address bar. Tests set the switch themselves (`enabled: true`, or a mock), so they don't depend on it. The staging Worker below, whose app build comes from a branch that is never merged, is where the trial, grace and read-only states are tried by hand.

## How it works

- **License server**: `worker/licensing/` runs on the app's existing Cloudflare Worker, under `/api/license/`. It is on the app's own address, so the Content Security Policy (`connect-src 'self'`) is unchanged.
- **Database**: Cloudflare D1 (`worker/licensing/schema.sql`, which is the production schema) holds licenses and the devices they are active on. It holds no student data or card details. Keys are looked up by SHA-256 hash. The schema also has columns for the buyer's checkout email, Stripe's client reference ID and an encrypted, recoverable copy of each key. The license server writes them on a purchase: the email and client reference from the checkout, and, when the `KEY_VAULT_SECRET_V2` secret is set, the encrypted copy of the key. The production database has those columns and holds live licenses, so export it before any change. Changes to an existing database are numbered files in `worker/licensing/migrations/` (see its README); `schema.sql` only creates a new one. `worker/__tests__/schema.test.ts` checks the schema against the code and the app's plan list.
- **Plans and prices** (`src/lib/licensing/plans.ts`):
  | Plan | Price | Sold by |
  |---|---|---|
  | `monthly` | $24 a month | Stripe checkout |
  | `yearly` | $219 a year | Stripe checkout |
  | `district_member` (district) | $199 per clinician per year | quote and invoice; one key per clinician, issued from the district's seat pool in the admin app (or the district portal, once it opens) |
  | `site` | no longer offered | one shared key for a whole district (the older model); an existing key still works |
  | `lifetime` | not sold | issued by hand, for the owner's own account |
  | `developer` | not sold | issued by hand, for testing |
- **Devices**: each key works on up to 3 devices unless issued with another `maxDevices` (a district clinician's key also works on 3). A fourth device is refused with "device limit"; removing the license from a device frees its place. The limit is checked in the same database write that adds a device, so devices activating at the same moment can't pass it together.
- **Ended keys**: a key that has run out, or was cancelled and is past its end, is refused on a new device with "expired" (403), and no device is added. A device already using it still gets a refreshed token, ending when the license ended, so the cancellation reaches it.
- **District licenses**: a `district_member` license belongs to an organization (`licenses.org_id` and the `organizations` table, both owned by `tallymetrics-admin`). The organization is checked on every activation and refresh:
  - **Suspended or closed**: refused with "org_inactive" (403). The app removes its token, so it is read-only at once (even during its free trial, until the key is removed from the device), but keeps the key and asks again at each check, so it recovers by itself when the organization is reactivated.
  - **Term end**: the license ends at its own end date or the organization's `term_end`, whichever is sooner. After that it takes no new devices, and devices already using it get the usual 30-day grace period.
  - A device that stays offline keeps its token, up to 180 days or the term end, plus grace.
  - `admin/issue` refuses this plan: only the admin app and the portal, which enforce the seat limit, issue these keys.
- **Request limit**: license requests are limited to 300 a minute per network address (`LICENSE_LIMITER` in `wrangler.jsonc`), high because a whole district can share one address. Over it the answer is 429, which the app treats like any server error: the license on the device is kept. The Stripe webhook is not limited, and if the limiter fails, requests go through.
- **Payments**: Stripe webhooks keep the database in step with monthly and yearly checkouts, renewals and cancellations (`worker/licensing/stripe.ts`). Checkout refuses any other plan.
  - Stripe doesn't deliver events in order. A subscription event that arrives before its checkout has made the license is answered 409, so Stripe delivers it again (a cancellation then applies to the new license instead of being lost). It stops after a day, for a subscription no checkout of ours will create. Only events that changed something are recorded as handled. Two deliveries of the same checkout at once make one license; the second is answered "already created".
  - Only an `active` or `trialing` subscription extends its license to the new period end. A failed renewal (`past_due`), `incomplete` or any other status leaves the license as it is: Stripe moves the period end on before the renewal is paid, and the app's 30-day grace period covers the payment retries.
  - A paused subscription (the customer portal's pause, or Stripe's `paused` status) is not extended: the license runs to the end of the last paid period, and moves on again once the subscription resumes and is paid.
  - A cancelled license stays cancelled. Stripe doesn't deliver events in order, so any later event for it except another deletion is ignored, and a deletion can only shorten it. Buying again is a new checkout and a new license.
- **On the device**: the app activates a key and keeps a token signed by the server (ECDSA P-256). The app checks the token with the public key built into it, so licensing works offline.
  - **Subscriptions**: the token runs to the end of the paid period.
  - **Lifetime, district and developer keys**: the token lasts 180 days, or until the key's own end date if that comes sooner.
  - **Grace period**: a license keeps working for 30 days after its token expires.
  - **Refresh**: when online, the app asks for a fresh token at launch, when its window or tab is returned to, and every 5 minutes while open.
- **What is sent**: the license key, a random device ID, the app version and the kind of device and browser (`src/lib/licensing/device-kind.ts`: two words from fixed lists, worked out on the device). The server keeps the kind on `activations` unless the district's `organizations.record_device_type` is 0 or missing, and never for a `site` key. Never student data (`license-client.test.ts` checks this).
- **Trial count**: once per device, a running trial with no license key sends only the day it started to `trial-start` (`reportTrialStart` in `src/lib/licensing/client.ts`), and the server adds one to that day's total in `trial_starts`. If the server can't be reached the app tries again after an hour. The admin app's Trials page shows the totals. It counts devices, not people: a second device, a second browser on the same device (Safari and the Home Screen app are separate), or a browser whose data was cleared, counts again. Anyone can send the message, so treat the numbers as an estimate. The Android app isn't counted, because it can't reach the license server yet.
- **Trial device ID**: a trial that starts in 6.11.0 or later also sends its device ID, start day and kind of device to `trial-device` (`syncTrialDevice`), kept in `trial_devices`, so it can be matched to a license bought with the Buy link on the same device (`licenses.client_reference_id`). It is on by default; the switch in Settings → License turns it off and `trial-forget` deletes the record, tried again at each check until the server confirms. A trial that was already running isn't included unless the user turns it on, because it began under a notice that said nothing identifying was sent; nor is a new one that a restored backup shows to be older. The record is also deleted when the device activates a district or site key, by Delete All Data (which keeps a choice of off), and 24 months after the trial started (by the license server when a new record comes in, and by the portal's daily job in `tallymetrics-admin`).
- **Migrations**: the license server works without `0005-device-kind.sql` and the admin app's `0006-org-record-device-type.sql`. Both were applied to production on 2026-12-25. Without them, no kind of device is kept and trials try again each hour.
- **60-day free trial**: no card. It starts on a device the first time the app runs with licensing on (`src/lib/licensing/trial.ts`); the start day is kept on the device. If that stored day is missing but the device already has students, the trial counts from the day the earliest was created (`src/lib/licensing/trial-data.ts`), so removing that one value doesn't start a new trial. A stored day later than the earliest student is moved back to it, on load and after a restore, so reinstalling the app and restoring a backup continues the old trial. This also means restoring a backup with older students (a colleague's, say) can shorten or end a trial. Clearing everything and starting over with no data does start a new trial: it is a courtesy, not a lock.
- **Entitlement**: `src/lib/licensing/entitlement.ts` is the single place enforcement is decided. While licensing is off it always gives full access.
  - An active license gives full access, and a license in its grace period gives full access with a reminder.
  - Without one, the trial gives full access with a "days left" notice.
  - Otherwise the app is read-only (`canEdit` false).
  - `canView`, `canExport` and `canDelete` are always true: viewing, backups, restores, CSV export, printed reports and deleting one's own data are never locked.
- **Enforcement** (`src/lib/licensing/entitlement-store.ts`):
  - `LicenseBanner`, on every page, keeps the entitlement current (on load, on focus and every 5 minutes) and shows the trial, grace or read-only notice.
  - Every action in the data provider (`use-student-data.tsx`) that adds or changes data is refused while read-only, with a notice: recording and editing sessions, adding and editing students and goals, templates, imports and merges. Deletes, backup restore and export are not checked.
  - So are student groups, custom goal types, ABC lists and communication functions. Restoring a backup still writes all of them.
  - While licensing is off, `canEditNow()` is always true and none of this reads or stores anything.
- **Revoking**: a revoked key can't be activated or refreshed. Devices check in with the server at launch, when the app comes back into focus or the tab becomes visible (at most once every 45 seconds), and every 5 minutes while it is open. A revoked license drops the device to read-only at its next online check: the app removes the stored key and token, so the device is unlicensed (a device still in its free trial keeps the trial). Revoke a key rather than deleting its row: a key the server doesn't know ("unknown_key") stays on the device, because a misconfigured server would say that of every key, and works until its token and grace period run out. A device that stays offline keeps working until its token runs out, plus the 30-day grace period. For a subscription that is the end of the paid period; for a hand-issued key, up to 180 days. A failed check for any other reason (no connection, a server error) keeps the license on the device.
- **No developer mode**: the app has no built-in switch that unlocks it. Anyone can read the app's code in their browser, so a switch would be a free license for everyone. Developers and testers use a **developer code**, a `developer` license issued from the database that can be limited by date and device count, and revoked.

## Solo checkout

Settings → License has a Buy button for each solo plan, from `paymentLink` in `src/lib/licensing/plans.ts`. It was off from December 22 to 25, 2026.
- Monthly ($24): `https://buy.stripe.com/14A5kD7Vkb90fstgz92Nq04` (`plink_1UpryQFsJ8mFF9B8gKdKMV2C`)
- Yearly ($219): `https://buy.stripe.com/cNicN52B0gtk1BD2Ij2Nq05` (`plink_1UpryUFsJ8mFF9B8W2TaMHQ9`)

A link also has to be **active in Stripe**. Turn it on in Stripe before an app version with the button goes live, because a deactivated link opens a page that says so. To stop selling, deactivate the links in Stripe (it works at once, for every copy of the app), then set `paymentLink` to `null`, which shows "Not available yet". Keys, trials, renewals and Manage subscription work either way.

The renewal terms are in a bordered box above the buttons, with both prices, what cancelling does, the refund rule, and links to the Terms and refund policy. Since 2026-12-25 Stripe's own checkout page repeats them beside a box the buyer must tick to agree to the Terms (`consent_collection` and `custom_text.terms_of_service_acceptance` on each payment link). That text names the price and the ways to cancel, so change it on both links whenever a price, the contact address or an app page's address changes. A lawyer hasn't reviewed the documents or the checkout wording yet (automatic renewal above all, see [legal/](legal/README.md)). Stripe Tax is off on both links, so no sales tax is collected. In Stripe's failed-payment settings, choose to cancel the subscription once retries run out: the license server treats `unpaid` as ended for good, so someone who paid late would need a new key. Both links send buyers to `https://app.tallymetrics.app/license-purchased/` since 25 December 2026. tallymetrics.app itself is the marketing page and can't show a key.

## Not finished yet

- **Screens that look read-only**: while read-only, saving is refused with a notice and the banner explains why, but editing buttons still show. Disabling them screen by screen can follow.
- **Android** (paused since 25 December 2026, so not planned for now): the Android app runs from its own local address, so it would need the server's full address and a CSP change. Until then the free trial runs there but a key can't be activated, so don't publish an APK before this is built and tested on a device.
- **Legal documents**: the Terms of Service, refund policy and Privacy Notice have been in effect since December 25, 2026. They are in [legal/](legal/README.md), with open questions for a lawyer, and on pages in the app, linked from Settings. The first screen on a new device says that continuing means agreeing to the Terms, and the three pages open before the passcode step (`PasscodeGate`). The in-app Privacy Notice has a Licenses and payments section that appears only while licensing is on, so it stays accurate either way. `it-overview.md`, `data-privacy-agreement-prep.md` and `SECURITY.md` each have a licensing section.

## Turning it on

This is how production was turned on, kept as the checklist for a fresh environment. Do these in order. Each step is safe on its own: licensing stays off until the last one.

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
   - `KEY_VAULT_SECRET_V2`: optional, described under Staging below.
   - `RESEND_API_KEY`: optional, turns on the buyer's key email (see The key email below).
4. **Set up Stripe**:
   - Make the two products ($24 a month, $219 a year), and a Payment Link for each, with metadata `plan` set to `monthly` or `yearly`.
   - Set each Payment Link's success URL to `https://<app address>/license-purchased/?session_id={CHECKOUT_SESSION_ID}`.
   - Turn on the customer portal (Settings → Billing → Customer portal) and copy its login link.
   - Put the Payment Links, the portal link and a district contact (an email address or a quote page) in `src/lib/licensing/plans.ts`.
   - Add a webhook endpoint at `https://<app address>/api/license/stripe-webhook` for these events:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`
5. **Turn on the server**: set the Worker variable `LICENSING_ENABLED` to `true`.
6. **Turn on the app**: in a reviewed pull request, set `LICENSING_ENABLED` to `true` in `src/lib/licensing/config.ts` and update `license-entitlement.test.ts` to match. The License card appears in Settings.

Try the whole flow on staging (below) before doing these for production.

## Staging

A second Worker, `tallymetrics-staging` (`wrangler.staging.jsonc`), with its **own** database, signing keys, secrets and a Stripe **test-mode** account. Nothing is shared with production. The staging app is built from a branch that is never merged.

**Set up** (each of these needs the owner's go-ahead, one at a time):
1. Signing keys for staging: `node scripts/license-keygen.mjs` (a different pair from production).
2. Database: `npx wrangler d1 create tallymetrics-licenses-staging`, then `npx wrangler d1 execute tallymetrics-licenses-staging --remote --file worker/licensing/schema.sql`, then add the binding to `wrangler.staging.jsonc`. The binding there now is for the staging database already created.
3. Secrets, with `npx wrangler secret put <NAME> -c wrangler.staging.jsonc`: `LICENSE_SIGNING_KEY`, `LICENSE_KEY_SECRET`, `ADMIN_TOKEN`, `STRIPE_WEBHOOK_SECRET`.
   - Optional, `KEY_VAULT_SECRET_V2`: the admin app's version 2 key vault secret (base64 of 32 bytes). When it is set, each license a Stripe checkout creates also stores an encrypted copy of its key (`key_ciphertext`, `key_nonce`, `key_last4`, `key_vault_version` 2), which the admin app can reveal. Without it, Stripe keys stay hash-only, as before. A vault problem (bad secret, missing columns) never fails a purchase: the license is stored hash-only instead. `schema.sql` includes the vault columns.
4. Stripe, in test mode: the two products and Payment Links (success URL on the staging address), the customer portal, and a webhook to `https://<staging address>/api/license/stripe-webhook`.

**Build and deploy**:
1. Make a branch named `staging/licensing` from master. On it, in `src/lib/licensing/config.ts`, set `LICENSE_PUBLIC_KEY` to the staging public key (`LICENSING_ENABLED` is already `true`), and put the test-mode links in `plans.ts`.
   - Never open a pull request from this branch. `license-entitlement.test.ts` failed on it while licensing was off in master, but it doesn't check which public key is set, so it no longer stops a merge by mistake.
2. `npm run build:static && npx wrangler deploy -c wrangler.staging.jsonc`

**End-to-end checklist** (on the staging address; Stripe test card `4242 4242 4242 4242`):
- [ ] **Trial**: a fresh browser shows "60-day free trial: 60 days left"; recording a session works.
- [ ] **Trial ends**: set the device's date more than 60 days ahead and reload. The read-only notice shows; saving a session, a student edit, a goal and a group are refused; deleting a session, exporting CSV, a backup and a restore all work.
- [ ] **Buy**: Settings → License → Monthly. Pay with the test card. The purchase page shows the key; "Activate on this device" activates it and the notice goes.
- [ ] **Activate elsewhere**: the same key on two more browsers works; a fourth is refused with the device limit. Removing it from one frees a place.
- [ ] **Renew**: on a Stripe test clock, advance past the renewal. In the database the license's `expires_at` moves on; re-entering the key on the device shows the new date.
- [ ] **Lapse**: cancel in the customer portal and advance the test clock past the period end. With the date moved past that end, the device shows the grace reminder; more than 30 days past it, read-only.
- [ ] **Revoke**: issue a developer code with `admin/issue`, activate it, then `admin/revoke` it. Activating it again is refused with "no longer active"; relaunch the app online and the key is gone from the device, which is read-only unless its free trial is still running (see Revoking above).
- [ ] **Export while lapsed**: with the device read-only, CSV export, printed reports, a backup and restoring that backup all work.
- [ ] **Offline**: with the network off, a licensed device keeps full access.

## Selling

**Clinicians buy for themselves.**
1. They see the plans in Settings → License, which links to Stripe's checkout.
2. After paying, Stripe sends them to `/license-purchased/`. That page asks the license server for their key, shows it with Copy and "Activate on this device" buttons, and then removes the checkout ID from the address bar. It keeps the ID for that tab only (sessionStorage), so the key comes back if the page reloads before the buyer copies it. Checkout returns to the browser, not to a Home Screen app, so the page also says to copy the key into that app. The checkout ID gives the key for 24 hours after the license was created; after that `checkout-key` answers 410 "expired" and the page tells the buyer to contact support with their receipt. For a revoked license it answers 410 "revoked" at any time; `admin/checkout-key` still gives the key.
3. Subscribers cancel or change cards through "Manage subscription", which goes to Stripe's customer portal. Settings → License gives the steps under "Stop automatic renewal", the refund page links there too, and someone on another license (a district's, for example) is reminded that a solo plan of their own keeps renewing. The portal ends the subscription at the end of the paid period.
4. To stop a renewal for a customer who writes in, open their license in the admin app and use **Stop renewal** (`tallymetrics-admin`, README → Stopping a renewal). It does the same as the portal: no refund, and the license runs to the end of the paid period.

### The key email

When Stripe says a checkout was paid, the license server emails the key to the address given at checkout (`worker/licensing/key-email.ts`), through [Resend](https://resend.com). It has been on in production since version 6.14.0 (December 25, 2026), sending from `licenses@mail.tallymetrics.app`. It works only while the `tallymetrics` Worker has both the secret `RESEND_API_KEY` and `LICENSE_EMAIL_FROM` (in `wrangler.jsonc`). Replies go to the contact address. To set it up in a fresh environment (a purchase made while it is off is never emailed later):

1. In Resend, add the domain `mail.tallymetrics.app` (a subdomain, so its records can't affect email for the main address) and add the DNS records it shows to the tallymetrics.app zone in Cloudflare, each set to DNS only. Wait until Resend says Verified. Leave open and click tracking off.
2. Create an API key with sending access only.
3. `npx wrangler secret put RESEND_API_KEY`, or in the Cloudflare dashboard, on the `tallymetrics` Worker.

A failed email never undoes or delays the license. The webhook answers 409, so Stripe delivers the event again and the key is emailed then, for up to 24 hours. Until it works, the delivery shows as failed in Stripe with the reason. An address Resend finds invalid isn't tried again. Each send carries an idempotency key made from the checkout, so repeated deliveries send one email. With `0006-key-emailed.sql` applied, `licenses.key_emailed_at` says when it was sent. To send a key again, use **Email this key** on the license's page in the admin app.

If a buyer loses their key, find the checkout's ID (`cs_…`) in the Stripe dashboard and call the admin route, which has no time limit:
```bash
curl -X POST https://<app address>/api/license/admin/checkout-key \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"sessionId":"cs_…"}'
```
The key is worked out from the checkout, so it can always be recovered. The database holds only its hash and, when the vault secret is set, an encrypted copy.

**Districts buy by quote and invoice.**
1. A district asks for a quote through the contact in Settings → License.
2. Send a quote, then a Stripe invoice (net 30, purchase orders accepted).
3. Once it's paid, create the district as an organization in the admin app (`tallymetrics-admin`), with its seat limit set to the number of clinicians and its term dates. Issue the clinicians' keys there, or, once the district portal is open, invite a district admin to issue them from it. The portal is deployed but not open yet, because its email isn't set up, so issue keys in the admin app until then. Each clinician gets their own key, for up to 3 devices.

The production database accepts these keys since 2026-12-22 (`worker/licensing/migrations/0003-device-default.sql`).

Districts usually also ask for a data privacy agreement, a W-9 and an accessibility statement (the VPAT).

## Refunds

The policy is in [legal/refund-policy.md](legal/refund-policy.md): monthly plans aren't refunded; yearly plans are refunded in full within 30 days of purchase or renewal; districts follow their quote or invoice. Someone who cancels because they don't accept a material change to the Terms gets the unused part back.

To process one:
1. Refund the payment in Stripe.
2. Cancel the subscription **immediately** (not at period end), so it isn't charged again.
3. Revoke the license by its subscription ID (`sub_…`, on the payment's page in Stripe), so the buyer's devices drop it at their next online check (within minutes if the app is open) instead of running a grace period:
   ```bash
   curl -X POST https://<app address>/api/license/admin/revoke \
     -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
     -d '{"subscriptionId":"sub_…"}'
   ```
   For a district, close the organization in the admin app, which revokes all its keys.

## Issuing developer codes

```bash
curl -X POST https://<app address>/api/license/admin/issue \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"plan":"developer","maxDevices":3,"expiresAt":"2027-06-30","note":"QA iPad"}'
```

- The key is shown once, in the reply. Only its hash is kept.
- Leave out `expiresAt` for a code with no end date.
- The same route issues the `lifetime` key for the owner's own account (`{"plan":"lifetime","note":"owner"}`). Lifetime keys are never sold.
- To revoke a key, call `admin/revoke` with `{"key":"TM-…"}`, or, for a bought license, `{"subscriptionId":"sub_…"}` or `{"checkoutSessionId":"cs_…"}`. Devices drop it at their next online check (within minutes if the app is open).
