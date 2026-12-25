# Tallymetrics Privacy Notice

> **DRAFT, not in effect.** Nothing in this document is final until Devin approves the decisions in the legal review's DECISIONS.md (not in this repository).
>
> Update 2026-12-25 at Devin's direction: the business will be Tallymetrics LLC, a single-member Oregon limited liability company, effective January 1, 2027, matching the BAA, DPA and VPAT drafts, and the DECISION 1 flag is removed. **The LLC is not filed yet: do not publish this with the LLC's name until the filing is complete and the LLC is in effect (January 1, 2027 or later).** If it must be published sooner, the party is Devin Lewis, doing business as Tallymetrics.
>
> Updated 2026-12-25: added Business information (district contacts, check-in dates, totals, optional questions, email), the device ID given to Stripe by the Buy link, and what we can see in Stripe. Narrowed "usage data" to a record of what is done in the app, because check-in dates are kept. For 6.11.0, added the kind of device and browser sent with license checks, and the device ID a new free trial sends unless it is turned off. For 6.11.1, said that Delete All Data keeps the day the free trial started.

>
> Fixed draft prepared 2026-12-22 from the in-app Privacy Notice in `src/app/(app)/privacy/page.tsx`, app v6.4.2 (last updated December 20, 2026 in the app). Wording is carried over from that page unless noted. Changes from the source: DPA wording softened, the typed PLAINTEXT confirmation and CSV warning stated in full, Cloudflare visibility stated as IP, time and path on app load, and a named contact prefilled from DECISIONS.md.

Last updated [DECISION 4 - prefilled, confirm or change: date left blank, to be set to the launch day]

**In short:** Tallymetrics keeps student information only on the device where you enter it. Student data is never sent to a server, the developer, or anyone else. The app itself sends only license checks (your license key, a random device ID, the app version and the kind of device and browser) and, for a free trial, the day it started and, unless you turn it off, the device's random ID and kind. If you buy online, it also gives Stripe the device ID and uses Stripe's checkout reference to fetch your key (see Licenses and payments). It has no accounts or advertising, and doesn't track what you do in it. We keep the business records needed to sell and support licenses, and use totals from them to run the business (see Business information).

Published by Tallymetrics LLC, an Oregon limited liability company.

## Who this covers

You, the clinician, or your district is the customer. This notice also covers the district staff who buy or manage licenses (see Business information). Your students are not customers and have no account. Their information is in the app only because you put it there. The app collects nothing from a student or a family directly.

## What is stored

Only what you type or record in the app:

- Student names (a first name or initials is enough).
- IEP details you add: IEP, annual review and re-evaluation dates, and required service minutes.
- Each student's goals: the goal text, type, session target, target date, baseline, baseline note, mastery criteria, task steps, item lists and, for Goal Attainment Scale goals, the five level descriptions.
- Session data: dates and times, trial and count results, prompt levels, ratings, attainment levels, behavior records (ABC incidents and the times of behaviors), communication functions used, utterance lengths for language samples, words logged for vocabulary goals, item results for item mastery goals, activity descriptions and notes.
- Missed sessions and their reason (for example student absent), used for therapy attendance and service minutes. This is not the school's daily attendance.
- Goal templates, saved student groups (a name and the students in it), custom ABC lists, your communication functions list, the custom goal types you build (their names, labels and targets), and app settings such as the school or district name for printed reports, school-year dates, theme and display size.
- Unsaved Data Entry work, so it isn't lost if the app closes.

The app does not collect student ID numbers, dates of birth, addresses, photos, parent contacts, grades, hardware or advertising device identifiers, location, or a record of what you do in the app, such as the pages or features you use. The license server does see when a licensed device checks in (see Licenses and payments). The app sets no cookies. Please don't enter medical diagnoses or other information the goals don't need.

**Importing students** (Settings → Import Students) reads a spreadsheet, an IEP at a Glance PDF or a full IEP saved as a PDF (beta) on the device. The file is not uploaded or kept: only the names, IEP dates, service minutes and goals you confirm in the review are saved, as if typed in. Other details in the file are ignored.

## Where it is stored

In this browser's storage on this device only (for example, the iPad's Home Screen app, Safari, or the Android app): students, goal templates and sessions in the browser's database (IndexedDB), and smaller items such as settings in its local storage. It isn't synced to other devices or backed up to the cloud by the app. The app asks the browser to keep this storage rather than clear it when the device runs low on space. The app works without an internet connection.

