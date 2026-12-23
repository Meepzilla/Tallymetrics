import React from 'react';
import { ReceiptText } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { APP_NAME } from '@/lib/appConstants';

// Refund and Cancellation Policy, part of the Terms of Service. DRAFT, not in effect: this page carries the
// fixed draft from docs/legal/refund-policy.md (legal review, December 22, 2026). The [DECISION n] values are
// prefilled and not yet confirmed, and the DRAFT banner stays until they are. The internal processing note in
// the source draft is deliberately not carried onto this page. Keep this page in step with
// docs/legal/refund-policy.md.

export const metadata = { title: `Refund and Cancellation Policy | ${APP_NAME}` };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <h2 className="text-xl font-semibold">{title}</h2>
      </CardHeader>
      <CardContent className="space-y-3 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  );
}

export default function RefundPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <ReceiptText className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h1 className="text-3xl font-bold">Refund and Cancellation Policy</h1>
              <p className="text-sm text-muted-foreground">Part of the Terms of Service. Draft prepared December 22, 2026</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed">
          <p className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
            <strong>DRAFT, not in effect.</strong> Nothing on this page is final until the decisions flagged in the
            draft documents are confirmed.
          </p>
          <p className="mt-3">
            Every device gets a <strong>60-day free trial with no card</strong>, so you can try {APP_NAME} fully
            before paying. Because of that, refunds are limited to the cases below.
          </p>
        </CardContent>
      </Card>

      <Section title="Cancelling">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Cancel any time in Settings → License → <strong>Manage subscription</strong>, or by writing to
            devinllewis+tallymetrics@pm.me.
            {/* [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me] */}
          </li>
          <li>Cancelling stops the next renewal. You keep full access until the end of the period you already paid for, then a 30-day grace period, then the app is read-only. The grace period applies to paid licenses only: a free trial goes straight to read-only when it ends, with no grace period.</li>
          <li>Your data is never deleted: viewing, exporting, CSV export, backups, restore and deletion keep working at every stage. Exports are never locked.</li>
        </ul>
      </Section>

      <Section title="Refunds">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Monthly ($24).</strong> No partial-month refunds: no refund for a month already started. Cancel before the next renewal to avoid the next charge.</li>
          <li><strong>Yearly ($219).</strong> A full refund if you ask within <strong>30 days</strong> of the first purchase or of a yearly renewal. After 30 days, no refund; the license runs to the end of the year.</li>
          <li><strong>District ($199 per teacher per year).</strong> As set out in the quote or invoice.</li>
        </ul>
        <p>We’ll also refund, whatever the plan:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>a charge made in error (for example a duplicate charge, or a renewal after you cancelled);</li>
          <li>a renewal at a new price we didn’t tell you about in advance;</li>
          <li>where the law requires it.</li>
        </ul>
        <p>
          To ask for a refund, write to devinllewis+tallymetrics@pm.me from the email on the receipt, or include the receipt
          number. Refunds go back to the original payment method through Stripe, usually within 5–10 business days.
          A refunded license is cancelled when the refund is made.
        </p>
      </Section>
    </div>
  );
}
