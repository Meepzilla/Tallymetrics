# Tallymetrics Refund and Cancellation Policy

> **DRAFT, not in effect.** Placeholders are in `[BRACKETS]`. Part of the [Terms of Service](terms-of-service.md).

Effective [EFFECTIVE DATE]

Every device gets a **30-day free trial with no card**, so you can try Tallymetrics fully before paying. Because of that, refunds are limited to the cases below.

## Cancelling

- Cancel any time in Settings → License → **Manage subscription**, or by writing to [SUPPORT EMAIL].
- Cancelling stops the next renewal. You keep full access until the end of the period you already paid for, then a 30-day grace period, then the app is read-only.
- Your data is never deleted: viewing, exporting, backups, restore and deletion keep working.

## Refunds

| Plan | Refund |
|---|---|
| **Monthly** ($29) | No refunds for a month already started. Cancel before the next renewal to avoid the next charge. |
| **Yearly** ($249) | A full refund if you ask within **14 days** of the first purchase or of a yearly renewal. After 14 days, no refund; the license runs to the end of the year. |
| **District** | As set out in the quote or order. Unless the order says otherwise, a full refund within 30 days of the invoice date if none of its license keys has been activated. |

We'll also refund, whatever the plan:
- a charge made in error (for example a duplicate charge, or a renewal after you cancelled);
- a renewal at a new price we didn't tell you about in advance;
- where the law requires it.

To ask for a refund, write to [SUPPORT EMAIL] from the email on the receipt, or include the receipt number. Refunds go back to the original payment method through Stripe, usually within 5–10 business days. A refunded license is cancelled when the refund is made.

## For us: how to process a refund

*(Internal note; remove before publishing.)*
1. In Stripe, refund the payment.
2. **Cancel the subscription immediately** (not at period end), so it isn't charged again.
3. **Revoke the license** with `admin/revoke` and `{"subscriptionId":"sub_…"}` (see docs/licensing.md → Refunds). Devices drop it at their next online check (within minutes if the app is open). Without this step a cancelled license still gets its 30-day grace period.
4. For a district, close the organization in the admin app, which revokes all its keys.
