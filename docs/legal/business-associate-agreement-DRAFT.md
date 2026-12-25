# Tallymetrics Business Associate Agreement — Working Draft

> **DRAFT — NOT FOR SIGNATURE.** Working draft prepared 2026-12-23 for Devin's review. Not legally final, not lawyer reviewed, not certified or approved. Do not sign, publish, or send until every [DECISION] and [LAWYER REVIEW] item is resolved.
>
> Correction 2026-12-23 at Devin's direction: HIPAA and FERPA are both treated as applicable for the populations this tool can be used for; earlier not-applicable framing removed.
>
> Update 2026-12-23 at Devin's direction: settled facts applied and their DECISION flags removed. Governing law is Oregon. Contact is devinllewis+tallymetrics@pm.me, the customer-facing address (email switch merged in PR #377 and #378; the +git address is the admin and sign-in identity only and does not belong in a customer document). All other DECISION and LAWYER REVIEW items remain open.
>
> Second update 2026-12-23 at Devin's direction: questions answerable from Devin's recorded intentions were answered and their flags removed. Business Associate is Tallymetrics LLC, sole member Devin Lewis, effective January 1, 2027 (filing not yet made, sign only after it completes). Section 3.3 amend-before-ship is committed. Breach notice is 72 hours, matching the DPA Section 8.1, Privacy Notice, and Terms Section 7 commitment, and Section 5.2 follows the same timeline. Still open, because no intention is on record or a lawyer is required: the day counts in Sections 7.1 to 7.3, the cure period and reciprocal right in Section 10.2, the HIPAA/FERPA interaction in Section 11.3, and every LAWYER REVIEW gap item.
>
> Update 2026-12-25: corrected the lists of what Vendor holds and encrypts, the provider BAA flag in Section 4.2, and the HIPAA references in Sections 7.3 and 10.1; added Section 7.5 (delegated obligations); and noted that HIPAA and FERPA do not both apply to the same record.

## Scope note — read first, in plain language

Tallymetrics is used with populations and in settings where both HIPAA and FERPA can apply. This BAA is a working draft for the populations and settings the tool serves, and it is drafted to work alongside obligations under both HIPAA and FERPA, together with the DPA between the parties. HIPAA and FERPA do not both apply to the same record: protected health information excludes education records covered by FERPA (45 CFR §160.103).

The architecture facts are these, and they stand on their own. All student data stays in browser storage on the clinician's own device and is not sent to a Tallymetrics server. The license server holds only license, billing and account data: a license key hash and an encrypted copy of the key, random device IDs, the app version, the kind of device and browser, first and last check-in dates, plan, status and dates, payment references, the buyer's or clinician's email address, and any note Vendor adds; and, for a district, its name, contact, order details and Vendor's notes on them, license administrators with their roles and sign-in times, and a log of changes (DPA, Section 3.2). It also holds the number of free trials started each day, with nothing that identifies who started them, and, for trials whose user has not turned it off, the device's random ID, the day the trial started and the kind of device and browser. Payments are handled by Stripe.

**The obligations in this draft cover protected health information (PHI) that Tallymetrics receives, creates, maintains, or transmits in connection with the services.** Clauses that assume systems or a workforce Tallymetrics does not have today are flagged inline as [ARCHITECTURE NOTE], [DECISION], or [LAWYER REVIEW], and genuine gaps are flagged honestly in Section 3.2. Nothing in this draft invents a control Tallymetrics does not have.

---

This Business Associate Agreement ("BAA") is entered into between:

- **Covered Entity / Customer:** [blank — customer legal name] ("Covered Entity"), and
- **Business Associate:** **Tallymetrics LLC** ("Business Associate" or "Vendor"), a single-member Oregon limited liability company, sole member Devin Lewis, effective January 1, 2027, with the Tallymetrics IP assigned to it. [NOTE — the LLC is not filed yet, nothing filed or paid as of this draft. Do not sign this BAA until the filing is complete. If a BAA must be signed before the filing, the Business Associate party is Devin Lewis, doing business as Tallymetrics.]

and is incorporated into the Tallymetrics Terms of Service, any DPA between the parties, and any order between them (together, the "Underlying Agreement"). If this BAA conflicts with the Underlying Agreement about PHI, this BAA controls for PHI.

**Effective date:** [blank — to be set on signing]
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

