import React from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { APP_NAME } from '@/lib/appConstants';

// Terms of Service. DRAFT, not in effect: this page carries the fixed draft from docs/legal/terms-of-service.md
// (legal review, December 22, 2026; section 8 expanded December 25, 2026). The [DECISION n] values are prefilled and not yet confirmed, and the DRAFT
// banner stays until they are. Keep this page in step with docs/legal/terms-of-service.md, except the
// business name: this page keeps Devin Lewis, doing business as Tallymetrics, until the LLC is filed and in effect.

export const metadata = { title: `Terms of Service | ${APP_NAME}` };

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

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <FileText className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h1 className="text-3xl font-bold">Terms of Service</h1>
              <p className="text-sm text-muted-foreground">Draft updated December 25, 2026</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed">
          <p className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
            <strong>DRAFT, not in effect.</strong> Nothing on this page is final until the decisions flagged in the
            draft documents are confirmed. Review with a lawyer before publishing.
          </p>
          <p className="mt-3">
            These terms are an agreement between you and Devin Lewis, doing business as {APP_NAME}
            {/* Becomes Tallymetrics LLC, as in docs/legal/terms-of-service.md, once the LLC is filed and in effect. Also in Contact, below. */}
            {' '}(“we”, “us”) for your use of {APP_NAME} (the “App”). By starting a trial, buying a license, or using a
            license key, you agree to them. If you are agreeing for a district or other organization, you confirm you
            are authorized to bind it, and “you” means that organization.
          </p>
        </CardContent>
      </Card>

      <Section title="1. What Tallymetrics is">
        <p>
          {APP_NAME} is an app for recording and reporting progress on IEP goals. It stores student information{' '}
          <strong>only on the device where you enter it</strong>. We never receive, store or have access to student
          data. You are responsible for the data you enter, for keeping the device secure, and for keeping backups.
        </p>
      </Section>

      <Section title="2. Free trial">
        <p>
          Each device gets a 60-day free trial with full features and no payment card. When it ends, the App becomes{' '}
          <strong>read-only</strong> until a license is entered: you can still view, print, export, back up, restore
          and delete your data, but you can’t add or change it. There is no grace period after a free trial.
          Deleting your data doesn’t start a new trial. Restoring a backup continues the trial it came from, so it can shorten or end the trial on that device.
        </p>
      </Section>

      <Section title="3. Licenses and plans">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Solo plans.</strong> A monthly subscription at $24 per month or a yearly subscription at $219 per year, for one clinician, bought online.</li>
          <li><strong>District plans.</strong> A yearly site license at $199 per teacher (clinician) per year, bought by quote and invoice. The order or quote sets the number of clinicians and the term.</li>
          <li><strong>License keys.</strong> A Solo purchase comes with one key, for up to 3 devices belonging to the same clinician. Under a district plan, each clinician in the order gets their own key, for up to 3 devices belonging to that clinician, unless the order states a different number of devices. The district can replace or revoke its clinicians’ keys, up to the number of clinicians in the order.</li>
          <li><strong>Lifetime licenses</strong> are hand-issued only and are not for sale.</li>
          <li>There is no School tier.</li>
          <li><strong>Don’t share keys</strong> outside your license. We may limit or revoke a key that is shared, resold or used beyond its plan.</li>
          <li><strong>What you get.</strong> We grant you a non-exclusive, non-transferable right to use the App during your license term, subject to these terms. We keep all rights in the App itself.</li>
          <li><strong>Your content is yours.</strong> You and your district keep every right in the student information, notes, goal text and reports you enter into the App or produce with it. We claim no right in any of it, and nothing in these terms gives us a license to use it. We never receive it in the first place: it stays on your device (see section 1).</li>
        </ul>
      </Section>

      <Section title="4. Payment and automatic renewal">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Solo subscriptions renew automatically</strong> at the end of each month or year, at the price shown when you bought, until you cancel. We’ll tell you before any price change takes effect, and you can cancel before it applies.</li>
          <li>Payments are handled by Stripe. We never see or store your card number.</li>
          <li>
            <strong>Cancel any time</strong> through the “Manage subscription” link in Settings → License, or by
            writing to devinllewis+tallymetrics@pm.me.
            {/* [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me] */}
            {' '}Cancelling stops the next renewal. The App keeps working until the end of the period you paid for.
          </li>
          <li>District licenses are invoiced and do not renew automatically unless the order says so.</li>
          <li>Prices don’t include taxes, which are added where required.</li>
        </ul>
      </Section>

      <Section title="5. Refunds">
        <p>
          See the <Link href="/refund" className="underline hover:text-primary">Refund and Cancellation Policy</Link>,
          which is part of these terms.
        </p>
      </Section>

      <Section title="6. When a license ends">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Paid licenses only:</strong> when a paid license ends or is cancelled and not renewed, the App keeps working for a 30-day grace period, then becomes read-only (see section 2).</li>
          <li><strong>Free trial:</strong> no grace period. When the 60-day free trial ends, the App becomes read-only straight away.</li>
          <li><strong>Your data is never deleted or locked away by us</strong>: it stays on your device, and viewing, exporting, CSV export, backup, restore and deletion always work, in read-only mode and at every other stage. Exports are never locked.</li>
        </ul>
      </Section>

      <Section title="7. Your data and privacy">
        <p>
          The <Link href="/privacy" className="underline hover:text-primary">Privacy Notice</Link> explains what the
          App stores and what the license server receives. In short: the license server receives only your license
          key, a random device ID, the App version and the kind of device and browser, and, for a license bought online, the email address given at
          checkout so your key can be delivered and resent, and, for 24 hours after buying, the payment provider’s
          checkout ID, which the purchase page sends once to show you your key. During a free trial it receives the
          day the trial started, once per device, and keeps a total for each day; unless you turn it off in Settings →
          License, it also receives and keeps the device’s random ID, that day and the kind of device and browser. The Privacy Notice also covers
          the business records we keep about customers and districts.
        </p>
        <p>
          The license server also keeps an <strong>encrypted, recoverable copy of your license key</strong>, so a lost
          key can be reissued to the buyer. The copy is encrypted and can only be opened with a secret that is kept separately
          from the license database. For a district license, the server keeps the email address the district gave
          for the clinician and the same kind of encrypted copy. For a license we issue to you directly, it keeps the
          email address given for that license and the same kind of encrypted copy. The license server never receives
          student data. Our
          hosting provider, Cloudflare, sees the network (IP) address, time and requested path of each app load,
          license check and free trial message in order to answer it; the license server does not record IP addresses.
        </p>
        <p>
          <strong>Breach notice.</strong> If we ever discover a breach affecting license or purchase information, we
          will tell affected buyers by email within 72 hours of learning about it, and say what was affected, when it
          happened, and what we have done about it. This notice covers license and purchase data only. Student data
          cannot be affected by a server breach, because it never reaches a server.
        </p>
        <p>
          For districts, the App’s handling of student data is described in our data privacy documentation. A data
          privacy agreement (DPA) is in preparation and is not yet available to sign. We will consider a district’s
          own DPA on request.
          {/* [DECISION 6 - prefilled default, confirm or change: DPA in preparation, will consider a district's own DPA] */}
        </p>
      </Section>

      <Section title="8. Ownership and acceptable use">
        <p>
          We own the App, including its code, design, text, artwork and built-in goal bank, or have the right to use them. These terms give you a right to use the App, not ownership of any part of it.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>No copying or reselling.</strong> Don’t copy, modify, translate, republish, sell, rent, sublicense or distribute the App or any part of it, except for the copies your device makes when you install and use it normally.</li>
          <li><strong>No reverse engineering.</strong> Don’t decompile, disassemble or reverse-engineer the App or its license keys, or try to obtain its source code.</li>
          <li><strong>No extracting the goal bank.</strong> Don’t scrape, bulk-export or republish the built-in goal bank, templates or other content, or use them to build another goal bank, dataset or product, or to train AI models.</li>
          <li><strong>No competing products.</strong> Don’t use the App, its content or its design to create, or help someone else create, a product that competes with it.</li>
          <li><strong>No getting around licensing.</strong> Don’t bypass or tamper with licensing, trials or device limits, or overload or interfere with the license server.</li>
          <li><strong>Our notices and name.</strong> Don’t remove copyright or other notices, or use the Tallymetrics name or logo in a way that suggests we made or endorse something we didn’t.</li>
          <li><strong>Follow the law.</strong> Don’t use the App in breach of any law, including student privacy laws. You are responsible for having the right to record the student information you enter.</li>
        </ul>
        <p>
          <strong>Your work stays yours.</strong> Nothing here limits your own data, or your professional use of goals from the goal bank: you can edit them, put them in students’ IEPs, and print, export and share the reports, plans and records you make, during and after your license.
        </p>
        <p>
          These limits apply as far as the law allows. They don’t take away rights the law says can’t be waived, or rights you have under the licenses of open-source components in the App.
        </p>
        <p>
          <strong>Reporting a security problem.</strong> If you believe you have found a security problem in the App
          or the license server, please write to devinllewis+tallymetrics@pm.me before doing anything else with it.
          Good-faith reports are welcome, will be taken seriously, and will not be pursued against the person who
          made them.
        </p>
      </Section>

      <Section title="9. Updates and availability">
        <p>
          We may update the App to fix problems, improve it or keep it secure. The App works offline, but activating
          and renewing a license need an internet connection now and then. We aim to keep the license server available
          but don’t promise it will be uninterrupted.
        </p>
      </Section>

      <Section title="10. Disclaimers">
        <p>
          The App is a record-keeping tool. It does not make clinical or eligibility decisions, and progress reports
          it produces should be reviewed by a qualified professional before use.{' '}
          <strong>Except as required by law, the App is provided “as is”, without warranties of any kind</strong>,
          including fitness for a particular purpose and that it will be error-free. Keep backups: data on a device
          can be lost if the device is lost, reset or its browser storage is cleared.
        </p>
      </Section>

      <Section title="11. Limitation of liability">
        <p>
          To the extent the law allows, we are not liable for indirect, incidental, special or consequential damages,
          or for lost data or profits. Our total liability for any claim is limited to the amount you paid for the App
          in the 12 months before the claim.
        </p>
      </Section>

      <Section title="12. Ending these terms">
        <p>
          You can stop using the App at any time. We may suspend or end a license that breaks these terms, after
          notice where reasonable. Sections 6, 8, 10, 11 and 13 continue after these terms end.
        </p>
      </Section>

      <Section title="13. General">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Governing law:</strong> the laws of the State of Oregon, without regard to its conflict-of-law rules.
            {/* [DECISION 2 - prefilled, confirm or change: Oregon] */}
          </li>
          <li><strong>Changes:</strong> we may update these terms. We’ll post the new version with its effective date and, for material changes, tell subscribers by email at least 30 days ahead. Continuing to use the App after that means you accept them; if you don’t, cancel and ask for a pro-rated refund of any prepaid period.</li>
          <li><strong>Order of precedence:</strong> for district purchases, a signed order or data privacy agreement wins over these terms where they conflict.</li>
          <li>
            <strong>Contact:</strong> Devin Lewis, doing business as {APP_NAME}, devinllewis+tallymetrics@pm.me.
            {/* The name becomes Tallymetrics LLC once it is filed and in effect. [DECISION 3 - prefilled, confirm or change] */}
          </li>
        </ul>
      </Section>
    </div>
  );
}
