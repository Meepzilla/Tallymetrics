# Tallymetrics Terms of Service

> **DRAFT, not in effect.** Nothing in this document is final until Devin approves the decisions in the legal review's DECISIONS.md (not in this repository). Review with a lawyer before publishing.
>
> Update 2026-12-25 at Devin's direction: the business will be Tallymetrics LLC, a single-member Oregon limited liability company, effective January 1, 2027, matching the BAA, DPA and VPAT drafts, and the DECISION 1 flag is removed. **The LLC is not filed yet: do not publish this with the LLC's name until the filing is complete and the LLC is in effect (January 1, 2027 or later).** If it must be published sooner, the party is Devin Lewis, doing business as Tallymetrics. The in-app Terms page keeps that name until then.
>
> Updated 2026-12-25: section 8 now covers ownership, copying, reverse engineering, the goal bank and competing products, and continues after the terms end (section 12). *(Lawyer: confirm section 8 is enforceable for consumers and public agencies.)*
>
> Fixed draft prepared 2026-12-22 from repo master `docs/legal/terms-of-service.md`. Changes from the source draft: section 6 grace period limited to paid licenses, section 7 now discloses the encrypted recoverable key copy and carries the 72-hour breach notice, DPA wording softened, prices and device limits named, placeholders prefilled from DECISIONS.md and flagged inline.

Effective [DECISION 4 - prefilled, confirm or change: effective date left blank, to be set to the launch day]

These terms are an agreement between you and Tallymetrics LLC, an Oregon limited liability company ("we", "us") for your use of Tallymetrics (the "App"). By starting a trial, buying a license, or using a license key, you agree to them. If you are agreeing for a district or other organization, you confirm you are authorized to bind it, and "you" means that organization.

## 1. What Tallymetrics is

Tallymetrics is an app for recording and reporting progress on IEP goals. It stores student information **only on the device where you enter it**. We never receive, store or have access to student data. You are responsible for the data you enter, for keeping the device secure, and for keeping backups.

## 2. Free trial

Each device gets a 60-day free trial with full features and no payment card. When it ends, the App becomes **read-only** until a license is entered: you can still view, print, export, back up, restore and delete your data, but you can't add or change it. There is no grace period after a free trial. Deleting your data doesn't start a new trial. Restoring a backup continues the trial it came from, so it can shorten or end the trial on that device.

## 3. Licenses and plans

- **Solo plans.** A monthly subscription at $24 per month or a yearly subscription at $219 per year, for one clinician, bought online.
- **District plans.** A yearly site license at $199 per teacher (clinician) per year, bought by quote and invoice. The order or quote sets the number of clinicians and the term.
- **License keys.** A Solo purchase comes with one key, for up to 3 devices belonging to the same clinician. Under a district plan, each clinician in the order gets their own key, for up to 3 devices belonging to that clinician, unless the order states a different number of devices. The district can replace or revoke its clinicians' keys, up to the number of clinicians in the order.
- **Lifetime licenses** are hand-issued only and are not for sale.
- There is no School tier.
- **Don't share keys** outside your license. We may limit or revoke a key that is shared, resold or used beyond its plan.
- **What you get.** We grant you a non-exclusive, non-transferable right to use the App during your license term, subject to these terms. We keep all rights in the App itself.
- **Your content is yours.** You and your district keep every right in the student information, notes, goal text and reports you enter into the App or produce with it. We claim no right in any of it, and nothing in these terms gives us a license to use it. We never receive it in the first place: it stays on your device (see section 1).

## 4. Payment and automatic renewal

- **Solo subscriptions renew automatically** at the end of each month or year, at the price shown when you bought, until you cancel. We'll tell you before any price change takes effect, and you can cancel before it applies.
- Payments are handled by Stripe. We never see or store your card number.
- **Cancel any time** through the "Manage subscription" link in Settings → License, or by writing to [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me]. Cancelling stops the next renewal. The App keeps working until the end of the period you paid for.
- District licenses are invoiced and do not renew automatically unless the order says so.
- Prices don't include taxes, which are added where required.

## 5. Refunds

See the Refund and Cancellation Policy, which is part of these terms.

## 6. When a license ends

- **Paid licenses only:** when a paid license ends or is cancelled and not renewed, the App keeps working for a 30-day grace period, then becomes read-only (see section 2).
- **Free trial:** no grace period. When the 60-day free trial ends, the App becomes read-only straight away.
- **Your data is never deleted or locked away by us**: it stays on your device, and viewing, exporting, CSV export, backup, restore and deletion always work, in read-only mode and at every other stage. Exports are never locked.

## 7. Your data and privacy

