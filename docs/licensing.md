# Licensing

Status: **built, not turned on.** One constant, `LICENSING_ENABLED` in `src/lib/licensing/config.ts`, is `false`, so the shipped app behaves exactly as before: full access for everyone, no License card, no license requests, nothing stored. The Worker's `/api/license/` routes answer 404.

There is no other way to turn licensing on or off: no environment variable, URL parameter, localStorage value, special key or developer mode. `license-entitlement.test.ts` fails if the switch is changed without updating that test, or if the licensing code reads an environment variable or the address bar. The locked, grace and expired states are exercised only in tests, which pass `enabled: true`.

## How it works

- **License server**: `worker/licensing/` runs on the app's existing Cloudflare Worker, under `/api/license/`. It is on the app's own address, so the Content Security Policy (`connect-src 'self'`) is unchanged.
- **Database**: Cloudflare D1 (`worker/licensing/schema.sql`) holds licenses and the devices they are active on. It holds no student data, names, email addresses or card details. Keys are stored only as SHA-256 hashes.
- **Plans**: `monthly`, `yearly`, `lifetime`, `site` (district, many devices) and `developer` (issued by hand, no payment).
- **Payments**: Stripe webhooks keep the database in step with checkouts, renewals, cancellations and refunds (`worker/licensing/stripe.ts`).
- **On the device**: the app activates a key and keeps a token signed by the server (ECDSA P-256). The app checks the token with the public key built into it, so licensing works offline.
  - **Subscriptions**: the token runs to the end of the paid period.
  - **Lifetime, site and developer keys**: the token lasts 180 days, or until the key's own end date if that comes sooner.
  - **Grace period**: a license keeps working for 30 days after its token expires.
  - **Refresh**: the app asks for a fresh token when online once its token is a week old.
- **What is sent**: the license key, a random device ID and the app version. Never student data (`license-client.test.ts` checks this).
- **Entitlement**: `src/lib/licensing/entitlement.ts` is the single place enforcement is decided. While licensing is off it always gives full access.
  - An active license gives full access, and a license in its grace period gives full access with a reminder.
  - No license, or an invalid or expired one, makes the app read-only.
  - Viewing, backup, export and deleting one's own data are always allowed.
- **No developer mode**: the app has no built-in switch that unlocks it. Its code is public, so a switch would be a free license for everyone. Developers and testers use a **developer code**, a `developer` license issued from the database that can be limited by date and device count, and revoked.

## Not built yet

- **Wiring enforcement into screens**: the entitlement states exist, but no screen uses them yet. When licensing is turned on, Data Entry and the editors would check `currentEntitlement().canEdit`.
- **Purchase pages**: a page that shows the buyer their key after checkout (it would call `checkout-key` with the `session_id` Stripe adds to the success URL), and pricing and checkout links.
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
   - Make the products, and a Payment Link for each, with metadata `plan` set to `monthly`, `yearly` or `lifetime`.
   - Add a webhook endpoint at `https://<app address>/api/license/stripe-webhook` for these events:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`
     - `charge.refunded`
5. **Turn on the server**: set the Worker variable `LICENSING_ENABLED` to `true`.
6. **Turn on the app**: in a reviewed pull request, set `LICENSING_ENABLED` to `true` in `src/lib/licensing/config.ts` and update `license-entitlement.test.ts` to match. The License card appears in Settings.

To try the whole flow before launch, do steps 1–5, then make that change on a branch (its preview build shows the card) and issue yourself a developer code. Don't merge it until launch.

## Issuing developer codes

```bash
curl -X POST https://<app address>/api/license/admin/issue \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"plan":"developer","maxDevices":3,"expiresAt":"2027-06-30","note":"QA iPad"}'
```

- The key is shown once, in the reply. Only its hash is kept.
- Leave out `expiresAt` for a code with no end date.
- The same route issues `site` and `lifetime` keys, for example for a district paying by purchase order.
- To revoke a key, call `admin/revoke` with `{"key":"TM-…"}`.
