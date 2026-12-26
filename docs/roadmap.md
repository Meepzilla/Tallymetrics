# Tallymetrics Roadmap

Last updated: December 25, 2026 · Tallymetrics 6.14.3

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

The product is feature-rich and mature: 30 goal types, more than 1,100 goal templates, reports, imports, encryption, WCAG work, and delivery as an iPad Home Screen app or in any browser (the Android app is paused). Recent releases added session and SOAP notes, a simpler goal type picker, a Custom theme and Quick Backup, along with many fixes. The open risks are about adoption, trust, data living on a single device, and how the app is paid for.

## Now (next 4–6 weeks): make it safe to roll out

| Item | Owner | Size |
| --- | --- | --- |
| **Hosting:** move the live site from a personal Cloudflare account to a district account, or document why it stays. | District IT, Developer | M |
| **Data privacy agreement:** finish the draft ([legal/data-privacy-agreement-DRAFT.md](legal/data-privacy-agreement-DRAFT.md)) and its open decisions, have a lawyer review it, and ask district IT the questions in `data-privacy-agreement-prep.md`. The Provider is Tallymetrics LLC once it is filed and in effect; until then, Devin Lewis, doing business as Tallymetrics. | District IT | S |
| **iPad accessibility check:** confirm pinch zoom and VoiceOver on a district iPad, including the goal type builder. | Accessibility reviewer | S |
| **Reports chart accessibility:** done in 5.15.0. Every Reports chart has a name that says what it shows and a "Show data as table" button that swaps it for a table of the same figures. | Developer | L, done |
| **Accessibility scan of newer features:** the Unknown function chart, the Count emerging forms switch, the Notes tab in the other themes (it was scanned in Dark only), and everything added since 5.3.1, including the licensing screens. (IEP dates on Reports, the One Tab at a Time notice and re-entering a session in a new goal type were scanned on 5.3.0.) Update the VPAT to match. | Developer, Accessibility reviewer | M |
| **Docs drift:** keep `it-overview.md` and `data-privacy-agreement-prep.md` up to date with each release, and add a test or release-checklist step so they track `package.json`. | Developer | S |

## Next (1–3 months)

### Licensing and subscriptions

Sell Tallymetrics to individual clinicians by subscription, and to districts by quote and invoice, without ever sending student data anywhere.

Status: **on in production** (`LICENSING_ENABLED` is `true`, Stripe live mode). Solo checkout is on since December 25, 2026; the lawyer review of the Terms and refund policy is still to do. [licensing.md](licensing.md) has the design as built, the staging setup and the launch steps.

