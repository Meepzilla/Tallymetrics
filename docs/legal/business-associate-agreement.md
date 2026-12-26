# Tallymetrics Business Associate Agreement

## Scope note — read first, in plain language

Tallymetrics is used with populations and in settings where both HIPAA and FERPA can apply. This BAA is for the populations and settings the tool serves, and it works alongside obligations under both HIPAA and FERPA, together with the DPA between the parties. HIPAA and FERPA do not both apply to the same record: protected health information excludes education records covered by FERPA (45 CFR §160.103).

The architecture facts are these, and they stand on their own. The app keeps all student data in browser storage on the clinician's own device and does not send it to a Tallymetrics server. Tallymetrics would hold student data only if someone put it in a message or file sent to Tallymetrics (DPA, Sections 3.8 and 4.2). The license server holds only license, billing and account data: a license key hash and an encrypted copy of the key, random device IDs, the app version, the kind of device and browser, first and last check-in dates, plan, status and dates, payment references, the buyer's or clinician's email address, and any note Vendor adds; and, for a district, its name, contact, order details and Vendor's notes on them, license administrators with their roles and sign-in times, and a log of changes (DPA, Section 3.2). It also holds the number of free trials started each day, with nothing that identifies who started them, and, for trials whose user has not turned it off, the device's random ID, the day the trial started and the kind of device and browser. Payments are handled by Stripe.

**The obligations in this agreement cover protected health information (PHI) that Tallymetrics receives, creates, maintains, or transmits in connection with the services.** Nothing in this agreement invents a control Tallymetrics does not have. Section 3.2 states plainly which safeguards are not in place today.

---

This Business Associate Agreement ("BAA") is entered into between:

- **Covered Entity / Customer:** ______________________________ ("Covered Entity"), and
- **Business Associate:** **Tallymetrics LLC** ("Business Associate" or "Vendor"), a single-member Oregon limited liability company, sole member Devin Lewis, effective January 1, 2027, with the Tallymetrics IP assigned to it.

and is incorporated into the Tallymetrics Terms of Service, any DPA between the parties, and any order between them (together, the "Underlying Agreement"). If this BAA conflicts with the Underlying Agreement about PHI, this BAA controls for PHI.

**Effective date:** ______________________________ (to be set on signing)
**Contact:** devinllewis+tallymetrics@pm.me

## 1. Definitions (45 CFR §§160.103, 164.502, 164.504(e))

- **PHI / Protected Health Information** and **ePHI:** as defined in 45 CFR §160.103, limited to PHI Business Associate receives, creates, maintains, or transmits for or from Covered Entity in connection with the services.
- **Breach:** as defined in 45 CFR §164.402 — the acquisition, access, use, or disclosure of PHI in a manner not permitted by the HIPAA Privacy Rule that compromises the security or privacy of the PHI, subject to the exceptions in that definition.
- **Unsecured PHI:** PHI that is not rendered unusable, unreadable, or indecipherable to unauthorized persons through a technology or methodology specified by HHS guidance under §13402(h)(2) of the HITECH Act.
- **Security Incident:** as defined in 45 CFR §164.304 — the attempted or successful unauthorized access, use, disclosure, modification, or destruction of information or interference with system operations in an information system.
- **Subcontractor:** as defined in 45 CFR §160.103 — a person to whom Business Associate delegates a function involving PHI.
- **Individual:** the person who is the subject of PHI.
- Capitalized terms not defined here have the HIPAA Rules meanings. References to the HIPAA Rules include the Privacy, Security, Breach Notification, and Enforcement Rules, as amended.

## 2. Permitted uses and disclosures

2.1 Business Associate may use or disclose PHI **only** as permitted or required by this BAA or as required by law, and only to perform the services in the Underlying Agreement. Under the current design, the app keeps student data on the customer's device, not on Vendor servers; this clause governs any PHI Vendor handles in connection with the services.

2.2 **Minimum necessary.** Business Associate will limit uses, disclosures, and requests for PHI to the minimum necessary to accomplish the intended purpose, per 45 CFR §§164.502(b) and 164.514(d). Under the current design, the app keeps student data on the customer's device, not on Vendor servers; this clause governs any PHI Vendor handles in connection with the services. Business Associate has no separate written minimum-necessary policy or written role-based access limits today.

