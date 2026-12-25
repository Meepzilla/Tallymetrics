import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { APP_NAME } from '@/lib/appConstants';
import { licensingEnabled } from '@/lib/licensing/config';

// The privacy notice: what the app stores, where, who can see it, and how to delete it. Written for staff and for
// district reviewers (FERPA, Oregon's Student Information Protection Act). Keep it in step with what the app does.
// The License section, and the wording about servers, depend on LICENSING_ENABLED (lib/licensing/config.ts): while
// licensing is off the app contacts no server, and the notice says so.

export const metadata = { title: `Privacy Notice | ${APP_NAME}` };

const LAST_UPDATED = 'December 25, 2026';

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

function LicenseSection() {
  return (
    <Section title="Licenses and payments">
      <p>
        To check a license, the app contacts {APP_NAME}&apos;s license server, which runs on Cloudflare at the app&apos;s
        own address. <strong>It never receives student data.</strong> Each license request carries only:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>the license key you entered;</li>
        <li>a random ID the app made for this device (not a hardware or advertising ID);</li>
        <li>the app&apos;s version number;</li>
        <li>just after buying online, Stripe&apos;s reference for that checkout, to fetch your new key.</li>
      </ul>
      <p>
        <strong>Free trials are counted.</strong> When a free trial is running on a device with no license key, the app
        tells the license server the day the trial started, and nothing else: no name, email address, device ID or student
        data. It does this once per device (Safari and the Home Screen app count separately). The server adds one to that day&apos;s total and keeps only the totals, which
        don&apos;t show who started a trial.
      </p>
      <p>
        The license server keeps a record of each license: a fingerprint (hash) of its key rather than the key itself,
        its plan, status and end date, the devices it is active on (their random IDs, the app version, and when each was
        first and last seen), and, for a license bought online, the payment processor&apos;s reference numbers and the
        email address given at checkout, so your key can be delivered and resent. For a license bought online it also
        keeps an encrypted copy of the key, so a lost key can be reissued to the buyer; the copy can only be opened with
        a separate secret held on the license admin service, not on this server. For a license from your district, it
        keeps the email address your district gave for you and the same kind of encrypted copy. For a license we issue to
        you directly, it keeps the email address given for that license and the same kind of encrypted copy. It keeps no
        names or card details. Like
        any website, Cloudflare sees the network (IP) address, the time, and the path requested on each app load,
        license check and trial count in order to answer it; the license server does not record IP addresses.
      </p>
      <p>
        <strong>Payments</strong> are handled by Stripe, which collects your name, email address and card details under{' '}
        <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">its own privacy policy</a>.
        {' '}The app and the license server never see your card number.
      </p>
      <p>
        <strong>On this device</strong> the app also keeps the license key, the signed license it was given, the
        device&apos;s random ID, the day the free trial started and whether that trial has been counted. Removing the license in Settings → License deletes the
        key and the signed license from this device and, when the device is online, frees its place on the license.
      </p>
      <p>
        License records are kept while the license is active and afterwards for as long as tax and accounting rules
        require. To ask what is held about a license, to have the email address on it removed, or to have a
        device&apos;s record removed, contact devinllewis+tallymetrics@pm.me.
        {/* [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me as the published contact] */}
        If we are ever legally compelled to disclose
        license records, we will tell the buyer first unless a court order forbids it. If we ever discover a breach
        affecting license or purchase information, we will tell affected buyers by email within 72 hours of learning
        about it, and say what was affected, when it happened, and what we have done about it. Student data cannot be
        affected by a server breach, because it never reaches a server.
      </p>
    </Section>
  );
}