The Privacy Notice (https://tallymetrics.app/privacy/) explains what the App stores and what the license server receives. In short: the license server receives only your license key, a random device ID, the App version and the kind of device and browser, and, for a license bought online, the email address given at checkout so your key can be delivered and resent, and, for 24 hours after buying, the payment provider's checkout ID, which the purchase page sends once to show you your key. During a free trial it receives the day the trial started, once per device, and keeps a total for each day; unless you turn it off in Settings → License, it also receives and keeps the device's random ID, that day and the kind of device and browser. The Privacy Notice also covers the business records we keep about customers and districts.

The license server also keeps an **encrypted, recoverable copy of your license key**, so a lost key can be reissued to the buyer. The copy is encrypted and can only be opened with a secret that is kept separately from the license database. For a district license, the server keeps the email address the district gave for the clinician and the same kind of encrypted copy. For a license we issue to you directly, it keeps the email address given for that license and the same kind of encrypted copy. The license server never receives student data. Our hosting provider, Cloudflare, sees the network (IP) address, time and requested path of each app load, license check and free trial message in order to answer it; the license server does not record IP addresses.

**Breach notice.** If we ever discover a breach affecting license or purchase information, we will tell affected buyers by email within 72 hours of learning about it, and say what was affected, when it happened, and what we have done about it. This notice covers license and purchase data only. Student data cannot be affected by a server breach, because it never reaches a server.

For districts, the App's handling of student data is described in our data privacy documentation. [DECISION 6 - prefilled default, confirm or change: A data privacy agreement (DPA) is in preparation and is not yet available to sign. We will consider a district's own DPA on request.]

## 8. Ownership and acceptable use

We own the App, including its code, design, text, artwork and built-in goal bank, or have the right to use them. These terms give you a right to use the App, not ownership of any part of it.

- **No copying or reselling.** Don't copy, modify, translate, republish, sell, rent, sublicense or distribute the App or any part of it, except for the copies your device makes when you install and use it normally.
- **No reverse engineering.** Don't decompile, disassemble or reverse-engineer the App or its license keys, or try to obtain its source code.
- **No extracting the goal bank.** Don't scrape, bulk-export or republish the built-in goal bank, templates or other content, or use them to build another goal bank, dataset or product, or to train AI models.
- **No competing products.** Don't use the App, its content or its design to create, or help someone else create, a product that competes with it.
- **No getting around licensing.** Don't bypass or tamper with licensing, trials or device limits, or overload or interfere with the license server.
- **Our notices and name.** Don't remove copyright or other notices, or use the Tallymetrics name or logo in a way that suggests we made or endorse something we didn't.
- **Follow the law.** Don't use the App in breach of any law, including student privacy laws. You are responsible for having the right to record the student information you enter.

**Your work stays yours.** Nothing here limits your own data, or your professional use of goals from the goal bank: you can edit them, put them in students' IEPs, and print, export and share the reports, plans and records you make, during and after your license.

These limits apply as far as the law allows. They don't take away rights the law says can't be waived, or rights you have under the licenses of open-source components in the App.

**Reporting a security problem.** If you believe you have found a security problem in the App or the license server, please write to devinllewis+tallymetrics@pm.me before doing anything else with it. Good-faith reports are welcome, will be taken seriously, and will not be pursued against the person who made them.

## 9. Updates and availability

We may update the App to fix problems, improve it or keep it secure. The App works offline, but activating and renewing a license need an internet connection now and then. We aim to keep the license server available but don't promise it will be uninterrupted.

## 10. Disclaimers

The App is a record-keeping tool. It does not make clinical or eligibility decisions, and progress reports it produces should be reviewed by a qualified professional before use. **Except as required by law, the App is provided "as is", without warranties of any kind**, including fitness for a particular purpose and that it will be error-free. Keep backups: data on a device can be lost if the device is lost, reset or its browser storage is cleared.

## 11. Limitation of liability

To the extent the law allows, we are not liable for indirect, incidental, special or consequential damages, or for lost data or profits. Our total liability for any claim is limited to the amount you paid for the App in the 12 months before the claim. *(Lawyer: confirm wording, and how it applies to consumers and public agencies. Carried over from the source draft, still open.)*

## 12. Ending these terms

You can stop using the App at any time. We may suspend or end a license that breaks these terms, after notice where reasonable. Sections 6, 8, 10, 11 and 13 continue after these terms end.

## 13. General

- **Governing law:** the laws of the State of [DECISION 2 - prefilled, confirm or change: Oregon], without regard to its conflict-of-law rules. *(Lawyer: public-agency buyers may require their own state's law. Carried over from the source draft, still open.)*
- **Changes:** we may update these terms. We'll post the new version with its effective date and, for material changes, tell subscribers by email at least 30 days ahead. Continuing to use the App after that means you accept them; if you don't, cancel and ask for a pro-rated refund of any prepaid period.
- **Order of precedence:** for district purchases, a signed order or data privacy agreement wins over these terms where they conflict.
- **Contact:** Tallymetrics LLC, [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me].