2.3 Business Associate will not use or disclose PHI in a manner that would violate Subpart E of 45 CFR Part 164 if done by Covered Entity, except as this BAA permits.

2.4 **No marketing, fundraising, or sale of PHI.** Business Associate will not use PHI for marketing or fundraising, and will not directly or indirectly receive remuneration in exchange for PHI (sale of PHI), except as permitted in writing by Covered Entity and by 45 CFR §164.502(a)(5). This matches the DPA and Privacy Notice position for all data: no sale, no advertising use, no AI training use.

## 3. Safeguards

3.1 **Privacy safeguards.** Business Associate will use appropriate safeguards, and comply with Subpart C of 45 CFR Part 164 for ePHI, to prevent use or disclosure of PHI other than as provided by this BAA. Under the current design, the app keeps student data on the customer's device, not on Vendor servers, and the license server holds only license and billing data (see the DPA, Section 3); this clause governs any PHI Vendor handles in connection with the services.

3.2 **Security Rule safeguards for ePHI.** Where Business Associate creates, receives, maintains, or transmits ePHI, it will implement administrative, physical, and technical safeguards that reasonably and appropriately protect the confidentiality, integrity, and availability of that ePHI, per 45 CFR Part 164, Subpart C. the following are **not** in place today as Vendor systems or documents and are not claimed: server-side encryption of PHI at rest or in transit on Vendor systems (the encryption of student data that exists in the product today is on the device and controlled by the clinician, not by Vendor: opt-in Passcode Protection, AES-256, and optional password-protected backup files; on Vendor systems, only the recoverable copy of each license key is encrypted by the application, and that is not PHI), server audit logs for PHI access, server access controls or unique user IDs for PHI systems, workforce training records, a written risk analysis, or any workforce beyond the sole operator. Meeting Subpart C duties in full requires building and documenting these.

3.3 Nothing in this section converts the on-device app architecture into a Vendor-hosted system. If a future feature changes where data is stored, this BAA and the DPA must be amended first, before the feature ships. Business Associate commits to that amend-before-ship order.

## 4. Subcontractors

4.1 Per 45 CFR §§164.502(e) and 164.308(b), Business Associate will ensure that any Subcontractor that creates, receives, maintains, or transmits PHI on its behalf agrees in writing to the same restrictions, conditions, and requirements that apply to Business Associate for that PHI.

