# Legal drafts

Drafts of the documents Tallymetrics needs before it takes payment. **None is in effect.** Updated 2026-12-22 from the legal consistency review: the Terms, Refund and Privacy drafts in this folder carry the fixed wording from that review, and draft Terms and Refund pages are added in the app on the same branch, linked from Settings → License. Every document is still marked **DRAFT, not in effect**, because the six decisions in the review's DECISIONS.md are prefilled but not yet confirmed by Devin, and the placeholders flagged inline as `[DECISION n - prefilled, confirm or change]` are not final. They are written to match what the code does, but they are not legal advice: have a lawyer review them before launch, especially the parts flagged in each file.

| Document | File | Where it goes at launch |
|---|---|---|
| Terms of Service | [terms-of-service.md](terms-of-service.md) | A Terms page in the app, linked from Settings → License and the checkout |
| Refund and cancellation policy | [refund-policy.md](refund-policy.md) | Part of the Terms, also linked on its own from Settings → License |
| Privacy Notice | [privacy-policy.md](privacy-policy.md) | The Privacy page in the app (`src/app/(app)/privacy/page.tsx`). Its licensing section appears only while `LICENSING_ENABLED` is on |

## Fill in before launch

The bracketed placeholders from the first drafts are prefilled from the review's DECISIONS.md and flagged inline as `[DECISION n - prefilled, confirm or change]`. None is final until Devin confirms it:
- Business legal name: prefilled as Devin Lewis, doing business as Tallymetrics (sole proprietor, per the Stripe account record).
- Governing law state: prefilled as Oregon.
- Support email: prefilled as devinllewis+tallymetrics@pm.me, the district quote contact. Confirm before it becomes the published support, refund and privacy address.
- Effective date: left blank in each document, to be set to the launch day.
- Settled prices and trial (confirmed 2026-12-23, already carried in the Terms, Refund, licensing doc and plans data): Solo $24 per month or $219 per year, District $199 per teacher per year, and a 60-day free trial with no card, then read-only. The 30-day grace period after a paid license expires and the 30-day yearly refund window are separate numbers and do not change with the trial. Solo checkout stays paused pending legal review and both buy links stay null until it reopens.
- District refund fallback (where a quote or invoice is silent) and the DPA wording are open decisions; the drafts use the defaults recorded in DECISIONS.md.

## Questions for the lawyer

1. **Employer ownership.** Tallymetrics was built by an education service district employee. Confirm ownership of the app and any conflict-of-interest limits before any of these documents are signed or published, above all for sales to the employer or districts it serves.
2. **Automatic renewal.** Oregon's automatic renewal law (ORS 646A.292–646A.295) and similar laws elsewhere require clear disclosure of renewal terms before purchase, consent, an acknowledgment after purchase, and an easy way to cancel online. Check that the checkout wording, Stripe's receipt and the customer portal meet them.
3. **Liability cap and warranty disclaimer** wording for consumers and for public-agency buyers, who often can't accept some limits.
4. **District orders.** Districts usually send their own terms or a purchase order, and may require their data privacy agreement. Decide which document wins when they conflict.
5. **Sales tax** on software subscriptions in the states you sell to (Stripe Tax can report it).