export default function PrivacyPage() {
  const licensing = licensingEnabled();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h1 className="text-3xl font-bold">Privacy Notice</h1>
              <p className="text-sm text-muted-foreground">Last updated {LAST_UPDATED}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed">
          <p className="mb-3 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
            <strong>DRAFT, not in effect.</strong> This draft was updated on December 22, 2026 from the legal review.
            Nothing in it is final until the decisions flagged in the draft documents are confirmed.
          </p>
          <p>
            <strong>In short:</strong> {APP_NAME} keeps student information only on the device where you enter it.{' '}
            {licensing
              ? 'Student data is never sent to a server, the developer, or anyone else; the only things sent are your license key, to check it, and the day a free trial started, to count trials (see Licenses and payments). There are no accounts, advertising or tracking, and no analytics beyond that count.'
              : 'Nothing is sent to a server, the developer, or anyone else. There are no accounts, analytics, advertising or tracking.'}
          </p>
        </CardContent>
      </Card>

      <Section title="Who this covers">
        <p>
          You, the clinician, are the customer. Your students are not customers and have no account. Their information
          is in the app only because you put it there. The app collects nothing from a student or a family directly.
        </p>
      </Section>

      <Section title="What is stored">
        <p>Only what you type or record in the app:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Student names (a first name or initials is enough).</li>
          <li>IEP details you add: IEP, annual review and re-evaluation dates, and required service minutes.</li>
          <li>Each student&apos;s goals: the goal text, type, session target, target date, baseline, baseline note, mastery criteria, task steps, item lists and, for Goal Attainment Scale goals, the five level descriptions.</li>
          <li>Session data: dates and times, trial and count results, prompt levels, ratings, attainment levels, behavior records (ABC incidents and the times of behaviors), communication functions used, utterance lengths for language samples, words logged for vocabulary goals, item results for item mastery goals, activity descriptions and notes.</li>
          <li>Missed sessions and their reason (for example student absent), used for therapy attendance and service minutes. This is not the school&apos;s daily attendance.</li>
          <li>Goal templates, saved student groups (a name and the students in it), custom ABC lists, your communication functions list, the custom goal types you build (their names, labels and targets), and app settings such as the school or district name for printed reports, school-year dates, theme and display size.</li>
          <li>Unsaved Data Entry work, so it isn&apos;t lost if the app closes.</li>
        </ul>
        <p>
          {/* With licensing on, the license server gets a random ID the app made for the device (see Licenses and
              payments), so say which identifiers aren't collected rather than contradict that section. */}
          The app does not collect student ID numbers, dates of birth, addresses, photos, parent contacts, grades,{' '}
          {licensing ? 'hardware or advertising device identifiers' : 'device identifiers'}, location or usage data. The app sets no
          cookies. Please don&apos;t enter medical diagnoses or other information the goals don&apos;t need.
        </p>
        <p>
          <strong>Importing students</strong> (Settings → Import Students) reads a spreadsheet, an IEP at a Glance PDF or
          a full IEP saved as a PDF (beta) on the device. The file is not uploaded or kept: only the names, IEP dates, service minutes and goals you confirm in
          the review are saved, as if typed in. Other details in the file are ignored.
        </p>
      </Section>

      <Section title="Where it is stored">
        <p>
          In this browser&apos;s storage on this device only (for example, the iPad&apos;s Home Screen app, Safari, or the
          Android app): students, goal templates and sessions in the browser&apos;s database (IndexedDB), and smaller items
          such as settings in its local storage. It isn&apos;t synced to other devices or backed up to the cloud by the app.
          The app asks the browser to keep this storage rather than clear it when the device runs low on space. The app
          works without an internet connection.
        </p>
        <p>
          The app itself (its code, not your data) is downloaded from Cloudflare&apos;s hosting. Like any website,
          Cloudflare sees the network (IP) address, the time, and the path requested on each app load, in order to
          answer it; the license server does not record IP addresses. The browser only allows
          the app&apos;s own scripts to run, and the app has no third-party code. The PDF reader used for importing runs
          inside the app, from the app&apos;s own files.
        </p>
        <p>
          Encryption at rest is opt-in. Student data is encrypted on the device only when Passcode Protection is set
          (see Who can see it). If you skip the passcode, student lists stay unencrypted in the browser&apos;s storage
          on that device.
        </p>
      </Section>

      {licensing && <LicenseSection />}

      <Section title="Who can see it">
        <ul className="list-disc space-y-1 pl-5">
          <li>Anyone who can open the app on this device. The app is single-device and single-user: there are no accounts, and the device lock is the only access control until <strong>Passcode Protection</strong> is set. New installs are asked to set a passcode when the app first opens; with it on, the student data is encrypted (AES-256) and the app locks after a period without use. Goal templates, student groups, custom ABC lists, your communication functions list and your custom goal types are encrypted too, including the built-in goal templates, which share one list with your own templates (the built-in goals themselves are the same on every device and are not private). Turn it on any time in Settings; turning it on encrypts everything already saved, not only new work. When you set a passcode the app shows a recovery key once: keep it somewhere safe, since it is the only way back in if you forget the passcode. After 5 wrong passcodes in a row the lock screen waits a minute before the next try, and longer after more (up to an hour). While Passcode Protection is on, the student and goals you last picked on Reports are remembered only until the app closes, not saved.</li>
          <li>Nobody else. The developer, the hosting company and the district can&apos;t see it unless you share a file.</li>
          <li>Files you create leave the device only where you put them: <strong>backups</strong> (which can be protected with a password) and <strong>CSV exports</strong> (not encrypted; a de-identified option leaves out names, notes and other written text). Store them only in district-approved places.</li>
          <li>An unencrypted (plaintext) backup can be read by anyone who has the file. Before the app creates one, it warns you and asks you to type the word PLAINTEXT to confirm. Choose a password-protected backup unless you have a specific reason not to.</li>
          <li>CSV exports are not encrypted, and the app warns you before export. A de-identified export leaves out names, notes and other written text, and is the safer choice when the file will be shared.</li>
        </ul>
      </Section>

      <Section title="How it is used">
        <p>
          Only to record and report students&apos; progress on their goals. It is never sold, shared, used for advertising,
          used to build profiles, or used to train AI models. This meets the requirements of FERPA and Oregon&apos;s
          Student Information Protection Act (ORS 336.184). The district stays the custodian of its students&apos;
          education records; for any student information a district treats as disclosed to {APP_NAME}, {APP_NAME} acts
          as a school official, uses it only to provide the service, and does not disclose it again. A data privacy
          agreement (DPA) for districts is in preparation and is not yet available to sign. A district can send its
          own DPA for consideration; contact the address in Questions.
          {/* [DECISION 6 - prefilled default, confirm or change: DPA in preparation, will consider a district's own DPA] */}
        </p>
      </Section>

      <Section title="How to delete it">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>One student or session:</strong> delete it on the Students or Sessions page.</li>
          <li><strong>Students who have left:</strong> Settings → Delete Data → End-of-year clean-up.</li>
          <li><strong>Everything on this device:</strong> Settings → Delete Data → Delete All Data. Removing the app from the Home Screen or clearing Safari&apos;s website data also removes it.</li>
        </ul>
        <p>Deleted data can only be recovered from a backup you saved.</p>
      </Section>

      <Section title="If a device is lost">
        <p>
          Follow your district&apos;s procedure for a lost device. With Passcode Protection on, the student data on it
          stays encrypted and can&apos;t be read without the passcode or the recovery key shown when the passcode was set.
        </p>
      </Section>

      <Section title="Changes to this notice">
        <p>
          If a change affects what happens to student or license information, we will note the change at the top of
          this page and, where license holders are affected, email them before the change takes effect.
        </p>
      </Section>

      <Section title="Questions">
        <p>
          Contact devinllewis+tallymetrics@pm.me,
          {/* [DECISION 3 - prefilled, confirm or change: devinllewis+tallymetrics@pm.me as the published contact] */}
          or your district&apos;s technology or data privacy office, or the staff member who provided {APP_NAME}.
          See also <Link href="/help" className="underline hover:text-primary">Help</Link> and{' '}
          <Link href="/settings" className="underline hover:text-primary">Settings</Link>.
        </p>
      </Section>
    </div>
  );
}