2.1 Business Associate may use or disclose PHI **only** as permitted or required by this BAA or as required by law, and only to perform the services in the Underlying Agreement. [ARCHITECTURE NOTE — under the current design, student data is held on the customer's device, not on Vendor servers; this clause governs any PHI Vendor handles in connection with the services.]

2.2 **Minimum necessary.** Business Associate will limit uses, disclosures, and requests for PHI to the minimum necessary to accomplish the intended purpose, per 45 CFR §§164.502(b) and 164.514(d). [ARCHITECTURE NOTE — under the current design, student data is held on the customer's device, not on Vendor servers; this clause governs any PHI Vendor handles in connection with the services. LAWYER REVIEW — minimum-necessary policies and role-based limits do not exist as written documents today; do not represent that they do.]

2.3 Business Associate will not use or disclose PHI in a manner that would violate Subpart E of 45 CFR Part 164 if done by Covered Entity, except as this BAA permits.

2.4 **No marketing, fundraising, or sale of PHI.** Business Associate will not use PHI for marketing or fundraising, and will not directly or indirectly receive remuneration in exchange for PHI (sale of PHI), except as permitted in writing by Covered Entity and by 45 CFR §164.502(a)(5). This matches the DPA and Privacy Notice position for all data: no sale, no advertising use, no AI training use.

## 3. Safeguards

3.1 **Privacy safeguards.** Business Associate will use appropriate safeguards, and comply with Subpart C of 45 CFR Part 164 for ePHI, to prevent use or disclosure of PHI other than as provided by this BAA. [ARCHITECTURE NOTE — under the current design, student data is held on the customer's device, not on Vendor servers, and the license server holds only license and billing data (see the DPA, Section 3); this clause governs any PHI Vendor handles in connection with the services.]

3.2 **Security Rule safeguards for ePHI.** Where Business Associate creates, receives, maintains, or transmits ePHI, it will implement administrative, physical, and technical safeguards that reasonably and appropriately protect the confidentiality, integrity, and availability of that ePHI, per 45 CFR Part 164, Subpart C. [LAWYER REVIEW / GAP — the following are **not** in place today as Vendor systems or documents and are not claimed: server-side encryption of PHI at rest or in transit on Vendor systems (the encryption of student data that exists in the product today is on the device and controlled by the clinician, not by Vendor: opt-in Passcode Protection, AES-256, and optional password-protected backup files; on Vendor systems, only the recoverable copy of each license key is encrypted by the application, and that is not PHI), server audit logs for PHI access, server access controls or unique user IDs for PHI systems, workforce training records, a written risk analysis, or any workforce beyond the sole operator. Meeting Subpart C duties in full requires building and documenting these. A lawyer and a security review are needed before this section can be signed without the flags.]

3.3 Nothing in this section converts the on-device app architecture into a Vendor-hosted system. If a future feature changes where data is stored, this BAA and the DPA must be amended first, before the feature ships. Business Associate commits to that amend-before-ship order.

## 4. Subcontractors

4.1 Per 45 CFR §§164.502(e) and 164.308(b), Business Associate will ensure that any Subcontractor that creates, receives, maintains, or transmits PHI on its behalf agrees in writing to the same restrictions, conditions, and requirements that apply to Business Associate for that PHI.

4.2 **Current state:** Business Associate's only service providers are **Cloudflare** (app hosting; license server on Workers and license database in D1), **Stripe** (payment processing), **Resend** (email delivery for the license server, district portal and license admin app: staff and buyer email addresses and messages, which can hold a license key) and the provider of the support mailbox [DECISION — name it]. Under the current design, Cloudflare touches only app code requests and license data (license key, random device ID, app version, kind of device and browser, checkout reference, buyer and clinician email), district account records (contacts, order details, license administrators and a log of changes) and the count and records of free trials, and Stripe collects buyer name, email, and card details under its own privacy policy; Vendor never sees card numbers. [ARCHITECTURE NOTE — under the current design, student data is held on the customer's device, not on Vendor servers, so none of these providers is engaged to handle student data. LAWYER REVIEW — confirm what agreements are needed with Cloudflare, Stripe, Resend and the mailbox provider for the data each one handles, and what changes if the design changes so that PHI is handled on Cloudflare-hosted systems. Flag: Tallymetrics has no BAA with Cloudflare or Stripe (FACT CHECK: confirm the same for Resend and the mailbox provider). Cloudflare is reported to sign BAAs only with Enterprise customers, and Stripe is reported not to sign them (LAWYER REVIEW / FACT CHECK: confirm with each provider), so PHI must not be sent to any of these providers unless a BAA with it is in place.]

4.3 Business Associate will not engage a Subcontractor to handle PHI without first obtaining the written agreement required by §4.1 and telling Covered Entity.

## 5. Reporting: breaches, impermissible uses, and security incidents

5.1 **Breach of Unsecured PHI.** Business Associate will report to Covered Entity any Breach of Unsecured PHI, as required by 45 CFR §164.410, **without unreasonable delay and in no case later than 72 hours after discovery.** This matches the 72-hour notice Business Associate already gives for license and billing data in the DPA (Section 8.1), the Privacy Notice, and Terms of Service Section 7, and the two documents are kept consistent on purpose. The report will identify, to the extent known: each Individual whose Unsecured PHI was breached; the types of identifiers and PHI involved; what happened and when; and the mitigation in §6. [ARCHITECTURE NOTE — under the current design, student data is held on the customer's device, not on Vendor servers; this clause governs any PHI Vendor handles in connection with the services. Device-side incidents are handled by Covered Entity / the District as the holder of the device.]

5.2 **Other impermissible use or disclosure.** Business Associate will report any use or disclosure of PHI not provided for by this BAA, on the same timeline as §5.1.

5.3 **Security Incidents.** Business Associate will report successful Security Incidents involving ePHI on the same timeline as §5.1. For **attempted** Security Incidents that are unsuccessful — including pings, port scans, unsuccessful log-on attempts, denial-of-service attempts that do not result in access, and similar routine attempts — this section serves as standing notice that such attempts occur, and no separate notice is required for each one, provided no PHI was accessed. This carve-out is standard BAA language for "attempted unsuccessful" incidents. [LAWYER REVIEW — confirm the carve-out wording. ARCHITECTURE NOTE / GAP — Vendor does not keep server security logs of the kind this clause assumes beyond what Cloudflare provides, and cannot report on logs it does not have.]

5.4 Notice goes to Covered Entity at [blank — customer notice contact / privacy officer] by email, with the §5.1 detail supplemented as it becomes known.

## 6. Mitigation

Business Associate will mitigate, to the extent practicable, any harmful effect known to it from a use or disclosure of PHI in violation of this BAA or the HIPAA Rules.

## 7. Support for Individual rights

Business Associate will support Covered Entity's duties to Individuals as follows. [ARCHITECTURE NOTE — under the current design, student data is held on the customer's device, not on Vendor servers, so records requests are met by the record custodian (the District / Covered Entity), which holds the data on its own devices; Business Associate's duties below govern any PHI it handles in connection with the services, and it cannot produce, amend, or account for records held only on Covered Entity devices.]

7.1 **Access (45 CFR §164.524).** Within [DECISION — number of days not set; suggest 10 business days] of a written direction from Covered Entity, Business Associate will make any PHI it holds in a designated record set available to Covered Entity (or, at Covered Entity's direction, to the Individual) so Covered Entity can meet its access duty. [ARCHITECTURE NOTE — see the note at the head of this section.]

7.2 **Amendment (45 CFR §164.526).** Business Associate will direct any amendment request it receives to Covered Entity, and will incorporate any amendment Covered Entity directs into any PHI it holds, within [DECISION — number of days not set] of direction. [ARCHITECTURE NOTE — student data on a device can only be edited in the app by the clinician on that device.]

7.3 **Accounting of disclosures (45 CFR §164.528).** Business Associate will document any disclosures of PHI it makes (other than those excepted by §164.528(a)(1)(i)–(ix)) and provide that information to Covered Entity within [DECISION — number of days not set] of request, so Covered Entity can answer an Individual's accounting request. [GAP — Business Associate keeps no disclosure log today; one would be needed for PHI it discloses.]

7.4 **Requests received directly.** If an Individual or anyone else sends Business Associate a request under §§7.1–7.3, Business Associate will forward it to Covered Entity promptly and take no action on it unless Covered Entity directs otherwise in writing.

7.5 **Delegated obligations.** To the extent Business Associate is to carry out an obligation of Covered Entity under Subpart E of 45 CFR Part 164, Business Associate will comply with the requirements of Subpart E that apply to Covered Entity in the performance of that obligation (45 CFR §164.504(e)(2)(ii)(H)). No such obligation is delegated today. [LAWYER REVIEW: new clause, added 2026-12-25; confirm the wording.]

## 8. HHS access to books and records

Business Associate will make its internal practices, books, and records relating to the use and disclosure of PHI available to the Secretary of Health and Human Services, during regular business hours, for purposes of determining Covered Entity's compliance with the HIPAA Rules, subject to attorney-client privilege and other applicable protections. [LAWYER REVIEW — Vendor is a sole operator working from a home / personal setup today. Confirm how "regular business hours" access works in practice, and which records exist for this purpose: license server records and email, plus any records for PHI handled in connection with the services.]

## 9. Return or destruction of PHI at termination

9.1 On termination of the Underlying Agreement for any reason, Business Associate will, at Covered Entity's choice, return to Covered Entity or securely destroy all PHI it then holds, and will retain no copies.

9.2 **Infeasibility carve-out.** If Business Associate determines returning or destroying the PHI is infeasible, it will tell Covered Entity the conditions that make it infeasible, and will extend the protections of this BAA to that PHI and limit further uses and disclosures to the purposes that make retention necessary, for as long as the PHI is retained.

9.3 [ARCHITECTURE NOTE — under the current design, student data remains on Covered Entity's devices under its control, and license / billing data is handled under DPA Section 9, including the tax and accounting retention carve-out, which is **not** overridden by this section for license and billing data. This section governs any PHI Business Associate holds at termination. LAWYER REVIEW — confirm the DPA retention carve-out and this section do not conflict for any mixed record, for example a checkout email attached to a license.]

## 10. Termination for material breach

10.1 If Covered Entity knows of a pattern of activity or practice by Business Associate that is a material breach of this BAA, Covered Entity will follow 45 CFR §164.504(e)(1)(ii): take reasonable steps to cure the breach or end the violation, including giving Business Associate an opportunity to cure, and, if those steps are unsuccessful, terminate the Underlying Agreement if feasible. Covered Entity may terminate the Underlying Agreement if it determines that Business Associate has violated a material term of this BAA (45 CFR §164.504(e)(2)(iii)).

10.2 [LAWYER REVIEW — cure period length is not set in the HIPAA text and no period is picked here. DECISION — set a cure period (for example 10 or 30 days) or leave the statutory structure only. Also confirm whether Business Associate needs a reciprocal right if Covered Entity's instructions would require a HIPAA violation; see §11.]

## 11. Covered Entity obligations

11.1 Covered Entity will notify Business Associate of: any limitation in its Notice of Privacy Practices that may affect Business Associate's use or disclosure of PHI; any change in, or revocation of, an Individual's permission to use or disclose PHI, to the extent it may affect Business Associate; and any restriction on use or disclosure of PHI that Covered Entity has agreed to or must honor under 45 CFR §164.522, to the extent it may affect Business Associate.

11.2 Covered Entity will not request Business Associate to use or disclose PHI in any manner that would not be permissible under Subpart E of 45 CFR Part 164 if done by Covered Entity, except as this BAA permits Business Associate to do so for its own management or legal responsibilities.

11.3 [DECISION / LAWYER REVIEW — HIPAA and FERPA both can apply for the populations and settings Tallymetrics serves, in schools and in clinics, though not to the same record (see the scope note). Confirm for each customer type (school, clinic) how the two regimes interact, how this BAA and the DPA work together, and which document controls for which data, before signing.]

## 12. General

- **Regulatory references.** A reference to a section of the HIPAA Rules means that section as amended, including the 2013 Omnibus Rule duties that apply directly to business associates.
- **Amendment.** The parties agree to amend this BAA as needed for Covered Entity to comply with the HIPAA Rules. No amendment is effective unless written and signed, except a regulatory amendment under the prior sentence. [LAWYER REVIEW — automatic-amendment clauses are commonly negotiated; confirm.]
- **Interpretation.** This BAA is interpreted in a manner consistent with the HIPAA Rules; ambiguities are resolved to permit compliance.
- **No third-party beneficiaries.** There are no third-party beneficiaries of this BAA, except Individuals as to their own rights under the HIPAA Rules. [LAWYER REVIEW — confirm.]
- **Governing law:** the laws of the State of Oregon. Federal HIPAA requirements control where they conflict with state law, except where state law is more stringent. [LAWYER REVIEW.]
- **Survival.** Sections 3, 5, 6, 8, and 9 survive termination for as long as Business Associate retains any PHI.

## Signatures

**[DRAFT — NOT FOR SIGNATURE]**

Business Associate: Tallymetrics LLC [NOTE — sign only after the LLC filing is complete; before then, the party is Devin Lewis, doing business as Tallymetrics]

Signature: ______________________________  Devin Lewis, Sole Member  Date: ____________

Covered Entity: [blank — legal name]

Signature: ______________________________  Name / title: ______________________________  Date: ____________