| Item | Owner | Size |
| --- | --- | --- |
| **Decide the model:** done. $24/month or $219/year by card; districts $199 per clinician per year by quote and invoice (no separate school tier); a 60-day free trial (no card); 3 devices per key, for individuals and district clinicians; a lapsed license is read-only after a 30-day grace period, with viewing, export, backup, restore and delete always allowed. Lifetime is not sold (owner's own key only). | Developer, SLP lead | S, done |
| **License server, database and Stripe webhook:** done. Monthly and yearly checkouts, renewals and cancellations; a paused or past-due subscription is not extended, and a cancelled one stays cancelled when Stripe's events arrive out of order. Hardened in 5.15.1 after code review: an ended key takes no new device, the device limit holds under parallel activations, and a checkout's key is shown from its link for 24 hours only (admin recovery after that). | Developer | L, done |
| **Key activation, trial and enforcement in the app:** done. License card, purchase page, signed offline token, trial and read-only enforcement with a banner. Since 5.15.1, removing the stored trial start on a device with students doesn't restart the trial. | Developer | L, done |
| **District and complimentary keys:** district clinicians each get their own key from the district's seat pool, issued in the admin app or district portal; the license server checks the district's status and term end at every check-in. The production database accepts these keys since 2026-12-22. Left: open the district portal. It is deployed but not open yet, because its email isn't set up. Complimentary keys: done, issued by hand through `admin/issue`. A revoked key leaves devices at their next online check, with no grace period. | Developer | M |
| **Staging:** Stripe sandbox (products, payment links, portal, webhook) and the staging signing keys are done, and the staging database is created and bound in `wrangler.staging.jsonc`. Left: the Worker secrets, the `staging/licensing` branch, deploy, and the end-to-end checklist. | Developer | M |
| **Legal documents:** the Terms of Service, refund policy and Privacy Notice have been in effect since December 25, 2026 ([legal/](legal/README.md)). Left: lawyer review, and changing the party to Tallymetrics LLC once it is filed and in effect. | Developer | M |
| **Optional usage analytics:** proposed, not built. Off by default, with a district switch and a yes from each clinician ([spec](usage-analytics-spec.md); draft DPA, Section 3.7). Settle the DPA clause before a district signs. | Developer | L |
| **Read-only screens:** after the trial, editors refuse on save with a notice; show them as read-only instead. | Developer | M |
| **Production launch:** licensing has been on since December 20, 2026. Solo checkout is back on ([details](licensing.md#solo-checkout)). Left: the lawyer review, sales tax settings, and issue the owner's lifetime key if that isn't done yet. | Developer | S |

### Launch readiness (business)

Not code, but needed for selling. Solo checkout is already on.

| Item | Owner | Size |
| --- | --- | --- |
| **Business setup:** file Tallymetrics LLC (Oregon, effective January 1, 2027; not filed yet), a business bank account in the LLC's live Stripe account, and sales tax settings (Stripe Tax). | Developer | M |
| **Web address:** finish the move to app.tallymetrics.app ([steps](#moving-to-apptallymetricsapp)) while few devices have data at the old address. | Developer | S |
| **Lawyer review** of the Terms, refund policy and Privacy Notice, including Oregon's automatic renewal law. | Developer | M |
| **Support:** done. The support and district quote contact is devinllewis+tallymetrics@pm.me, published in the Terms, refund policy, Privacy Notice and Settings → License. | Developer | S, done |
| **District sales kit:** an updated IT overview and DPA answers (the licensing sections are drafted), a W-9, the VPAT, and a one-page PDF. | Developer, District IT | M |
| **Marketing:** the landing page is live at https://tallymetrics.app. Left: replace its own privacy, terms and refund texts with links to the app's pages and correct its cookie policy and accessibility statement ([legal/](legal/README.md)), a short demo video, and a paid pilot with SLPs for testimonials. | Developer, SLP lead | L |

**Things to keep in mind**

- If the Android app is ever listed on Google Play, Play's billing rules apply to in-app purchases. Selling only on the website avoids this while the APK is installed directly.

### Moving to app.tallymetrics.app

The app is at app.tallymetrics.app. tallymetrics.app is the marketing page, and tallymetrics.org forwards to it.

A browser keeps each web address's data separate, so **a device's students and sessions don't follow it to the new address**. Each person moves their own data with a backup file. Don't redirect the old address (tallymetrics.devinllewis-git.workers.dev) to the new one until everyone has moved: a redirect would leave them unable to open the app that holds their data.

1. Done: both domains bought, and app.tallymetrics.app added to the `tallymetrics` Worker as a custom domain. The workers.dev address stays on, with the same app and license server.
2. Done: the old address shows a notice with the steps for moving (`src/components/MoveNotice.tsx`).
3. On each device, follow that notice: add the new address to the Home Screen and set a passcode, back up at the old address, restore at the new one with **Replace All Data**, enter the license key, check everything, set the school name and school year again (they aren't in the backup), and only then remove the license at the old address.
4. Done: both live Stripe Payment Links send buyers to `https://app.tallymetrics.app/license-purchased/?session_id={CHECKOUT_SESSION_ID}`. The webhook can stay on the old address while that is on. The Android app isn't affected by the move.
5. Tell district IT to allow app.tallymetrics.app, if they filter web addresses.

### Data safety without a server

| Item | Owner | Size |
| --- | --- | --- |
| **Backup nudges:** the Dashboard already shows a reminder when the last backup is more than 7 days old. The delete, restore and passcode screens already say to back up first. Left: a backup button in the delete and restore dialogs, and a prompt at end of year. | Developer | M |
| **Scheduled export:** a Share-sheet shortcut on iPad (and Capacitor Filesystem on Android, if that app is taken up again). | Developer | M |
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
4. **Is Android a real target or a side channel?** Decided for now: paused on 25 December 2026. It isn't supported or updated, and its build runs only by hand. Taking it up again means building license activation for it first.
