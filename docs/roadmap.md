# Tallymetrics Roadmap

Last updated: December 25, 2026 · Tallymetrics 6.10.1

This is a draft. The plan is now to sell Tallymetrics to clinicians and districts; the "Now" section still covers what a district reviewing it will ask for. See Open questions at the end.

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

The product is feature-rich and mature: 30 goal types, 900+ goal templates, reports, imports, encryption, WCAG work, and iPad and Android delivery. Recent releases added session and SOAP notes, a simpler goal type picker, a Custom theme and Quick Backup, along with many fixes. The open risks are about adoption, trust, data living on a single device, and how the app is paid for.

## Now (next 4–6 weeks): make it safe to roll out

| Item | Owner | Size |
| --- | --- | --- |
| **Hosting:** move the live site from a personal Cloudflare account to a district account, or document why it stays. | District IT, Developer | M |
| **Data privacy agreement:** finish the answers in `data-privacy-agreement-prep.md` and decide who signs as "Provider". | District IT | S |
| **iPad accessibility check:** confirm pinch zoom and VoiceOver on a district iPad, including the goal type builder. | Accessibility reviewer | S |
| **Reports chart accessibility:** done in 5.15.0. Every Reports chart has a name that says what it shows and a "Show data as table" button that swaps it for a table of the same figures. | Developer | L, done |
| **Accessibility scan of newer features:** the Unknown function chart, the Count emerging forms switch, the Notes tab in the other themes (it was scanned in Dark only), and everything added since 5.3.1, including the licensing screens. (IEP dates on Reports, the One Tab at a Time notice and re-entering a session in a new goal type were scanned on 5.3.0.) Update the VPAT to match. | Developer, Accessibility reviewer | M |
| **Android release key:** generate the release signing key and store it in the repository's secrets and a password manager. | Developer | S |
| **Docs drift:** keep `it-overview.md` and `data-privacy-agreement-prep.md` up to date with each release, and add a test or release-checklist step so they track `package.json`. | Developer | S |

## Next (1–3 months)

### Licensing and subscriptions

Sell Tallymetrics to individual clinicians by subscription, and to districts by quote and invoice, without ever sending student data anywhere.

Status: **on in production** (`LICENSING_ENABLED` is `true`, Stripe live mode). Solo checkout is off until the Terms, refund policy and support email are published. [licensing.md](licensing.md) has the design as built, the staging setup and the launch steps.

