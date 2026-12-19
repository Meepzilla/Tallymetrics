# Tallymetrics Roadmap

Last updated: December 19, 2026 · Tallymetrics 5.14.0

This is a draft. The "Now" section assumes a district rollout; see Open questions at the end.

**Owners** are roles, not names; put a person against each role when one is decided.

- **Developer**: builds and releases the app.
- **District IT**: hosting, data privacy agreement, device management.
- **SLP lead**: a practicing clinician who checks clinical fit and tests on real caseloads.
- **Accessibility reviewer**: a screen-reader user or trained tester, on a district iPad.

**Sizes** are rough, for one developer working part-time on the app:

| Size | Effort |
| --- | --- |
| S | 1–2 days |
| M | up to 1 week |
| L | 2–4 weeks |
| XL | more than a month |

## Where Tallymetrics is today

The product is feature-rich and mature: 29 goal types, 900+ goal templates, reports, imports, encryption, WCAG work, and iPad and Android delivery. Recent releases are mostly polish (Students page layout and filters, logo, the Convert flow). The open risks are about adoption, trust, data living on a single device, and how the app is paid for.

## Now (next 4–6 weeks): make it safe to roll out

| Item | Owner | Size |
| --- | --- | --- |
| **Hosting:** move the live site from a personal Cloudflare account to a district account, or document why it stays. | District IT, Developer | M |
| **Data privacy agreement:** finish the answers in `data-privacy-agreement-prep.md` and decide who signs as "Provider". | District IT | S |
| **iPad accessibility check:** confirm pinch zoom and VoiceOver on a district iPad, including the goal type builder. | Accessibility reviewer | S |
| **Reports chart accessibility:** fix the partial support on the Reports charts. | Developer | L |
| **Accessibility scan of newer features:** Notes tab, IEP dates on Reports, Unknown communication function, One Tab at a Time notice, re-entering a session in a new goal type. Update the VPAT to match. | Developer, Accessibility reviewer | M |
| **Android release key:** generate the release signing key and store it in the repository's secrets and a password manager. | Developer | S |
| **Docs drift:** bring `it-overview.md` and `data-privacy-agreement-prep.md` up to 5.14.0, fix the goal type count (28 vs 29), and add a test or release-checklist step so they track `package.json`. | Developer | S |

## Next (1–3 months)

### Licensing and subscriptions

Connect the app to subscription keys held in a database, kept in step with payments for monthly, yearly and lifetime plans.

Status: the license server, database schema, Stripe webhook, developer codes, the License card, the 30-day trial and read-only enforcement are built and tested, but not turned on. A staging Worker config and end-to-end checklist are ready; the staging database, signing keys and Stripe test setup are not created yet. See [licensing.md](licensing.md) for what remains and how to turn it on.

