import React from 'react';
import { ReceiptText } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { APP_NAME } from '@/lib/appConstants';
import { CUSTOMER_PORTAL_URL, isStripeLink } from '@/lib/licensing/plans';

// Refund and Cancellation Policy, part of the Terms of Service and in effect since December 25, 2026. Keep this page in step
// with docs/legal/refund-policy.md.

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

export default function RefundContent() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <ReceiptText className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h1 className="text-3xl font-bold">Refund and Cancellation Policy</h1>
              <p className="text-sm text-muted-foreground">Part of the Terms of Service. Effective December 25, 2026</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed">
          <p>
            {APP_NAME} has a <strong>60-day free trial with no card</strong>, so you can try it fully before paying. Because of that, refunds are limited to the cases below.
          </p>
        </CardContent>
      </Card>

      <Section title="Cancelling">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Cancel any time in Settings → License →{' '}
            {isStripeLink(CUSTOMER_PORTAL_URL)
              ? <a href={CUSTOMER_PORTAL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline hover:text-primary">Manage subscription</a>
              : <strong>Manage subscription</strong>}, or by writing to
            devinllewis+tallymetrics@pm.me.
          </li>
          <li>Cancelling stops the next renewal. You keep full access until the end of the period you already paid for, then a 30-day grace period, then the app is read-only. The grace period applies to paid licenses only: a free trial goes straight to read-only when it ends, with no grace period.</li>
          <li>Your data is never deleted: viewing, exporting, CSV export, backups, restore and deletion keep working at every stage. Exports are never locked.</li>
        </ul>
      </Section>

      <Section title="Refunds">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Monthly ($24).</strong> No partial-month refunds: no refund for a month already started. Cancel before the next renewal to avoid the next charge.</li>
          <li><strong>Yearly ($219).</strong> A full refund if you ask within <strong>30 days</strong> of the first purchase or of a yearly renewal. After 30 days, no refund; the license runs to the end of the year.</li>
          <li><strong>District ($199 per teacher per year).</strong> As set out in the quote or invoice. Where a quote or invoice is silent, the Solo annual terms apply to that order: a full refund if asked within 30 days of the first purchase or of a yearly renewal.</li>
        </ul>
        <p>We’ll also refund, whatever the plan:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>a charge made in error (for example a duplicate charge, or a renewal after you cancelled);</li>
          <li>a renewal at a new price we didn’t tell you about in advance;</li>
          <li>the unused part of a prepaid period, if you cancel because you don’t accept a material change to the Terms (Terms, section 13);</li>
          <li>where the law requires it.</li>
        </ul>
        <p>
          To ask for a refund, write to devinllewis+tallymetrics@pm.me from the email on the receipt, or include the receipt
          number. Refunds go back to the original payment method through Stripe, usually within 5–10 business days.
          A refunded license ends when the refund is made, with no grace period.
        </p>
      </Section>
    </div>
  );
}
