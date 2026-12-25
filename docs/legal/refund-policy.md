# Tallymetrics Refund and Cancellation Policy

> **DRAFT, not in effect.** Nothing in this document is final until Devin approves the decisions in the legal review's DECISIONS.md (not in this repository). Part of the Terms of Service.
>
> Fixed draft prepared 2026-12-22 from repo master `docs/legal/refund-policy.md`. The settled refund policy is unchanged. Changes from the source draft: placeholders prefilled from DECISIONS.md and flagged inline, the internal processing note kept and clearly marked internal, and the district silent-quote fallback left out on purpose (see Decision 5).

Effective [DECISION 4 - prefilled, confirm or change: effective date left blank, to be set to the launch day]

Every device gets a **60-day free trial with no card**, so you can try Tallymetrics fully before paying. Because of that, refunds are limited to the cases below.

## Cancelling

- Cancel any time in Settings → License → **Manage subscription**, or by writing to [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me].
- Cancelling stops the next renewal. You keep full access until the end of the period you already paid for, then a 30-day grace period, then the app is read-only. The grace period applies to paid licenses only: a free trial goes straight to read-only when it ends, with no grace period.
- Your data is never deleted: viewing, exporting, CSV export, backups, restore and deletion keep working at every stage. Exports are never locked.

## Refunds

| Plan | Refund |
|---|---|
| **Monthly** ($24) | No partial-month refunds: no refund for a month already started. Cancel before the next renewal to avoid the next charge. |
| **Yearly** ($219) | A full refund if you ask within **30 days** of the first purchase or of a yearly renewal. After 30 days, no refund; the license runs to the end of the year. |
| **District** ($199 per teacher per year) | As set out in the quote or invoice. |

We'll also refund, whatever the plan:
- a charge made in error (for example a duplicate charge, or a renewal after you cancelled);
- a renewal at a new price we didn't tell you about in advance;
- where the law requires it.

To ask for a refund, write to [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me] from the email on the receipt, or include the receipt number. Refunds go back to the original payment method through Stripe, usually within 5–10 business days. A refunded license is cancelled when the refund is made.

> **District silent-quote fallback: intentionally not included in this draft.** The landing page currently adds a sentence the repo draft does not have: where a quote or invoice is silent, the Solo annual terms apply to that order. Both variants are written out as Decision 5 in DECISIONS.md. Add the sentence here only if Devin picks that variant.

## For us: how to process a refund

*(Internal note; remove before publishing. Carried over from the source draft unchanged.)*
1. In Stripe, refund the payment.
2. **Cancel the subscription immediately** (not at period end), so it isn't charged again.
3. **Revoke the license** with `admin/revoke` and `{"subscriptionId":"sub_…"}` (see docs/licensing.md → Refunds). Devices drop it at their next online check (within minutes if the app is open). Without this step a cancelled license still gets its 30-day grace period.
4. For a district, close the organization in the admin app, which revokes all its keys.
