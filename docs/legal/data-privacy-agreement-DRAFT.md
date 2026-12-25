# Tallymetrics Data Processing / Data Privacy Agreement

> **DRAFT — NOT FOR SIGNATURE.** This document is a draft prepared 2026-12-23 for Devin's review. It is not legally final, has not been reviewed by a lawyer, and is not certified or approved by any body. Do not sign, publish, or send it until the items marked [DECISION] and [LAWYER REVIEW] are resolved.
>
> Sources: repo master `docs/data-privacy-agreement-prep.md` (updated 2026-12-20, app v5.15.1), `docs/legal/README.md` and `docs/legal/terms-of-service.md` (repo master, fetched 2026-12-23), and the fixed legal drafts of 2026-12-22 in `tallymetrics-legal-review-2026-12-22/` (DECISIONS.md, privacy-policy-DRAFT.md, terms-of-service-DRAFT.md). Defaults from DECISIONS.md are prefilled and flagged. They are not settled.
>
> Correction 2026-12-23 at Devin's direction: HIPAA and FERPA are both treated as applicable for the populations this tool can be used for; earlier not-applicable framing removed.
>
> Update 2026-12-24 at Devin's direction: settled facts applied and their DECISION flags removed, mirroring the BAA update in PR 385. Vendor is Tallymetrics LLC, sole member Devin Lewis, effective January 1, 2027, IP assigned. Governing law is Oregon. Contact is devinllewis+tallymetrics@pm.me (the +git address is the admin and sign-in identity only). Section 6.1 states the amend-before-ship commitment plainly, matching BAA Section 3.3. Section 3.7 (optional usage counts, off by default) was added 2026-12-25 for a feature that is not built. Still open: the deletion window in Section 9.2, the subprocessor notice period in Section 10, deletion certification in Section 9.3, the effective date in Decision 4, the DPA posture in Decision 6, and every LAWYER REVIEW item.
>
> Update 2026-12-25: corrected what Vendor holds (Sections 1.1, 2, 3.3, 8.2, 9.2 and Exhibit B), the Oregon wording in Section 4.4, what the app stores and imports (Sections 2 and 3.6, Exhibits A and B), and Section 12 on HIPAA and FERPA.
>

---

This Data Processing Agreement ("DPA") is entered into between:

- **District:** [blank — district / local education agency legal name] ("District," "LEA," or "Customer"), and
- **Vendor:** **Tallymetrics LLC** ("Vendor," "Tallymetrics," or "Provider"), a single-member Oregon limited liability company, sole member Devin Lewis, effective January 1, 2027, with the Tallymetrics IP assigned to it. [NOTE — the LLC is not filed yet, nothing filed or paid as of this draft. Do not sign this DPA until the filing is complete. If a DPA must be signed before the filing, the Vendor party is Devin Lewis, doing business as Tallymetrics.],

and is incorporated into the Tallymetrics Terms of Service and any District order, quote, or purchase order for Tallymetrics (together, the "Agreement"). If this DPA conflicts with the Terms of Service for a District purchase, this DPA controls for student data matters. [LAWYER REVIEW — order-of-precedence wording; the Dec 22 legal README lists district order precedence as an open lawyer question.]

**Effective date:** [DECISION 4 — left blank, to be set on signing / launch day]

**App address:** https://app.tallymetrics.app

**Contact for privacy, security, and breach notices:** devinllewis+tallymetrics@pm.me

---

## 1. The central fact of this DPA

1.1 **Vendor never receives Student Data.** Tallymetrics is a web app that runs in the browser (or as a Home Screen app) on the clinician's device. All Student Data is stored only in that browser's storage (IndexedDB and local storage) on the device where it was entered. Student Data is never sent to a Vendor server, a Vendor cloud database, or the developer. Vendor has no access to Student Data and cannot retrieve, view, export, correct, or delete it. The one exception is Student Data that someone chooses to show or send Vendor, such as in a file sent for support: Section 4.2 covers it, and every statement in this DPA that Vendor or a Subprocessor does not receive or hold Student Data is subject to it.

