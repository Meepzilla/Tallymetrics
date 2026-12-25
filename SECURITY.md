# Security Policy

## Supported versions

The live app at https://app.tallymetrics.app (built from `master`) is supported. Older builds are not: update to the latest and check whether the problem is still there before reporting it. The Android app is paused and isn't supported or updated.

## Reporting a vulnerability

Email devinllewis+tallymetrics@pm.me with a description of the problem, the steps to reproduce it, and the version or date of the build you tested. Include screenshots or a short recording if they help.

Do not include real student data in a report. Use invented names and example goals.

Do not disclose the problem publicly until it is fixed. I will acknowledge your report, confirm the issue, and let you know when a fix is out. If you want credit for the report, say so and I will name you in the changelog.

## Scope

The web app is in scope, including the passcode and PIN protection, encrypted storage, backups, imports and exports, and the build and hosting setup.

## What the app does with your data

The app runs entirely on the device. There is no account, no server receives student data, and student data is never sent anywhere. A vulnerability report never needs to include student data, and one that does will be deleted.

**Licensing.** Paid licensing is on in production. The app contacts a license server on its own address (`/api/license/`, a Cloudflare Worker with a D1 database), sending only the license key, a random device ID, the app version and the kind of device and browser (and Stripe's checkout reference just after a purchase), never student data. When a free trial is running it also sends the day the trial started, once for each trial, and the server keeps a total per day. For a trial that starts in 6.11.0 or later it also sends the device's random ID, the start day and the kind of device and browser, unless that is turned off in Settings → License; the server keeps that record for up to 24 months. Keys are looked up by SHA-256 hash, and where the vault secret is set a purchase key also has an AES-GCM encrypted copy, so the private admin app can show a lost key again; the secret that opens it is held as a Worker secret by the services that write or read these copies, never in the database; the device keeps an ECDSA P-256 signed token checked offline against a public key built into the app; Stripe webhooks are verified by signature; the admin routes need a separate token. The license server, the Stripe webhook, the admin routes and the district portal (a separate Worker on the same database, not open yet) are in scope. See `docs/licensing.md`.

## Security practices

- Passcode protection encrypts student data, goal templates, groups, behavior and communication function lists and custom goal types with AES-256-GCM. A random data key is wrapped by a key derived from the passcode (PBKDF2-SHA-256, 600,000 rounds) and by a one-time 160-bit recovery key; neither the passcode nor the recovery key is stored.
- Repeated wrong passcodes, recovery keys or Access PINs lock the screen for a growing time (1, 5, 15, then 60 minutes from the 5th wrong try in a row), with a separate count for each. The Access PIN is stored only as a salted PBKDF2 hash.
- Password-protected backups use AES-256-GCM with a PBKDF2 key (600,000 rounds) and carry a SHA-256 checksum that is checked on restore. Saving an unprotected backup needs a box ticked and the word PLAINTEXT typed. A restore is read back after it is written and undone if it did not land.
- The app makes no network requests except for its own files, the license checks and the free trial messages described above: the Content Security Policy limits connections to its own site, and beyond the count and records of free trials it has no analytics, tracking, AI or third-party services. The app sets no cookies.
- Dependencies are updated monthly through Dependabot, with security fixes applied as soon as they arrive.
- The static build adds a strict Content Security Policy (only the app's own files and scripts, no pictures, fonts or other content from other sites, forms sent only to the app) and security headers, and the build fails if any of them is missing.
- The Android app (paused) asks only for internet permission (to load its own files) and keeps student data out of Android's cloud backup and, on Android 12 and later, out of phone-to-phone transfer.
- Imported files are size-checked before they are opened, including the unpacked and declared sizes of an Excel workbook; a backup over 50 MB is refused. Imported and restored data is checked where it comes in: impossible dates, unknown goal types and out-of-range values are rejected or left out, and the app says what was left out.
- Damaged passcode or PIN settings make unlocking fail straight away with a clear message, and the key-strength setting is capped, so a tampered setting can't freeze the app.
- Saves that fail (for example, when storage is full) are reported and the entries are kept; the app never reports a failed save as successful.
- Record IDs come from the browser's cryptographic random number generator.
- The GitHub Actions workflows run with a read-only token.
- An Android release APK is signed with a private release key kept in the repository's secrets. No signing key is kept in the repository.