4.2 **Current state:** Business Associate's only service providers are **Cloudflare** (app hosting; license server on Workers and license database in D1; a separate D1 database of email copies), **Stripe** (payment processing), **Resend** (email delivery for the license server, district portal and license admin app: staff and buyer email addresses and messages, which can hold a license key) and the providers of the support mailbox, **Cloudflare Email Routing** (which receives messages sent to Vendor's tallymetrics.app addresses, forwards them to the mailbox and may pass them to the license admin app, which can keep text copies for up to 365 days; DPA, Section 3.8) and **Proton Mail** (which holds the mailbox). Under the current design, Cloudflare touches only app code requests and license data (license key, random device ID, app version, kind of device and browser, checkout reference, buyer and clinician email), district account records (contacts, order details, license administrators and a log of changes), the count and records of free trials, and email (messages sent to Vendor's tallymetrics.app addresses, and the text copies Vendor may keep of those and of the email its services send), and Stripe collects buyer name, email, and card details under its own privacy policy; Vendor never sees card numbers. Under the current design, the app keeps student data on the customer's device, not on Vendor servers, so none of these providers is engaged to handle student data. Cloudflare and Proton Mail hold whatever a message to Vendor contains. Tallymetrics has no BAA with any of these providers. Cloudflare is reported to sign BAAs only with Enterprise customers, and Stripe is reported not to sign them, so PHI must not be sent to any of these providers, and so must not be put in an email to Vendor, unless a BAA with that provider is in place.

4.3 Business Associate will not engage a Subcontractor to handle PHI without first obtaining the written agreement required by §4.1 and telling Covered Entity.

## 5. Reporting: breaches, impermissible uses, and security incidents

5.1 **Breach of Unsecured PHI.** Business Associate will report to Covered Entity any Breach of Unsecured PHI, as required by 45 CFR §164.410, **without unreasonable delay and in no case later than 72 hours after discovery.** This matches the 72-hour notice Business Associate already gives for license and billing data and the messages it holds in the DPA (Section 8.1) and the Privacy Notice, and for license and purchase data in Terms of Service Section 7, and the documents are kept consistent on purpose. The report will identify, to the extent known: each Individual whose Unsecured PHI was breached; the types of identifiers and PHI involved; what happened and when; and the mitigation in §6. Under the current design, the app keeps student data on the customer's device, not on Vendor servers; this clause governs any PHI Vendor handles in connection with the services. Device-side incidents are handled by Covered Entity / the District as the holder of the device.

5.2 **Other impermissible use or disclosure.** Business Associate will report any use or disclosure of PHI not provided for by this BAA, on the same timeline as §5.1.

5.3 **Security Incidents.** Business Associate will report successful Security Incidents involving ePHI on the same timeline as §5.1. For **attempted** Security Incidents that are unsuccessful — including pings, port scans, unsuccessful log-on attempts, denial-of-service attempts that do not result in access, and similar routine attempts — this section serves as standing notice that such attempts occur, and no separate notice is required for each one, provided no PHI was accessed. This carve-out is standard BAA language for "attempted unsuccessful" incidents. Business Associate does not keep server security logs of the kind this clause assumes beyond what Cloudflare provides, and cannot report on logs it does not have.

5.4 Notice goes to Covered Entity at ______________________________ (customer notice contact / privacy officer) by email, with the §5.1 detail supplemented as it becomes known.

## 6. Mitigation

Business Associate will mitigate, to the extent practicable, any harmful effect known to it from a use or disclosure of PHI in violation of this BAA or the HIPAA Rules.

## 7. Support for Individual rights

Business Associate will support Covered Entity's duties to Individuals as follows. Under the current design, the app keeps student data on the customer's device, not on Vendor servers, so records requests are met by the record custodian (the District / Covered Entity), which holds the data on its own devices; Business Associate's duties below govern any PHI it handles in connection with the services, and it cannot produce, amend, or account for records held only on Covered Entity devices.

7.1 **Access (45 CFR §164.524).** Within 10 business days of a written direction from Covered Entity, Business Associate will make any PHI it holds in a designated record set available to Covered Entity (or, at Covered Entity's direction, to the Individual) so Covered Entity can meet its access duty.

7.2 **Amendment (45 CFR §164.526).** Business Associate will direct any amendment request it receives to Covered Entity, and will incorporate any amendment Covered Entity directs into any PHI it holds, within 10 business days of direction. Student data on a device can only be edited in the app by the clinician on that device.

7.3 **Accounting of disclosures (45 CFR §164.528).** Business Associate will document any disclosures of PHI it makes (other than those excepted by §164.528(a)(1)(ii)–(ix)) and provide that information to Covered Entity within 10 business days of request, so Covered Entity can answer an Individual's accounting request. Business Associate keeps no disclosure log today; one would be needed for PHI it discloses.

7.4 **Requests received directly.** If an Individual or anyone else sends Business Associate a request under §§7.1–7.3, Business Associate will forward it to Covered Entity promptly and take no action on it unless Covered Entity directs otherwise in writing.

7.5 **Delegated obligations.** To the extent Business Associate is to carry out an obligation of Covered Entity under Subpart E of 45 CFR Part 164, Business Associate will comply with the requirements of Subpart E that apply to Covered Entity in the performance of that obligation (45 CFR §164.504(e)(2)(ii)(H)). No such obligation is delegated today.

## 8. HHS access to books and records

Business Associate will make its internal practices, books, and records relating to the use and disclosure of PHI available to the Secretary of Health and Human Services, during regular business hours, for purposes of determining Covered Entity's compliance with the HIPAA Rules, subject to attorney-client privilege and other applicable protections. Business Associate is a sole operator working from a home setup today; the records that exist for this purpose are license server records and email, plus any records for PHI handled in connection with the services.

## 9. Return or destruction of PHI at termination

9.1 On termination of the Underlying Agreement for any reason, Business Associate will, at Covered Entity's choice, return to Covered Entity or securely destroy all PHI it then holds, and will retain no copies.

9.2 **Infeasibility carve-out.** If Business Associate determines returning or destroying the PHI is infeasible, it will tell Covered Entity the conditions that make it infeasible, and will extend the protections of this BAA to that PHI and limit further uses and disclosures to the purposes that make retention necessary, for as long as the PHI is retained.

9.3 Under the current design, student data remains on Covered Entity's devices under its control, and license and billing data is handled under DPA Section 9, including the tax and accounting retention carve-out, which is **not** overridden by this section for license and billing data. This section governs any PHI Business Associate holds at termination, including PHI in a message. After a message is deleted, Cloudflare's recovery copies of the database of email copies can hold it for up to 30 days; §9.2 applies until they expire.

## 10. Termination for material breach

10.1 If Covered Entity knows of a pattern of activity or practice by Business Associate that is a material breach of this BAA, Covered Entity will follow 45 CFR §164.504(e)(1)(ii): take reasonable steps to cure the breach or end the violation, including giving Business Associate an opportunity to cure, and, if those steps are unsuccessful, terminate the Underlying Agreement if feasible. Covered Entity may terminate the Underlying Agreement if it determines that Business Associate has violated a material term of this BAA (45 CFR §164.504(e)(2)(iii)).

10.2 **Cure period.** The opportunity to cure under §10.1 is 30 days from Covered Entity's notice of the material breach. If the breach is not cured within that period, Covered Entity will terminate the Underlying Agreement if feasible; if termination is not feasible, Covered Entity will report the breach to the Secretary.

## 11. Covered Entity obligations

11.1 Covered Entity will notify Business Associate of: any limitation in its Notice of Privacy Practices that may affect Business Associate's use or disclosure of PHI; any change in, or revocation of, an Individual's permission to use or disclose PHI, to the extent it may affect Business Associate; and any restriction on use or disclosure of PHI that Covered Entity has agreed to or must honor under 45 CFR §164.522, to the extent it may affect Business Associate.

11.2 Covered Entity will not request Business Associate to use or disclose PHI in any manner that would not be permissible under Subpart E of 45 CFR Part 164 if done by Covered Entity, except as this BAA permits Business Associate to do so for its own management or legal responsibilities.

11.3 HIPAA and FERPA both can apply for the populations and settings Tallymetrics serves, in schools and in clinics. This BAA covers PHI Business Associate receives, creates, maintains, or transmits in connection with the services, and the DPA covers student data, education records, and license and billing data. HIPAA and FERPA do not both apply to the same record: protected health information excludes education records covered by FERPA (45 CFR §160.103).

## 12. General

- **Regulatory references.** A reference to a section of the HIPAA Rules means that section as amended, including the 2013 Omnibus Rule duties that apply directly to business associates.
- **Amendment.** The parties agree to amend this BAA as needed for Covered Entity to comply with the HIPAA Rules. No amendment is effective unless written and signed, except a regulatory amendment under the prior sentence.
- **Interpretation.** This BAA is interpreted in a manner consistent with the HIPAA Rules; ambiguities are resolved to permit compliance.
- **No third-party beneficiaries.** There are no third-party beneficiaries of this BAA, except Individuals as to their own rights under the HIPAA Rules.
- **Governing law:** the laws of the State of Oregon. Federal HIPAA requirements control where they conflict with state law, except where state law is more stringent.
- **Survival.** Sections 3, 5, 6, 8, and 9 survive termination for as long as Business Associate retains any PHI.

## Signatures

Business Associate: Tallymetrics LLC

Signature: ______________________________  Devin Lewis, Sole Member  Date: ____________

Covered Entity: ______________________________

Signature: ______________________________  Name / title: ______________________________  Date: ____________
