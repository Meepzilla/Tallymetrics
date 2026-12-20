# Legal drafts

Drafts of the documents Tallymetrics needs before it takes payment. **None is in effect, and none is shown in the app.** They are written to match what the code does, but they are not legal advice: have a lawyer review them before launch, especially the parts flagged in each file.

| Document | File | Where it goes at launch |
|---|---|---|
| Terms of Service | [terms-of-service.md](terms-of-service.md) | A Terms page in the app, linked from Settings → License and the checkout |
| Refund and cancellation policy | [refund-policy.md](refund-policy.md) | Part of the Terms, also linked on its own from Settings → License |
| Privacy Notice | `src/app/(app)/privacy/page.tsx` | Already in the app. Its licensing section appears only while `LICENSING_ENABLED` is on |

## Fill in before launch

Every `[BRACKETED]` value is a placeholder:
- `[BUSINESS NAME]`: the legal name that sells Tallymetrics (an LLC, or your name if you trade as a sole proprietor).
- `[STATE]`: where the business is registered, and whose law governs the Terms (Oregon is assumed below).
- `[SUPPORT EMAIL]`: the address customers write to for help, refunds and privacy requests.
- `[EFFECTIVE DATE]`: the day the Terms are published.

## Questions for the lawyer

1. **Employer ownership.** Tallymetrics was built by an education service district employee. Confirm ownership of the app and any conflict-of-interest limits before any of these documents are signed or published, above all for sales to the employer or districts it serves.
2. **Automatic renewal.** Oregon's automatic renewal law (ORS 646A.292–646A.295) and similar laws elsewhere require clear disclosure of renewal terms before purchase, consent, an acknowledgment after purchase, and an easy way to cancel online. Check that the checkout wording, Stripe's receipt and the customer portal meet them.
3. **Liability cap and warranty disclaimer** wording for consumers and for public-agency buyers, who often can't accept some limits.
4. **District orders.** Districts usually send their own terms or a purchase order, and may require their data privacy agreement. Decide which document wins when they conflict.
5. **Sales tax** on software subscriptions in the states you sell to (Stripe Tax can report it).