1.2 Because of §1.1, most obligations in this DPA are written in two parts: (a) obligations that apply to the small set of License and Billing Data Vendor actually holds (Section 3), and (b) for Student Data, obligations of non-receipt, non-use, and support of the District's own control of its devices. Nothing in this DPA should be read as Vendor taking custody of Student Data.

1.3 [LAWYER REVIEW — some districts, and the SDPC National Data Privacy Agreement (NDPA), assume a vendor that receives student data. Confirm this no-custody structure is acceptable as drafted, or whether the District's own DPA / the NDPA with the Oregon exhibit should be used instead. The prep doc notes many Oregon districts use the SDPC NDPA through the Oregon Student Privacy Alliance.]

## 2. Definitions

- **Student Data** (also "Student Information" or, where it qualifies, "Education Records"): any information entered into the app by District staff, including student names (which may be first name or initials only), IEP goal text and goal types, session data (trial and count results, prompt levels, ratings, attainment levels, behavior / ABC records, communication function tallies, language sample utterance lengths, vocabulary and item mastery results, access barriers noted in a session, activity descriptions and notes), students' communication modes, goal plans, IEP, annual review and re-evaluation dates, required service minutes, missed-session records and reasons, goal templates, student groups, and app settings entered by staff. All Student Data exists only on District devices.
- **License and Billing Data:** the data Vendor receives or holds to license, bill and support the app, listed in Sections 3 and 10. Student Data that someone puts in a message to Vendor is not License and Billing Data; Section 4.2 covers it.
- **Personal Information / PII:** as defined under FERPA and applicable state student privacy law, to the extent it appears in Student Data (device-side only) or in License and Billing Data (the email addresses of buyers, clinicians and license administrators, a contact's name and email address, and the buyer details in Section 3.3).
- **Subprocessor:** a third party Vendor uses to process data on its behalf. Current Subprocessors are listed in Section 10. No Subprocessor receives Student Data.
- **Security Incident:** a confirmed unauthorized access to, or acquisition of, License and Billing Data held by Vendor. The app never sends Student Data to Vendor, so Student Data could be involved only if someone put it in a message to Vendor (Section 4.2). [LAWYER REVIEW / DECISION: this definition and the notice in Section 8.1 cover License and Billing Data only. Decide whether they should also cover Student Data in a message to Vendor.]

## 3. What Vendor actually receives and holds

3.1 **License checks.** To check a license, the app contacts Vendor's license server (Cloudflare Workers, records in Cloudflare D1). Each request carries only:

- the license key entered;
- a random ID the app generated for that device (not a hardware or advertising identifier);
- the app version number;
- the kind of device and browser, each a word from a fixed list (such as iPad and Safari), which Vendor uses to support users and decide what to test on;
- just after an online purchase, Stripe's checkout reference, to fetch the new key.

At the District's request at any time, Vendor will stop keeping the kind of device and browser for the District's licenses and clear what is held. The app still sends it, and the license server discards it.

Separately, when a free trial is running on a device with no license key, the app sends the license server the day the trial started, once per device, with no other information. The server keeps only the number of trials started on each day, and Vendor uses it only as totals, to see how many trials are started and how that compares with purchases, Section 4.3 notwithstanding.

A free trial on a device with no license key also sends that device's random ID, the day the trial started and the kind of device and browser, unless the user turns this off in the app. Vendor uses it only to see which trials lead to an online purchase on the same device. The server deletes this record when the user turns it off, when the device is given a District license, and in any case 24 months after the trial started. The app cannot tell whether a trial is on a District device, so a District that wants none sent from its devices should have staff turn it off or start with a District license. [LAWYER REVIEW and DECISION — new 2026-12-25: a trial comes before any agreement with the District; confirm that on by default with a switch is acceptable, and confirm 24 months, chosen to cover two yearly school buying cycles.]

3.2 **License records kept.** For each license, the server keeps: a fingerprint (hash) of the key rather than the key itself; plan, status, and end date; the devices the license is active on (random device IDs, app version, kind of device and browser unless the District has asked otherwise, first and last seen dates); for online purchases, Stripe's reference numbers, the random ID of the device the purchase was made from, the email address given at checkout, so the key can be delivered and resent, and when the key was emailed; any short note Vendor adds about the license; and an encrypted copy of the key, with the key's last 4 characters, so a lost key can be reissued to the buyer (that copy can only be opened with a secret that is kept separately from the license database). For a district license, it keeps the email address the District gave for the clinician and the same kind of encrypted key copy. It keeps no student names and no card details. For the District as a customer, Vendor also keeps the organization's name, a contact's name and email address, seats and term dates, billing status, purchase order number and Vendor's notes on the order; its license administrators' email addresses, roles and sign-in times; and a log of changes to the organization and its licenses, which can include staff email addresses and the details of a removed device. Vendor works out totals from these records (such as licenses renewed and how soon new licenses are first used) to run the business. [LAWYER REVIEW — added 2026-12-25 to match the Privacy Notice's Business information section; Sections 3.1, 4.3 and 6.2 were widened to allow these totals. Confirm the District's own form allows them.]

3.3 **Payments.** Payments are handled by Stripe. Stripe collects the buyer's name, email address, and card details under Stripe's own privacy policy. Vendor and the license server never see or store card numbers. Vendor can see each purchase in its Stripe account: the buyer's name, email address, billing details, any phone number the buyer adds in Manage subscription, payments and refunds.

3.4 **Hosting visibility.** The app's code is served from Cloudflare hosting. Like any website host, Cloudflare sees the network (IP) address, time, and path requested on each app load, license check, free trial message and district portal visit in order to answer it. For license checks, free trial messages and portal sign-in, the address is also used to limit how many requests can come from it in a minute. The license server and the portal do not record IP addresses.

3.5 **What the app does not collect.** No accounts or sign-in, no analytics (other than the count and records of free trials in Section 3.1 and, only if the District turns it on, the usage counts in Section 3.7), no advertising, no tracking, no third-party scripts. The app sets no cookies. The app does not collect student ID numbers, dates of birth, addresses, photos, parent contacts, grades, location, or device hardware / advertising identifiers. Student pages use addresses with no student or goal ID in them.

3.6 **Imports stay on the device.** Importing students (Settings → Import Students) reads a spreadsheet, an IEP at a Glance PDF or a full IEP saved as a PDF (beta) on the device. The file is not uploaded or kept; only the names, IEP dates, service minutes, and goals the clinician confirms are saved, as if typed in. Other details in the file are ignored.

3.7 **Optional usage counts (off unless the District turns them on).** The app does not send usage analytics as of this draft. If Vendor offers them, this Section applies.

(a) **Off by default.** Vendor will not collect Usage Counts from a device using a District license unless the District has turned them on, either by the election below or later in writing by a person with authority to do so. A clinician's agreement alone is not enough. While they are off, the app does not ask the District's clinicians to share them, and sends none.

(b) **The clinician also chooses.** If the District turns Usage Counts on, a device sends them only after its user agrees in the app. The user can stop at any time.

(c) **What they are.** "Usage Counts" means, at most once a week for each device, which features on a list published by Vendor were used that week (for example, Reports or Backup). They never include Student Data; anything typed into the app; the number of students, goals or sessions; the goal types or data collection methods used; the day or time of use; or a name, email address, license key, device ID or anything naming the District. Vendor keeps only the total for each feature and week, does not keep the individual messages, and deletes the totals after 24 months.

(d) **What they are for.** Vendor will use Usage Counts only to maintain and improve Tallymetrics. Vendor will not sell them, use them for advertising, use them to evaluate or identify any clinician, student or school, or try to link them to a person, device or the District.

(e) **Turning them off.** The District can turn Usage Counts off at any time, for any reason, through the district portal or by writing to Vendor. This does not affect the price, the features or the support the District receives. Vendor will change the setting within 5 business days of a written request, and each device stops at its next license check after that. Totals already counted cannot be separated or removed, because nothing in them shows where they came from.

(f) **Changes.** Vendor will give the District at least 30 days' written notice before adding a feature to the list, and the District may turn Usage Counts off instead. Collecting anything that (c) excludes needs a written amendment to this DPA signed by both parties.

**District election:** ☐ On ☐ Off. If neither is marked, Usage Counts are off.

[LAWYER REVIEW — new 2026-12-25. Confirm: that a check-in's IP address, which Cloudflare sees in order to answer the request (§3.4), does not undercut "never include"; that use for product improvement is allowed under ORS 336.184 and the District's own DPA or the NDPA, some of which limit any use beyond the service; and who at a District has authority to turn this on. DECISION — confirm 24 months, 5 business days and 30 days.]

## 4. Roles; FERPA school official

4.1 **District remains custodian and controller.** The District is the custodian of its students' Education Records at all times. Vendor is not the custodian of any Student Data, because it never holds any.

4.2 **School official designation.** To the extent any Student Data is treated as disclosed to Vendor — for example, if a clinician shows Vendor a screen or sends Vendor a file for support — the District designates Vendor as a **school official with a legitimate educational interest** under FERPA, 34 CFR § 99.31(a)(1)(i)(B), and Vendor will be under the District's direct control with respect to the use and maintenance of Education Records, will use them only for the purpose described in §4.3, and will not redisclose them except as §99.31(a)(1) and §99.33 permit. [LAWYER REVIEW — confirm the school-official criteria wording against §99.31(a)(1)(i)(B)(1)–(3), including the requirement that Vendor be subject to §99.33(a) use and redisclosure limits, and that the District's annual FERPA notification criteria are met by the District.]

4.3 **Purpose limitation.** Vendor will use Student Data (if any is ever in its hands under §4.2) and License and Billing Data only to provide, license, secure, and support Tallymetrics under the Agreement, and, for License and Billing Data only, to manage renewals, for the uses described in Section 3.1, and to work out the totals described in Section 3.2. If the District turns on Usage Counts, Vendor may also use them as Section 3.7(d) allows. No other purpose is permitted.

4.4 **No sale, no advertising, no profiling, no AI training.** Vendor does not and will not: sell Student Data or License and Billing Data; use it for advertising or marketing to students or families; use it to build profiles of students; or use it to train artificial intelligence or machine learning models. This matches the app's Privacy Notice and is designed to help the District meet its duties under the Oregon Student Information Protection Act (ORS 336.184). [LAWYER REVIEW — confirm ORS 336.184 citation and any Oregon-specific DPA terms the District requires.]

4.5 **No redisclosure.** Vendor will not disclose Student Data to any third party. Vendor discloses License and Billing Data only to the Subprocessors in Section 10, or where legally compelled under §11.3.

## 5. District obligations

5.1 The District (through its clinicians) controls the devices, the browser storage, any passcode, and any backups or exports. The District is responsible for: device security and management; turning on Passcode Protection (Section 7.2) where its policies require encryption at rest; storing backups and CSV exports only in District-approved locations; and deleting Student Data from devices under Section 9.

5.2 The District will enter only the student information the service requires, and will instruct staff not to enter medical diagnoses or other information the goals do not need (the app's Privacy Notice asks the same).

## 6. Vendor obligations — general

6.1 Vendor will provide the app and license server as described in the Terms of Service and Privacy Notice, and will not change the architecture so that Student Data leaves the device without first amending this DPA and obtaining the District's written agreement. Vendor commits to that amend-before-ship order, the same commitment made in the Business Associate Agreement, Section 3.3.

6.2 Vendor will limit access to License and Billing Data to what is needed to operate licensing, deliver and resend keys, and handle support, renewals, accounting, the uses in Section 3.1 and the totals in Section 3.2. [LAWYER REVIEW / FACT CHECK — Vendor is currently a sole operator. Do not add workforce, background-check, or training commitments that do not exist. If staff are ever added, this section needs named administrative safeguards.]

6.3 Vendor will respond to District privacy questions and requests about License and Billing Data sent to the contact on page 1.

## 7. Security measures that actually exist

Vendor does not claim controls it does not have. The measures below are the complete list relied on for this DPA, scoped to where the data actually sits.

### 7.1 License server and billing data (Vendor side)

- License keys are stored as hashes; the recoverable copy kept for reissue is encrypted, and the secret that opens it is kept separately from the license database.
- The license server does not record IP addresses.
- The app allows only its own scripts to run (content security policy) and loads nothing from other companies' servers; its open-source components, such as the PDF reader used for imports, run inside the app from its own files.
- Payments are processed by Stripe; card data never touches Vendor systems.
- Hosting and the license database run on Cloudflare (Workers and D1). [LAWYER REVIEW / FACT CHECK — no claim is made here about specific Cloudflare certifications, audit reports, encryption-in-transit configuration, or access logging beyond what is stated. If a district requires named controls (for example TLS versions, log retention, or SOC 2 reports), verify each against the actual Cloudflare account and Worker code before agreeing to it.]

### 7.2 On-device Student Data (District / clinician side, provided by the app)

- **Passcode Protection is opt-in encryption at rest.** New installs are asked to set a passcode at first open. With it on, student data is encrypted (AES-256; per the prep doc, AES-256-GCM with a random data key wrapped by a PBKDF2-SHA-256 key at 600,000 iterations and by a one-time 160-bit recovery key) and the app locks after a period without use (auto-lock 5–60 minutes). Encrypted coverage includes students, sessions, unsaved Data Entry work, goal templates, student groups, custom ABC lists, communication function lists, and custom goal types. A recovery key is shown once when the passcode is set; it is the only way back in if the passcode is forgotten. After 5 wrong passcodes the lock screen waits a minute, and longer after more failures (up to an hour).
- **Without a passcode, on-device Student Data is unencrypted browser storage.** Vendor does not represent otherwise. Whether Passcode Protection is required is a District policy decision under §5.1.
- Encrypted values are bound to their place in storage, so a record that is altered, moved, or swapped is refused (prep doc, since v5.0.0).
- **Backups** are files the clinician saves and can be password-protected. A backup made without a password is plaintext; before creating one, the app warns and asks the user to type the word PLAINTEXT to confirm.
- **CSV exports are not encrypted.** The app warns before export. A de-identified export option leaves out names, notes, and other written text.
- The app asks the browser to keep its storage persistent rather than clear it when the device runs low on space.
- The app works offline. Student data is not synced to other devices or backed up to any cloud by the app.

7.3 **Lost device.** With Passcode Protection on, Student Data on a lost device stays encrypted and cannot be read without the passcode or recovery key. The District follows its own lost-device procedure. Vendor cannot wipe or recover device data.

## 8. Breach and incident notice — license and purchase data only

8.1 If Vendor discovers a breach or Security Incident affecting **License or Billing Data**, Vendor will notify affected buyers — and, for district licenses, the District contact — **by email within 72 hours of learning of it**, stating what data was affected, when it happened, and what Vendor has done about it. This is the same commitment as the in-app Privacy Notice and Terms of Service §7.

8.2 A breach of the license server cannot affect Student Data, because the app never sends it to a server. Incidents affecting only a District device (loss, theft, browser storage cleared) are the District's to handle under its own procedures; Vendor will cooperate with information about how the app stores data on request.

8.3 [LAWYER REVIEW — confirm 72 hours is the commitment Vendor can keep as a sole operator, and whether the District requires notice to a named district role (for example a data privacy officer) rather than to individual buyers, plus any state breach-notification law interaction. Note the BAA draft uses the same 72-hour figure as a flagged decision; keep the two consistent or explain the difference.]

## 9. Return and deletion

9.1 **Student Data.** Vendor holds none, so there is nothing for Vendor to return or delete. Student Data is deleted device-side by the clinician: one student or session on the Students or Sessions page; students who have left via Settings → Delete Data → End-of-year clean-up; everything via Settings → Delete Data → Delete All Data. Removing the app or clearing the browser's website data also removes it. Deleted data can only be recovered from a backup the clinician saved.

9.2 **License and Billing Data.** On termination or expiry of the Agreement, or on the District's written request, Vendor will delete or de-identify the District's License and Billing Data (clinicians' and license administrators' email addresses, the contact's name and email address, device random IDs, and encrypted key copies) within [DECISION — number of days not yet set; suggest 30] of the request, **except** records Vendor must keep, including entries already made in the log of changes, which are kept for as long as tax and accounting rules require and then deleted. License records are otherwise kept while the license is active and afterwards for as long as tax and accounting rules require (per the Privacy Notice). [FACT CHECK: no single tool does this today. In the admin app, revoked licenses, with their devices and key copies, can be deleted one at a time, a former clinician's email address can be erased, and the contact can be cleared, though the log of changes then records the old contact details. License administrators' records, and the contact details, administrators' email addresses and device IDs in the log, need a manual database job. Settle how this will be done before signing.]

9.3 On request, Vendor will confirm in writing what License and Billing Data was deleted and what was retained under §9.2 and why. [DECISION — confirm Vendor will offer this certification; it is not currently a documented process.]

## 10. Subprocessors

Vendor uses only the following Subprocessors, and only for license and billing functions. **No Subprocessor receives Student Data.**

| Subprocessor | Function | Data it touches |
| --- | --- | --- |
| Cloudflare | App hosting; license server (Workers) and license database (D1) | App code requests (IP address, time, path, seen transiently to answer); license key, random device ID, app version, kind of device and browser, Stripe checkout reference; stored license records in §3.2; the day a free trial started and the total per day, and the records of free trials (§3.1); Usage Counts, only if the District turns them on (§3.7) |
| Resend | Email delivery for the license server (the key after an online purchase), the district portal and license admin app (license keys, sign-in links, reminders, and seat and renewal requests) | Email addresses of buyers, District administrators and clinicians, and the message, which can hold a license key |
| Stripe | Payment processing | Buyer name, email address, card details, any billing details needed to take the payment or work out tax (such as country and ZIP code), any phone number the buyer adds in Manage subscription, and the random device ID sent by the Buy link, collected by Stripe under its own privacy policy. Vendor never sees card numbers. |
| [DECISION — name the provider of the support mailbox] | Holds messages sent to Vendor | Sender's name and email address, and whatever the message contains, which can include a license key |

Vendor will give the District notice of a new Subprocessor that would touch License and Billing Data before using it. [DECISION — notice period not set; suggest 30 days, with a District right to object or terminate the district order if it objects.] No Subprocessor may be engaged to process Student Data without a prior amendment to this DPA under §6.1.

## 11. Requests, disclosure, and assistance

11.1 **Parent / student requests.** Rights in Education Records (access, amendment, hearing) are exercised through the District as custodian. Because Vendor holds no Student Data, Vendor cannot fulfill such requests directly; if Vendor ever receives one, it will forward it to the District contact promptly and take no action on it unless the District directs otherwise in writing.

11.2 **District assistance.** Vendor will provide reasonable information about the app's storage, license records, and security measures in Section 7 to support the District's FERPA and state-law compliance, data inventories (for example an SDPC / NDPA Exhibit B schedule of data — a prepared schedule exists in the repo prep doc), and its own vendor review.

11.3 **Compelled disclosure.** If Vendor is legally compelled to disclose License and Billing Data, Vendor will tell the buyer / District first unless a court order forbids it (per the Privacy Notice).

11.4 **Audit.** [LAWYER REVIEW / DECISION — districts often ask for audit or questionnaire rights. Vendor's realistic offer today is written answers and documentation (Privacy Notice, prep doc schedule of data, accessibility conformance report). Do not commit to on-site audits, penetration-test reports, or certifications that do not exist. No pen test report, SOC 2, or similar certification is claimed anywhere in this DPA.]

## 12. HIPAA and FERPA

Tallymetrics is used with populations and in settings where both HIPAA and FERPA can apply. They do not both apply to the same record: protected health information excludes education records covered by FERPA (45 CFR § 160.103). This DPA is drafted to work alongside obligations under both. A Business Associate Agreement (BAA) draft is available as a companion document for customers that require one, and the DPA and BAA are intended to work together: this DPA covers student data, education records, and the License and Billing Data Vendor actually holds, and the BAA covers protected health information Vendor receives, creates, maintains, or transmits in connection with the services. The architecture facts in Section 1 stand on their own: Student Data stays on the clinician's device and is not sent to a Vendor server, and the license server holds only License and Billing Data. [LAWYER REVIEW — confirm how this DPA and the BAA interact for each customer type (school, clinic), which document controls for which data, and how the two regimes apply to the feeding and swallowing observation goal types noted in the prep doc schedule of data and to the instruction that staff not enter diagnoses.]

## 13. Term and termination

13.1 This DPA starts on the Effective Date and lasts while the District holds any Tallymetrics license, and afterwards for as long as Vendor retains License and Billing Data under §9.2.

13.2 Either party may terminate this DPA with the underlying Agreement. Termination does not affect Student Data, which stays on District devices under District control. Sections 4.4, 8, 9, 11.3, and 14 survive termination.

13.3 [LAWYER REVIEW — add termination-for-cause / cure language if the District requires it, and confirm interaction with the Terms §12 suspension rights. Not drafted, because no settled position exists on record.]

## 14. General

- **Governing law:** the laws of the State of Oregon, without regard to its conflict-of-law rules. [LAWYER REVIEW — public-agency buyers may require their own state's law; open in the Dec 22 legal README.]
- **Entire student-data agreement:** for student data, this DPA plus the Privacy Notice describe the whole arrangement; if a District purchase order or District DPA conflicts, [LAWYER REVIEW — state which controls; Terms §13 currently says a signed order or DPA wins for district purchases].
- **Amendments:** in writing, signed by both parties, except Subprocessor notice under Section 10.
- **Notices:** to the contact on page 1 for Vendor, and to [blank — District notice contact] for the District.

## Signatures

**[DRAFT — NOT FOR SIGNATURE]**

Vendor: Tallymetrics LLC [NOTE — sign only after the LLC filing is complete; before then, the party is Devin Lewis, doing business as Tallymetrics]

Signature: ______________________________  Devin Lewis, Sole Member  Date: ____________

District: [blank — legal name]

Signature: ______________________________  Name / title: ______________________________  Date: ____________

---

## Exhibit A — Description of services (from repo prep doc, 2026-12-20)

Tallymetrics is a web app that speech-language pathologists and special education staff use to record progress-monitoring data on students' IEP goals during sessions, to review that data in charts, written progress narratives and printable IEP progress reports, and to track IEP service minutes and session attendance. It runs in the browser or as a Home Screen app on a district device. All student data is stored only in that browser's storage (IndexedDB and local storage) on the device where it was entered. Staff can import a caseload from a spreadsheet, an IEP at a Glance PDF or a full IEP saved as a PDF (beta); the file is read on the device and is not uploaded or kept. Student data is never sent to a server, a cloud service, or the developer. The app has no accounts, sign-in, advertising, or third-party scripts, no analytics other than the count and records of free trials in Section 3.1, and it works offline. The app's code is served as static files from Cloudflare. A passcode, offered when the app first opens, encrypts the data on the device (AES-256-GCM), with a recovery key shown once. Backups are files the teacher saves and can protect with a password. CSV exports are files the teacher saves after a warning; a de-identified CSV option leaves out names, notes, and all free text.

## Exhibit B — Schedule of data (summary; full table in repo prep doc)

Held **only on the device**, entered by the teacher: student name (first name or initials is enough); IEP goal text, type, session target, target date, baseline, mastery criteria, task steps, item lists, Goal Attainment Scale level descriptions; IEP / annual review / re-evaluation dates; required service minutes; session data as defined in Section 2; the student's communication modes; access barriers noted in a session (such as fatigue or sensory load); the goal plan (such as routine, partner, support given, who collects data and review date); ABC behavior records; missed therapy sessions and reasons; session notes and generated narratives.

**Not collected at all:** local or state student ID numbers, dates of birth, addresses, photos, diagnoses / medications / medical records, parent or guardian names or contacts, test scores or grades, enrollment / schedule / transportation / demographic data, IP addresses, analytics (other than the count and records of free trials in §3.1), or device identifiers (other than the app's random device ID in §3.1, which is never linked to a student).

Held **by Vendor**: the License and Billing Data in Section 3 (license server), purchase records in Vendor's Stripe account (Section 3.3), and messages sent to Vendor (Section 10). None of it is Student Data unless someone puts it in a message (Section 4.2).
