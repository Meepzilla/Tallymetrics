# Tallymetrics Roadmap

Last updated: December 20, 2026 · Tallymetrics 5.15.1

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

The product is feature-rich and mature: 30 goal types, 900+ goal templates, reports, imports, encryption, WCAG work, and iPad and Android delivery. Recent releases are mostly polish (Students page layout and filters, logo, the Convert flow). The open risks are about adoption, trust, data living on a single device, and how the app is paid for.

## Now (next 4–6 weeks): make it safe to roll out

| Item | Owner | Size |
| --- | --- | --- |
| **Hosting:** move the live site from a personal Cloudflare account to a district account, or document why it stays. | District IT, Developer | M |
| **Data privacy agreement:** finish the answers in `data-privacy-agreement-prep.md` and decide who signs as "Provider". | District IT | S |
| **iPad accessibility check:** confirm pinch zoom and VoiceOver on a district iPad, including the goal type builder. | Accessibility reviewer | S |
| **Reports chart accessibility:** done in 5.15.0. Every Reports chart has a name that says what it shows and a "Show data as table" button that swaps it for a table of the same figures. | Developer | L, done |
| **Accessibility scan of newer features:** Notes tab, IEP dates on Reports, Unknown communication function, One Tab at a Time notice, re-entering a session in a new goal type. Update the VPAT to match. | Developer, Accessibility reviewer | M |
| **Android release key:** generate the release signing key and store it in the repository's secrets and a password manager. | Developer | S |
| **Docs drift:** bring `it-overview.md` and `data-privacy-agreement-prep.md` up to 5.15.1, fix the goal type count (28 vs 29), and add a test or release-checklist step so they track `package.json`. | Developer | S |

## Next (1–3 months)

### Licensing and subscriptions

Sell Tallymetrics to individual clinicians by subscription, and to districts by quote and invoice, without ever sending student data anywhere.

Status: **on in production** (`LICENSING_ENABLED` is `true`, Stripe live mode). [licensing.md](licensing.md) has the design as built, the staging setup and the launch steps.

| Item | Owner | Size |
| --- | --- | --- |
| **Decide the model:** done. $24/month or $219/year by card; districts $199 per clinician per year by quote and invoice (no separate school tier); a 60-day free trial (no card); 3 devices per individual key, 3 per district clinician; a lapsed license is read-only after a 30-day grace period, with viewing, export, backup, restore and delete always allowed. Lifetime is not sold (owner's own key only). | Developer, SLP lead | S, done |
| **License server, database and Stripe webhook:** done, behind the switch. Monthly and yearly checkouts, renewals and cancellations; a paused or past-due subscription is not extended, and a cancelled one stays cancelled when Stripe's events arrive out of order. Hardened in 5.15.1 after code review: an ended key takes no new device, the device limit holds under parallel activations, and a checkout's key is shown from its link for 24 hours only (admin recovery after that). | Developer | L, done |
| **Key activation, trial and enforcement in the app:** done, behind the switch. License card, purchase page, signed offline token, trial and read-only enforcement with a banner. Since 5.15.1, removing the stored trial start on a device with students doesn't restart the trial. | Developer | L, done |
| **District and complimentary keys:** district clinicians each get their own key from the district's seat pool, issued in the admin app or district portal; the license server checks the district's status and term end at every check-in. The production database accepts these keys since 2026-12-22. Left: launch the district portal in production. Complimentary keys: done, issued by hand through `admin/issue`. A revoked key leaves devices at their next online check, with no grace period. | Developer | M |
| **Staging:** Stripe sandbox (products, payment links, portal, webhook) and the staging signing keys are done; the staging database is reported created. Left: its binding, the Worker secrets, the `staging/licensing` branch, deploy, and the end-to-end checklist. | Developer | M |
| **Legal documents:** drafts of the Terms of Service and refund policy are in [legal/](legal/README.md); the in-app Privacy Notice gains a Licenses and payments section automatically when licensing is turned on. Left: lawyer review and the placeholders (business name, support email). | Developer | M |
| **Read-only screens:** after the trial, editors refuse on save with a notice; show them as read-only instead. | Developer | M |
| **Production launch:** production keys, database and secrets; live Stripe products, links, portal and webhook; a reviewed pull request that turns licensing on; the owner's lifetime key. | Developer | M |

### Launch readiness (business)

Not code, but each blocks taking money.

| Item | Owner | Size |
| --- | --- | --- |
| **Employer clearance:** written confirmation from the employer that the developer owns Tallymetrics and may sell it, and how conflict-of-interest rules apply, above all to districts the employer serves. Do this first. | Developer | S |
| **Business setup:** a legal entity (or a sole proprietorship with an EIN), a business bank account in the live Stripe account, and sales tax settings (Stripe Tax). | Developer | M |
| **Lawyer review** of the Terms, refund policy and Privacy Notice, including Oregon's automatic renewal law. | Developer | M |
| **Support:** a support email, and the district quote contact in `plans.ts`. | Developer | S |
| **District sales kit:** an updated IT overview and DPA answers (the licensing sections are drafted), a W-9, the VPAT, and a one-page PDF. | Developer, District IT | M |
| **Marketing:** a landing page (screenshots, pricing, the privacy pitch, a free-trial link), a short demo video, and a paid pilot with SLPs outside the employer's districts for testimonials. | Developer, SLP lead | L |

**Things to keep in mind**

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

1. **Who is it for?** Decided: sold to individual clinicians and districts. A Lane ESD rollout is now one possible customer, subject to the employer clearance above.
2. **Who buys it?** Decided: individual clinicians by card; districts by quote and invoice. Before selling at all, confirm ownership and conflict-of-interest rules with your employer.
3. **Do users ask for sync or multi-device use?** This decides whether Later holds an optional sync feature or stays focused on a single device.
4. **Is Android a real target or a side channel?** This sets how much the signing and filesystem work is worth, and whether Google Play billing rules apply.
