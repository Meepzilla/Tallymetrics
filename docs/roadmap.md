# Tallymetrics Roadmap

Last updated: December 19, 2026 · Tallymetrics 5.14.0

This is a draft. The "Now" section assumes a district rollout; see Open questions at the end.

## Where Tallymetrics is today

The product is feature-rich and mature: 29 goal types, 900+ goal templates, reports, imports, encryption, WCAG work, and iPad and Android delivery. Recent releases are mostly polish (Students page layout and filters, logo, the Convert flow). The open risks are about adoption, trust and data living on a single device, not missing features.

## Now (next 4–6 weeks): make it safe to roll out

- **District adoption**
  - Settle the hosting question. The live site is on a personal Cloudflare account, and the IT overview lists moving it to a district account as open.
  - Finish the data privacy agreement answers and decide who signs as "Provider".
- **Accessibility**
  - Confirm pinch zoom and VoiceOver on a district iPad.
  - Fix the partial support on the Reports charts.
  - Run an automated scan on features added since 4.6.1 (Notes tab, IEP dates on Reports, Unknown communication function, One Tab at a Time notice, re-entering a session in a new goal type).
  - Update the VPAT to match.
- **Android**: generate and store the release signing key, so APK updates don't depend on a one-time setup.
- **Docs drift**
  - The IT overview and DPA prep say 5.3.0, but the app is at 5.14.0.
  - The goal type count disagrees between docs (28 vs 29).
  - Add a check, or a release-checklist step, so these update with `package.json`.

## Next (1–3 months): reduce data-loss risk without a server

- **Backup nudges**: remind users when the last backup is old, with a "backup due" card on the Dashboard and prompts before destructive actions and at end of year.
- **Scheduled or auto-export**: on Android, use the Capacitor filesystem. On iPad, use a Share-sheet shortcut.
- **Device-to-device transfer**: an encrypted file or QR flow for moving a caseload to a new iPad. Today that means backup, then restore with Replace.
- **Storage health**: show storage usage and whether persistence was granted, and warn when the browser refuses it.
- **Reports**
  - Progress report templates and exports for common district formats.
  - Per-goal and per-reporting-period (quarterly) report presets.
  - Print and PDF layout polish.
- **Test depth**: add end-to-end tests for the main flows (record session, save, report). Today the tests are mostly unit tests on `src/lib/`.

## Later (3–9 months): needs a decision first

- **Caseload scale**: performance with years of sessions (IndexedDB queries, chart rendering) and multi-year or archived students.
- **Sharing with a case manager or team**: a read-only exported summary or encrypted bundle, not accounts.
- **Optional sync**: the biggest strategic choice. It would break the "no server" promise that keeps the privacy agreement simple, so build it only if there is real demand. An end-to-end encrypted design with a user-held key would keep the promise.
- **Broader roles**: OT, PT, special education case managers and school psychologists, using custom goal types and the goal bank.
- **Goal bank refresh**: a process for new banks beyond the one-off CSV import, plus shareable custom goal types.
- **Localization**: only if there is demand (for example Spanish for family-facing reports).

## Ongoing

- Keep releases small, as they are now.
- Do an annual security and accessibility review.
- Keep What's New and the Help page in step with each release.

## Open questions

1. **Who is it for?** If a Lane ESD or district rollout is the plan, keep Now as written. If it is mainly for personal use, drop the district items and favor Next.
2. **Do users ask for sync or multi-device use?** This decides whether Later holds an optional sync feature or stays focused on a single device.
3. **Is Android a real target or a side channel?** This sets how much the signing and filesystem work is worth.