| Item | Owner | Size |
| --- | --- | --- |
| **Decide the model:** done. $24/month or $219/year by card; districts $199 per clinician per year by quote and invoice (no separate school tier); a 60-day free trial (no card); 3 devices per key, for individuals and district clinicians; a lapsed license is read-only after a 30-day grace period, with viewing, export, backup, restore and delete always allowed. Lifetime is not sold (owner's own key only). | Developer, SLP lead | S, done |
| **License server, database and Stripe webhook:** done. Monthly and yearly checkouts, renewals and cancellations; a paused or past-due subscription is not extended, and a cancelled one stays cancelled when Stripe's events arrive out of order. Hardened in 5.15.1 after code review: an ended key takes no new device, the device limit holds under parallel activations, and a checkout's key is shown from its link for 24 hours only (admin recovery after that). | Developer | L, done |
| **Key activation, trial and enforcement in the app:** done. License card, purchase page, signed offline token, trial and read-only enforcement with a banner. Since 5.15.1, removing the stored trial start on a device with students doesn't restart the trial. | Developer | L, done |
| **District and complimentary keys:** district clinicians each get their own key from the district's seat pool, issued in the admin app or district portal; the license server checks the district's status and term end at every check-in. The production database accepts these keys since 2026-12-22. Left: launch the district portal in production. Complimentary keys: done, issued by hand through `admin/issue`. A revoked key leaves devices at their next online check, with no grace period. | Developer | M |
| **Staging:** Stripe sandbox (products, payment links, portal, webhook) and the staging signing keys are done, and the staging database is created and bound in `wrangler.staging.jsonc`. Left: the Worker secrets, the `staging/licensing` branch, deploy, and the end-to-end checklist. | Developer | M |
| **Legal documents:** drafts of the Terms of Service and refund policy are in [legal/](legal/README.md) and on draft pages in the app; the in-app Privacy Notice has a Licenses and payments section. Left: lawyer review and confirming the prefilled decisions (such as the governing law and support email), and switching the in-app Terms page to Tallymetrics LLC once it is filed and in effect. | Developer | M |
| **Optional usage analytics:** proposed, not built. Off by default, with a district switch and a yes from each clinician ([spec](usage-analytics-spec.md); draft DPA, Section 3.7). Settle the DPA clause before a district signs. | Developer | L |
| **Read-only screens:** after the trial, editors refuse on save with a notice; show them as read-only instead. | Developer | M |
| **Production launch:** licensing has been on since December 20, 2026. Left: turn solo checkout back on once the legal documents are published ([steps](licensing.md#solo-checkout-is-off)), and issue the owner's lifetime key if that isn't done yet. | Developer | S |

### Launch readiness (business)

Not code, but each blocks taking money.

| Item | Owner | Size |
| --- | --- | --- |
| **Business setup:** file Tallymetrics LLC (Oregon, effective January 1, 2027; not filed yet), a business bank account in the LLC's live Stripe account, and sales tax settings (Stripe Tax). | Developer | M |
| **Web address:** move the app to tallymetrics.app ([steps](#moving-to-tallymetricsapp)). Best done before selling, while few devices have data at the current address. | Developer | S |
| **Lawyer review** of the Terms, refund policy and Privacy Notice, including Oregon's automatic renewal law. | Developer | M |
| **Support:** confirm and publish the support email. The district quote contact is set in `plans.ts`. | Developer | S |
| **District sales kit:** an updated IT overview and DPA answers (the licensing sections are drafted), a W-9, the VPAT, and a one-page PDF. | Developer, District IT | M |
| **Marketing:** a landing page (screenshots, pricing, the privacy pitch, a free-trial link), a short demo video, and a paid pilot with SLPs for testimonials. | Developer, SLP lead | L |

**Things to keep in mind**

- If the Android app is ever listed on Google Play, Play's billing rules apply to in-app purchases. Selling only on the website avoids this while the APK is installed directly.

### Moving to tallymetrics.app

A browser keeps each web address's data separate, so **a device's students and sessions don't follow it to the new address**. Each person moves their own data with a backup file. Don't redirect the current address to the new one until everyone has moved: a redirect would leave them unable to open the app that holds their data.

1. Register tallymetrics.app and add it to the Cloudflare account that hosts the app.
2. Add it to the `tallymetrics` Worker as a custom domain. Keep the workers.dev address on. Both then serve the same app and the same license server.
3. On each device: at the current address, save a full backup (Settings) and check that the file is there. Then remove the license from the device, which frees its place. Open tallymetrics.app, restore the backup, enter the license key, set a passcode and add the app to the Home Screen again. Check the students and sessions before deleting anything at the old address.
4. Set the success URL of each Stripe Payment Link to the new address ([licensing.md](licensing.md#turning-it-on)). The Android app isn't affected by the move.
5. Change the address in the README, SECURITY.md, the [IT overview](it-overview.md) and the [data privacy prep page](data-privacy-agreement-prep.md), and remove the "planned" notes from the [legal drafts](legal/README.md).
6. Tell district IT to allow tallymetrics.app, if they filter web addresses.

### Data safety without a server

| Item | Owner | Size |
| --- | --- | --- |
| **Backup nudges:** the Dashboard already shows a reminder when the last backup is more than 7 days old. The delete, restore and passcode screens already say to back up first. Left: a backup button in the delete and restore dialogs, and a prompt at end of year. | Developer | M |
| **Scheduled export:** Capacitor Filesystem on Android, and a Share-sheet shortcut on iPad. | Developer | M |
| **Device-to-device transfer:** an encrypted file or QR flow for moving a caseload to a new iPad, replacing backup then restore with Replace. | Developer | L |
| **Storage health:** Settings already shows storage use. Left: show whether persistent storage was granted, and warn when the browser refuses it. | Developer | S |

### Reports and quality

| Item | Owner | Size |
| --- | --- | --- |
| **Progress report templates** for common district formats. | Developer, SLP lead | L |
| **Report presets** per goal and per reporting period (quarterly). | Developer | M |
| **Print and PDF layout polish.** | Developer | M |
| **End-to-end tests** for the main flows (record a session, save it, see it in a report). Today the tests are mostly unit tests; the browser tests cover only security and the move to new storage names. | Developer | L |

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

1. **Who is it for?** Decided: sold to individual clinicians and districts.
2. **Who buys it?** Decided: individual clinicians by card; districts by quote and invoice.
3. **Do users ask for sync or multi-device use?** This decides whether Later holds an optional sync feature or stays focused on a single device.
4. **Is Android a real target or a side channel?** This sets how much the signing and filesystem work is worth, and whether Google Play billing rules apply.