The app itself (its code, not your data) is downloaded from Cloudflare's hosting. Like any website, Cloudflare sees the network (IP) address, the time, and the path requested on each app load, license check and free trial message, in order to answer it; the license server does not record IP addresses. The browser only allows the app's own scripts to run, and the app has no third-party code. The PDF reader used for importing runs inside the app, from the app's own files.

Encryption at rest is opt-in. Student data is encrypted on the device only when Passcode Protection is set (see Who can see it). If you skip the passcode, student lists stay unencrypted in the browser's storage on that device.

## Licenses and payments

To check a license, the app contacts Tallymetrics's license server, which runs on Cloudflare at the app's own address. **It never receives student data.** Each license request carries only:

- the license key you entered;
- a random ID the app made for this device (not a hardware or advertising ID);
- the app's version number;
- the kind of device and browser, such as iPad and Safari, each a word from a short list;
- just after buying online, Stripe's reference for that checkout, to fetch your new key.

A licensed device checks in when the app opens, when you come back to it, and every few minutes while it is open and online. We use the kind of device and browser to support you and decide what to test on. A district can ask us not to keep it for its licenses; the app still sends it, and the server discards it.

**Free trials are counted.** When a free trial is running on a device with no license key, the app tells the license server the day the trial started, in a message with nothing else in it: no name, email address, device ID or student data. It does this once per device (Safari and the Home Screen app count separately). The server adds one to that day's total and keeps only the totals, which don't show who started a trial.

**A trial's device ID.** During a trial that starts in app version 6.11.0 or later, or an earlier trial if you turn this on, the app also sends the license server this device's random ID, the day the trial started and the kind of device and browser. It contains no name, email address or student data. We use it to see which trials lead to a purchase. If you buy online on the same device, the trial can be matched to your purchase, and so to you. This is on unless you turn it off in Settings → License, which deletes the record. We also delete it when the device gets a district license, when you use Delete All Data while online, and in any case 24 months after the trial started. Turning it off doesn't affect the trial. After Delete All Data the trial carries on from the day it started, without sharing its device ID unless you turn that on again.

The license server keeps a record of each license: a fingerprint (hash) of its key rather than the key itself, its plan, status and end date, the devices it is active on (their random IDs, the app version, the kind of device and browser, and when each was first and last seen), and, for a license bought online, the payment processor's reference numbers and the email address given at checkout, so your key can be delivered and resent. For a license bought online it also keeps an encrypted copy of the key, so a lost key can be reissued to the buyer; the copy can only be opened with a secret that is kept separately from the license database. For a license from your district, it keeps the email address your district gave for you and the same kind of encrypted copy. For a license we issue to you directly, it keeps the email address given for that license and the same kind of encrypted copy. It may also keep a short note we add about the license, such as why it was issued. It keeps no card details, and no buyer or clinician names unless we put one in such a note.

