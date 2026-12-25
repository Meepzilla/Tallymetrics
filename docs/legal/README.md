# Legal documents

**In effect since December 25, 2026:** the Terms of Service, the refund and cancellation policy (part of the Terms) and the Privacy Notice, published in the app and linked from Settings. **Still drafts, not for signature:** the data privacy agreement, the business associate agreement and the VPAT.

They are written to match what the code does, but they are not legal advice and **a lawyer has not reviewed them yet**: see the questions below. Changing one that is in effect: update the document and its page together and change the date. Material changes to the Terms need 30 days' email notice to subscribers, and a privacy change that affects license holders or district contacts needs an email before it takes effect.

| Document | File | Where it goes |
|---|---|---|
| Terms of Service | [terms-of-service.md](terms-of-service.md) | The Terms page in the app (`src/app/(app)/terms/page.tsx`), linked from Settings; also to be linked from the checkout at launch. Keep the two in step |
| Refund and cancellation policy | [refund-policy.md](refund-policy.md) | Part of the Terms, with its own page in the app (`src/app/(app)/refund/page.tsx`), linked from Settings. Keep the two in step |
| Privacy Notice | [privacy-policy.md](privacy-policy.md) | The Privacy page in the app (`src/app/(app)/privacy/page.tsx`). Its licensing section appears only while `LICENSING_ENABLED` is on |
| Data privacy agreement | [data-privacy-agreement-DRAFT.md](data-privacy-agreement-DRAFT.md) | For districts that need one. Not for signature yet |
| Business associate agreement | [business-associate-agreement-DRAFT.md](business-associate-agreement-DRAFT.md) | For customers that need one under HIPAA. Not for signature yet |
| VPAT (accessibility) | [vpat-DRAFT.md](vpat-DRAFT.md) | For districts that ask for one. A self-assessment, not a certification |

## Still to do

- Business legal name: decided 2026-12-25, Tallymetrics LLC, a single-member Oregon limited liability company, effective January 1, 2027. It is not filed yet. Once the filing is complete and the LLC is in effect, change the name in all three published documents and their pages (Terms: the opening paragraph and Contact; Privacy Notice: "Published by"), which say Devin Lewis, doing business as Tallymetrics; move the Stripe account to the LLC; sign the assignment of the Tallymetrics IP to the LLC; and remove the "not filed yet" notes from the drafts.
- App address: decided 2026-12-25, https://tallymetrics.app. The domain is not registered or in use yet. Before launch, finish [the move](../roadmap.md#moving-to-tallymetricsapp) and remove the "planned" notes from the data privacy agreement and the VPAT.
- Published with these values: governing law Oregon, contact devinllewis+tallymetrics@pm.me, effective December 25, 2026.
- Settled prices and trial (confirmed 2026-12-23, already carried in the Terms, Refund, licensing doc and plans data): Solo $24 per month or $219 per year, District $199 per teacher per year, and a 60-day free trial with no card, then read-only. The 30-day grace period after a paid license expires and the 30-day yearly refund window are separate numbers and do not change with the trial. Solo checkout stays paused pending legal review and both buy links stay null until it reopens.
- District refund fallback (where a quote or invoice is silent) is an open decision: the policy says only that the quote or invoice decides. The DPA wording is open too.

## Questions for the lawyer

1. **Automatic renewal.** Oregon's automatic renewal law (ORS 646A.292–646A.295) and similar laws elsewhere require clear disclosure of renewal terms before purchase, consent, an acknowledgment after purchase, and an easy way to cancel online. Check that the checkout wording, Stripe's receipt and the customer portal meet them.
2. **Liability cap and warranty disclaimer** wording for consumers and for public-agency buyers, who often can't accept some limits.
3. **District orders.** Districts usually send their own terms or a purchase order, and may require their data privacy agreement. Decide which document wins when they conflict.
4. **Sales tax** on software subscriptions in the states you sell to (Stripe Tax can report it).
5. **Copying and reverse engineering** (Terms, section 8). Check that the limits on copying, reverse engineering, extracting the goal bank and building a competing product are enforceable for consumers and public agencies.
6. **Agreeing to the Terms.** They say that starting a trial means agreeing, but the app starts a trial by itself and links the Terms only from Settings. Is that enough, or should the first screen ask? On a new device the pages also open only after the passcode screen, when the trial has already started, so nobody can read them first. The same question applies to people already using the app on December 25, 2026.
7. **Governing law.** Public-agency buyers may require their own state's law.
8. **Privacy Notice.** Confirm the statement that the app meets the requirements of FERPA and ORS 336.184, the 72-hour breach promise, and the promises about marketing emails, surveys and testimonials. Should it name the email provider? Is sharing a trial's device ID by default acceptable on district devices?
9. **Business name.** Until the LLC is in effect the party is Devin Lewis, doing business as Tallymetrics. Does Oregon need that name registered as an assumed business name first?
