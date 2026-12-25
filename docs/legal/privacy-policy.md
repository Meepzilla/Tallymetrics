# Tallymetrics Privacy Notice

> **DRAFT, not in effect.** Nothing in this document is final until Devin approves the decisions in the legal review's DECISIONS.md (not in this repository).
>
> Update 2026-12-25 at Devin's direction: the business will be Tallymetrics LLC, a single-member Oregon limited liability company, effective January 1, 2027, matching the BAA, DPA and VPAT drafts, and the DECISION 1 flag is removed. **The LLC is not filed yet: do not publish this with the LLC's name until the filing is complete and the LLC is in effect (January 1, 2027 or later).** If it must be published sooner, the party is Devin Lewis, doing business as Tallymetrics.
>
> Fixed draft prepared 2026-12-22 from the in-app Privacy Notice in `src/app/(app)/privacy/page.tsx`, app v6.4.2 (last updated December 20, 2026 in the app). Wording is carried over from that page unless noted. Changes from the source: DPA wording softened, the typed PLAINTEXT confirmation and CSV warning stated in full, Cloudflare visibility stated as IP, time and path on app load, and a named contact prefilled from DECISIONS.md.

Last updated [DECISION 4 - prefilled, confirm or change: date left blank, to be set to the launch day]

**In short:** Tallymetrics keeps student information only on the device where you enter it. Student data is never sent to a server, the developer, or anyone else; the only things sent are your license key, to check it, and the day a free trial started, to count trials (see Licenses and payments). There are no accounts, advertising or tracking, and no analytics beyond that count.

Published by Tallymetrics LLC, an Oregon limited liability company.

## Who this covers

You, the clinician, are the customer. Your students are not customers and have no account. Their information is in the app only because you put it there. The app collects nothing from a student or a family directly.

## What is stored

Only what you type or record in the app:

- Student names (a first name or initials is enough).
- IEP details you add: IEP, annual review and re-evaluation dates, and required service minutes.
- Each student's goals: the goal text, type, session target, target date, baseline, mastery criteria, task steps, item lists and, for Goal Attainment Scale goals, the five level descriptions.
- Session data: dates and times, trial and count results, prompt levels, ratings, attainment levels, behavior records (ABC incidents and the times of behaviors), communication functions used, utterance lengths for language samples, words logged for vocabulary goals, item results for item mastery goals, activity descriptions and notes.
- Missed sessions and their reason (for example student absent), used for therapy attendance and service minutes. This is not the school's daily attendance.
- Goal templates, saved student groups (a name and the students in it), custom ABC lists, your communication functions list, the custom goal types you build (their names, labels and targets), and app settings such as the school or district name for printed reports, school-year dates, theme and display size.
- Unsaved Data Entry work, so it isn't lost if the app closes.

The app does not collect student ID numbers, dates of birth, addresses, photos, parent contacts, grades, hardware or advertising device identifiers, location or usage data. The app sets no cookies. Please don't enter medical diagnoses or other information the goals don't need.

**Importing students** (Settings → Import Students) reads a spreadsheet or an IEP at a Glance PDF on the device. The file is not uploaded or kept: only the names, IEP dates, service minutes and goals you confirm in the review are saved, as if typed in. Other details in the file are ignored.

## Where it is stored

In this browser's storage on this device only (for example, the iPad's Home Screen app, Safari, or the Android app): students, goal templates and sessions in the browser's database (IndexedDB), and smaller items such as settings in its local storage. It isn't synced to other devices or backed up to the cloud by the app. The app asks the browser to keep this storage rather than clear it when the device runs low on space. The app works without an internet connection.

The app itself (its code, not your data) is downloaded from Cloudflare's hosting. Like any website, Cloudflare sees the network (IP) address, the time, and the path requested on each app load, license check and trial count, in order to answer it; the license server does not record IP addresses. The browser only allows the app's own scripts to run, and the app has no third-party code. The PDF reader used for importing runs inside the app, from the app's own files.

Encryption at rest is opt-in. Student data is encrypted on the device only when Passcode Protection is set (see Who can see it). If you skip the passcode, student lists stay unencrypted in the browser's storage on that device.

## Licenses and payments

To check a license, the app contacts Tallymetrics's license server, which runs on Cloudflare at the app's own address. **It never receives student data.** Each license request carries only:

- the license key you entered;
- a random ID the app made for this device (not a hardware or advertising ID);
- the app's version number;
- just after buying online, Stripe's reference for that checkout, to fetch your new key.

