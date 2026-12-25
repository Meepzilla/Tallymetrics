# Legal drafts

Drafts of the documents Tallymetrics needs before it takes payment. **None is in effect.** The Terms, Refund and Privacy drafts carry the fixed wording from the legal consistency review of 2026-12-22, and section 8 of the Terms was expanded on 2026-12-25. The app has draft Terms and Refund pages, linked from Settings. Every document is still marked **DRAFT**, because, apart from the business name (Decision 1, decided 2026-12-25), the decisions in the review's DECISIONS.md (not in this repository) are prefilled but not all confirmed by Devin, and the placeholders flagged inline as `[DECISION n - prefilled, confirm or change]` are not final. The drafts are written to match what the code does, but they are not legal advice: have a lawyer review them before launch, especially the parts flagged in each file.

| Document | File | Where it goes |
|---|---|---|
| Terms of Service | [terms-of-service.md](terms-of-service.md) | The Terms page in the app (`src/app/(app)/terms/page.tsx`), linked from Settings; also to be linked from the checkout at launch. Keep the two in step, except the business name: the page keeps Devin Lewis, doing business as Tallymetrics, until the LLC is in effect |
| Refund and cancellation policy | [refund-policy.md](refund-policy.md) | Part of the Terms, with its own page in the app (`src/app/(app)/refund/page.tsx`), linked from Settings. Keep the two in step |
| Privacy Notice | [privacy-policy.md](privacy-policy.md) | The Privacy page in the app (`src/app/(app)/privacy/page.tsx`). Its licensing section appears only while `LICENSING_ENABLED` is on |
| Data privacy agreement | [data-privacy-agreement-DRAFT.md](data-privacy-agreement-DRAFT.md) | For districts that need one. Not for signature yet |
| Business associate agreement | [business-associate-agreement-DRAFT.md](business-associate-agreement-DRAFT.md) | For customers that need one under HIPAA. Not for signature yet |
| VPAT (accessibility) | [vpat-DRAFT.md](vpat-DRAFT.md) | For districts that ask for one. A self-assessment, not a certification |

## Fill in before launch

The bracketed placeholders from the first drafts are prefilled from the review's DECISIONS.md and flagged inline as `[DECISION n - prefilled, confirm or change]`. Unless marked decided or settled, none is final until Devin confirms it:
- Business legal name: decided 2026-12-25, Tallymetrics LLC, a single-member Oregon limited liability company, effective January 1, 2027. It is not filed yet. Once the filing is complete and the LLC is in effect, and before launch: change the name on the in-app Terms page (`src/app/(app)/terms/page.tsx`, the opening paragraph and Contact), which still says Devin Lewis, doing business as Tallymetrics; move the Stripe account to the LLC; sign the assignment of the Tallymetrics IP to the LLC; and remove the "not filed yet" notes from the drafts.
- App address: decided 2026-12-25, https://tallymetrics.app. The domain is not registered or in use yet. Before launch, finish [the move](../roadmap.md#moving-to-tallymetricsapp) and remove the "planned" notes from the data privacy agreement and the VPAT.
- Governing law state: prefilled as Oregon.
- Support email: prefilled as devinllewis+tallymetrics@pm.me, the district quote contact. Confirm before it becomes the published support, refund and privacy address.
- Effective date: left blank in each document, to be set to the launch day.
- Settled prices and trial (confirmed 2026-12-23, already carried in the Terms, Refund, licensing doc and plans data): Solo $24 per month or $219 per year, District $199 per teacher per year, and a 60-day free trial with no card, then read-only. The 30-day grace period after a paid license expires and the 30-day yearly refund window are separate numbers and do not change with the trial. Solo checkout stays paused pending legal review and both buy links stay null until it reopens.
- District refund fallback (where a quote or invoice is silent) and the DPA wording are open decisions; the drafts use the defaults recorded in DECISIONS.md.

## Questions for the lawyer

1. **Automatic renewal.** Oregon's automatic renewal law (ORS 646A.292–646A.295) and similar laws elsewhere require clear disclosure of renewal terms before purchase, consent, an acknowledgment after purchase, and an easy way to cancel online. Check that the checkout wording, Stripe's receipt and the customer portal meet them.
2. **Liability cap and warranty disclaimer** wording for consumers and for public-agency buyers, who often can't accept some limits.
3. **District orders.** Districts usually send their own terms or a purchase order, and may require their data privacy agreement. Decide which document wins when they conflict.
4. **Sales tax** on software subscriptions in the states you sell to (Stripe Tax can report it).
5. **Copying and reverse engineering** (Terms, section 8). Check that the limits on copying, reverse engineering, extracting the goal bank and building a competing product are enforceable for consumers and public agencies.