| Item | Owner | Size |
| --- | --- | --- |
| **Decide the model:** decided. Clinicians buy $20/month or $199/year by card; schools ($179) and districts ($149 per clinician per year) buy by quote and invoice; a 30-day no-card trial; 5 devices per key; a lapsed license is read-only with export always allowed. Lifetime is not sold (owner's own key only). | Developer, SLP lead | S, done |
| **Purchase flow for clinicians:** built, behind the switch. Plans and Buy links in Settings → License, the `/license-purchased/` page that shows and activates the key, and a Manage subscription link. Needs the Stripe Payment Links. | Developer | M |
| **Payments and the license database:** a payment provider's checkout and customer portal, a database of licenses, and a webhook that keeps each license's plan and expiry in step with payments, renewals and cancellations. | Developer | L |
| **Key activation in the app:** an Enter License Key screen in Settings, activation and a periodic check against the database, a signed license token kept on the device, and a grace period offline. | Developer | L |
| **Plan limits and lapse behavior:** built, behind the switch. Read-only after the trial or grace period: adding and changing are refused with a notice, and a banner on every page explains; viewing, backup, restore, export and delete always work. Next: show editors as read-only instead of refusing on save. | Developer, SLP lead | M |
| **District licenses:** one key for many seats, seat counts, and a way for an admin to issue and revoke seats. | Developer, District IT | L |
| **Developer and complimentary codes:** keys issued from the database with no payment, for the developer, testers, pilot users and comps. Each can be limited by date and device count, and revoked. A small admin page or script issues them. | Developer | M |
| **Privacy and policy updates:** the Privacy Notice, IT overview, DPA prep and security docs must describe the new network call and the billing data held. | Developer, District IT | M |

**Proposed design**

- **Database:** Cloudflare D1, on the same account as the live site. A `licenses` table holds the key (stored as a hash), the plan (`monthly`, `yearly`, `school`, `site`, `lifetime` or `developer`), the status, `expires_at` (empty for lifetime), the seat limit, the payment provider's customer and subscription IDs, and the last webhook event.
- **Payments:** Stripe (or Paddle or Lemon Squeezy, if a merchant of record is wanted to handle sales tax). Monthly and yearly plans are subscriptions; lifetime is a one-time payment. A webhook endpoint on the existing Worker (`worker/index.js`) updates the database on each paid, renewed, refunded or cancelled event, and is verified by the provider's signature.
- **Activation API:** `POST /api/license/activate` and `POST /api/license/refresh` on the same Worker. Being on the app's own address keeps the current Content Security Policy (`connect-src 'self'`) as it is.
- **Offline-first token:** the Worker returns a token signed with an Ed25519 key, holding the plan, its expiry and a device ID. The app checks the signature with a public key built into the app, so it works offline. It refreshes when online, about once a week. Grace periods: 30 days past expiry for monthly and yearly plans. A lifetime token never expires.
- **No student data:** license calls carry only the key, a random device ID and the app version. Nothing typed about students is sent. This is what keeps the privacy agreement simple, so it needs a test that inspects the request body.
- **Developer codes live in the database, never in the app:** the app's code is public and served as static files, so a code or bypass built into it could be read and shared by anyone. A developer code is a `developer` row with no payment IDs, an optional expiry and a device cap. It goes through the same activation as a paid key and can be revoked. The admin endpoint that issues codes needs its own secret, held only in the Worker's settings.
- **Abuse limits:** a cap on active devices per key, rate limiting on activation, and revoking a key from the database.

**Tensions to settle first**

- The IT overview, DPA prep and Privacy Notice say "no server, no accounts". Licensing adds a server that holds billing data (name, email and payment status, though never card numbers or student data). The docs and District IT must be updated before this ships.
- Districts usually pay by purchase order and invoice, not by card. A site license issued by hand may matter more than self-serve checkout.
- If the Android app is ever listed on Google Play, Play's billing rules apply to in-app purchases. Selling only on the website avoids this while the APK is installed directly.

### Data safety without a server

| Item | Owner | Size |
| --- | --- | --- |
| **Backup nudges:** a "backup due" card on the Dashboard when the last backup is old, and prompts before destructive actions and at end of year. | Developer | M |
| **Scheduled export:** Capacitor Filesystem on Android, and a Share-sheet shortcut on iPad. | Developer | M |
| **Device-to-device transfer:** an encrypted file or QR flow for moving a caseload to a new iPad, replacing backup then restore with Replace. | Developer | L |
| **Storage health:** show storage use and whether persistent storage was granted, and warn when the browser refuses it. | Developer | S |

### Reports and quality

| Item | Owner | Size |
| --- | --- | --- |
| **Progress report templates** for common district formats. | Developer, SLP lead | L |
| **Report presets** per goal and per reporting period (quarterly). | Developer | M |
| **Print and PDF layout polish.** | Developer | M |
| **End-to-end tests** for the main flows (record a session, save it, see it in a report). Today the tests are mostly unit tests on `src/lib/`. | Developer | L |

## Later (3–9 months): needs a decision first

| Item | Owner | Size |
| --- | --- | --- |
| **Caseload scale:** performance with years of sessions (IndexedDB queries, chart rendering), and multi-year or archived students. | Developer | L |
| **Sharing with a case manager or team:** a read-only exported summary or encrypted bundle, not accounts. | Developer, SLP lead | L |
| **Optional sync:** the biggest strategic choice. Build it only on real demand, end-to-end encrypted with a key the user holds, so the host never reads student data. It could use the licensing Worker and database for identity. | Developer, District IT | XL |
| **Broader roles:** OT, PT, special education case managers and school psychologists, using custom goal types and the goal bank. | SLP lead, Developer | L |
| **Goal bank refresh:** a process for new banks beyond the one-off CSV import, plus shareable custom goal types. | Developer, SLP lead | M |
| **Localization:** only if there is demand (for example Spanish for family-facing reports). | Developer | XL |

## Ongoing

| Item | Owner | Size |
| --- | --- | --- |
| Keep releases small, as they are now. | Developer | n/a |
| Annual security and accessibility review. | Developer, Accessibility reviewer | M per year |
| Keep What's New and the Help page in step with each release. | Developer | n/a |

## Open questions

1. **Who is it for?** If a Lane ESD or district rollout is the plan, keep Now as written. If it is mainly for personal use, drop the district items and favor Next.
2. **Who buys it?** Decided: both. Individual clinicians pay by card, and districts pay by quote and invoice. Before selling to districts, confirm ownership and conflict-of-interest rules with your employer.
3. **Do users ask for sync or multi-device use?** This decides whether Later holds an optional sync feature or stays focused on a single device.
4. **Is Android a real target or a side channel?** This sets how much the signing and filesystem work is worth, and whether Google Play billing rules apply.