**Free trials are counted.** When a free trial is running on a device with no license key, the app tells the license server the day the trial started, and nothing else: no name, email address, device ID or student data. It does this once per device (Safari and the Home Screen app count separately). The server adds one to that day's total and keeps only the totals, which don't show who started a trial.

The license server keeps a record of each license: a fingerprint (hash) of its key rather than the key itself, its plan, status and end date, the devices it is active on (their random IDs, the app version, and when each was first and last seen), and, for a license bought online, the payment processor's reference numbers and the email address given at checkout, so your key can be delivered and resent. For a license bought online it also keeps an encrypted copy of the key, so a lost key can be reissued to the buyer; the copy can only be opened with a separate secret held on the license admin service, not on this server. For a license from your district, it keeps the email address your district gave for you and the same kind of encrypted copy. For a license we issue to you directly, it keeps the email address given for that license and the same kind of encrypted copy. It keeps no names or card details.

**Payments** are handled by Stripe, which collects your name, email address and card details under its own privacy policy (https://stripe.com/privacy). The app and the license server never see your card number.

**On this device** the app also keeps the license key, the signed license it was given, the device's random ID, the day the free trial started and whether that trial has been counted. Removing the license in Settings → License deletes the key and the signed license from this device and frees its place on the license.

License records are kept while the license is active and afterwards for as long as tax and accounting rules require. To ask what is held about a license, to have the email address on it removed, or to have a device's record removed, contact [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me]. If we are ever legally compelled to disclose license records, we will tell the buyer first unless a court order forbids it. If we ever discover a breach affecting license or purchase information, we will tell affected buyers by email within 72 hours of learning about it, and say what was affected, when it happened, and what we have done about it. Student data cannot be affected by a server breach, because it never reaches a server.

## Who can see it

- Anyone who can open the app on this device. The app is single-device and single-user: there are no accounts, and the device lock is the only access control until **Passcode Protection** is set. New installs are asked to set a passcode when the app first opens; with it on, the student data is encrypted (AES-256) and the app locks after a period without use. Goal templates, student groups, custom ABC lists, your communication functions list and your custom goal types are encrypted too, including the built-in goal templates, which share one list with your own templates (the built-in goals themselves are the same on every device and are not private). Turn it on any time in Settings; turning it on encrypts everything already saved, not only new work. When you set a passcode the app shows a recovery key once: keep it somewhere safe, since it is the only way back in if you forget the passcode. After 5 wrong passcodes in a row the lock screen waits a minute before the next try, and longer after more (up to an hour). While Passcode Protection is on, the student and goals you last picked on Reports are remembered only until the app closes, not saved.
- Nobody else. The developer, the hosting company and the district can't see it unless you share a file.
- Files you create leave the device only where you put them: **backups** (which can be protected with a password) and **CSV exports** (not encrypted; a de-identified option leaves out names, notes and other written text). Store them only in district-approved places.
  - **Unencrypted backups:** a backup made without a password is a plaintext file anyone with the file can read. Before the app creates one, it warns you and asks you to type the word PLAINTEXT to confirm. Choose a password-protected backup unless you have a specific reason not to.
  - **CSV exports are not encrypted.** The app warns you before export. A de-identified export leaves out names, notes and other written text, and is the safer choice when the file will be shared.

## How it is used

Only to record and report students' progress on their goals. It is never sold, shared, used for advertising, used to build profiles, or used to train AI models. This meets the requirements of FERPA and Oregon's Student Information Protection Act (ORS 336.184). The district stays the custodian of its students' education records; for any student information a district treats as disclosed to Tallymetrics, Tallymetrics acts as a school official, uses it only to provide the service, and does not disclose it again. [DECISION 6 - prefilled default, confirm or change: A data privacy agreement (DPA) for districts is in preparation and is not yet available to sign. A district can send its own DPA for consideration; contact the address in Questions.]

## How to delete it

- **One student or session:** delete it on the Students or Sessions page.
- **Students who have left:** Settings → Delete Data → End-of-year clean-up.
- **Everything on this device:** Settings → Delete Data → Delete All Data. Removing the app from the Home Screen or clearing Safari's website data also removes it.

Deleted data can only be recovered from a backup you saved.

## If a device is lost

Follow your district's procedure for a lost device. With Passcode Protection on, the student data on it stays encrypted and can't be read without the passcode or the recovery key shown when the passcode was set.

## Changes to this notice

If a change affects what happens to student or license information, we will note the change at the top of this page and, where license holders are affected, email them before the change takes effect.

## Questions

Contact [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me], or your district's technology or data privacy office, or the staff member who provided Tallymetrics. See also Help and Settings in the app.