**Payments** are handled by Stripe, which collects your name, email address and card details, and a billing address where one is needed for tax, under its own privacy policy (https://stripe.com/privacy). The Buy link also gives Stripe the device's random ID, which Stripe passes back to the license server, so a purchase can be tied to the device that made it. We can see your purchase in our Stripe account: your name, email address, billing address, payments, refunds and, if you give one, your reason for cancelling. The app and the license server never see your card number.

**On this device** the app also keeps the license key, the signed license it was given, the device's random ID, the day the free trial started, whether that trial has been counted and whether it shares its device ID. Removing the license in Settings → License deletes the key and the signed license from this device and, when the device is online, frees its place on the license.

License records and business information are kept while the license or the district's order is active, and afterwards for as long as tax and accounting rules require. To ask what is held about you, to have your email address removed from a license, or to have a device's record removed, contact [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me]. The log of changes described under Business information keeps entries already made, which can include an email address, for as long as we must keep our records. If we are ever legally compelled to disclose license records, we will tell the buyer first unless a court order forbids it. If we ever discover a breach affecting license or purchase information, we will tell affected buyers by email within 72 hours of learning about it, and say what was affected, when it happened, and what we have done about it. Student data cannot be affected by a server breach, because it never reaches a server.

## Business information

This is what we keep to sell, support and run Tallymetrics. None of it is student data.

**District customers.** For a district or other organization that buys licenses, we keep its name, a contact's name and email address, the number of licenses and the dates they run, billing status, purchase order number, and our own notes about the order. For staff who manage its licenses, we keep their email address, role and sign-in times. A log records changes to organizations and licenses: what was done, when, and by whom. It covers individual licenses too. It can include the email address on a license, the administrator's email address and, when a device is removed, its random ID, app version and when it was first and last seen. The district portal, where administrators sign in, uses one cookie to keep them signed in. It is needed for sign-in and isn't used for tracking.

**When devices last checked in.** We use these dates to see which licenses are in use, to help districts with unused licenses and renewals, and to support you. They show that the app was opened on a licensed device, not what was done in it. We can see them for each license. A district's license administrators can see, for each clinician, the email address, the license's status and dates, the last 4 characters of the key, and the devices using it (a shortened device ID, app version and the date first seen). They see later check-ins only as counts for groups of licenses, never when a particular clinician last used the app.

**Totals.** We count such things as licenses sold, renewed and ended, trials started, and how soon new licenses are first used. These are worked out from the records described in this notice. The app sends nothing extra for them. A trial can be matched to a buyer only if it shared its device ID (see Licenses and payments).

**What you choose to tell us.** If you write to us, we keep the messages and what we did about them. We may ask optional questions, such as how you heard about Tallymetrics or what your role is, or invite you to a survey. You can skip them. We publish a testimonial only with your written permission. **Please never include student information in a message, survey or screenshot.**

**Email.** We use email addresses to deliver keys and sign-in links, and to write about your license, purchase, renewal or support request, or about changes to our terms or this notice. We send marketing or survey emails only if you have agreed to them, and you can stop them at any time.

**Who handles it for us.** Cloudflare hosts the license records, Stripe handles online payments, and Resend delivers emails sent by the district portal and our license admin app. Messages you send us are held by our email provider. We don't sell business information, share it for advertising, or use it to build advertising profiles.

[DECISION NEEDED - new section, 2026-12-25: confirm the promises on marketing and survey emails, testimonials and optional questions, and name the email provider if the lawyer wants it named.]

## Who can see it

This section is about the student information on your device.


- Anyone who can open the app on this device. The app is single-device and single-user: there are no accounts, and the device lock is the only access control until **Passcode Protection** is set. New installs are asked to set a passcode when the app first opens; with it on, the student data is encrypted (AES-256) and the app locks after a period without use. Goal templates, student groups, custom ABC lists, your communication functions list and your custom goal types are encrypted too, including the built-in goal templates, which share one list with your own templates (the built-in goals themselves are the same on every device and are not private). Turn it on any time in Settings; turning it on encrypts everything already saved, not only new work. When you set a passcode the app shows a recovery key once: keep it somewhere safe, since it is the only way back in if you forget the passcode. After 5 wrong passcodes in a row the lock screen waits a minute before the next try, and longer after more (up to an hour). While Passcode Protection is on, the student and goals you last picked on Reports are remembered only until the app closes, not saved.
- Nobody else. The developer, the hosting company and the district can't see it unless you share a file.
- Files you create leave the device only where you put them: **backups** (which can be protected with a password) and **CSV exports** (not encrypted; a de-identified option leaves out names, notes and other written text). Store them only in district-approved places.
  - **Unencrypted backups:** a backup made without a password is a plaintext file anyone with the file can read. Before the app creates one, it warns you and asks you to type the word PLAINTEXT to confirm. Choose a password-protected backup unless you have a specific reason not to.
  - **CSV exports are not encrypted.** The app warns you before export. A de-identified export leaves out names, notes and other written text, and is the safer choice when the file will be shared.

## How it is used

Student information is used only to record and report students' progress on their goals. It is never sold, shared, used for advertising, used to build profiles, or used to train AI models. This meets the requirements of FERPA and Oregon's Student Information Protection Act (ORS 336.184). The district stays the custodian of its students' education records; for any student information a district treats as disclosed to Tallymetrics, Tallymetrics acts as a school official, uses it only to provide the service, and does not disclose it again. [DECISION 6 - prefilled default, confirm or change: A data privacy agreement (DPA) for districts is in preparation and is not yet available to sign. A district can send its own DPA for consideration; contact the address in Questions.]

## How to delete it

- **One student or session:** delete it on the Students or Sessions page.
- **Students who have left:** Settings → Delete Data → End-of-year clean-up.
- **Everything on this device:** Settings → Delete Data → Delete All Data. It keeps only the day the free trial started and whether it has been counted, so deleting your data doesn't start a new trial. Removing the app from the Home Screen or clearing Safari's website data also removes it.

Deleted data can only be recovered from a backup you saved.

## If a device is lost

Follow your district's procedure for a lost device. With Passcode Protection on, the student data on it stays encrypted and can't be read without the passcode or the recovery key shown when the passcode was set.

## Changes to this notice

If a change affects what happens to student, license or business information, we will note the change at the top of this page and, where license holders or district contacts are affected, email them before the change takes effect.

## Questions

Contact [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me], or your district's technology or data privacy office, or the staff member who provided Tallymetrics. See also Help and Settings in the app.
