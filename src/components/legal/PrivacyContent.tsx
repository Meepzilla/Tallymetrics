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

const LAST_UPDATED = 'December 26, 2026';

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
        <li>the kind of device and browser, such as iPad and Safari, each a word from a short list;</li>
        <li>just after buying online, Stripe&apos;s reference for that checkout, to fetch your new key.</li>
      </ul>
      <p>
        A licensed device checks in when the app opens, when you come back to it, and every few minutes while it is open
        and online. We use the kind of device and browser to support you and decide what to test on. A district can ask us not to keep it for its licenses; the app still sends it, and the server discards it.
      </p>
      <p>
        <strong>Free trials are counted.</strong> When a free trial is running on a device with no license key, the app tells the license server the day the trial started, in a message with nothing else in it: no name, email address, device ID or student data. It does this once per device (Safari and the Home Screen app count separately), and again if the app&apos;s data is deleted and a new trial starts. The server adds one to that day&apos;s total and keeps only the totals, which don&apos;t show who started a trial.
      </p>
      <p>
        <strong>A trial&apos;s device ID.</strong> During a trial that starts in app version 6.11.0 or later, or an earlier trial if you turn this on, the app also sends the license server this device&apos;s random ID, the day the trial started and the kind of device and browser. It contains no name, email address or student data. We use it to see which trials lead to a purchase. If you buy online on the same device, the trial can be matched to your purchase, and so to you.
      </p>
      <p>
        This is on unless you turn it off in Settings → License, which deletes the record. We also delete it when the device gets a district license, when you use Delete All Data while online, and in any case 24 months after the trial started. Turning it off doesn&apos;t affect the trial. Delete All Data starts a new trial, which shares its device ID unless you had turned this off.
      </p>
      <p>
        The license server keeps a record of each license: a fingerprint (hash) of its key rather than the key itself,
        its plan, status and end date, the devices it is active on (their random IDs, the app version, the kind of device and browser, and when each was first and last seen), and, for a license bought online, the payment processor&apos;s reference numbers, the random ID of the device the purchase was made from, the email address given at checkout, so your key can be delivered and resent, and when the key was emailed. For a license bought online it also keeps an encrypted copy of the key and the key&apos;s last 4 characters, so a lost key can be reissued to the buyer; the copy can only be opened with
        a secret that is kept separately from the license database. For a license from your district, it
        keeps the email address your district gave for you and the same kind of encrypted copy. For a license we issue to
        you directly, it keeps the email address given for that license and the same kind of encrypted copy. It may also keep
        a short note we add about the license, such as why it was issued. It keeps no card details, and no buyer or
        clinician names unless we put one in such a note.
      </p>
      <p>
        <strong>Payments</strong> are handled by Stripe, which collects your name, email address and card details, and any billing details it needs to take the payment or work out tax (such as your country and ZIP code), under{' '}
        <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">its own privacy policy</a>.
        {' '}The Buy link also gives Stripe the device&apos;s random ID, which Stripe passes back to the license server, so a
        purchase can be tied to the device that made it. We can see your purchase in our Stripe account: your name, email address, billing details, any phone number you add in Manage subscription, payments and refunds.
        The app and the license server never see your card number.
      </p>
      <p>
        <strong>On this device</strong> the app also keeps the license key, the signed license it was given, the
        device&apos;s random ID, the day the free trial started, whether that trial has been counted and whether it shares its device ID. Removing the license in Settings → License deletes the
        key and the signed license from this device and, when the device is online, frees its place on the license.
      </p>
      <p>
        License records and business information are kept while the license or the district&apos;s order is active, and
        afterwards for as long as tax and accounting rules require. Email is kept for a different time (see Copies of email). To ask what is held about you, to have your email address removed from a license, or to have a device&apos;s record removed, contact devinllewis+tallymetrics@pm.me.
        {' '}The log of changes described under Business information can still hold an email address after it is removed from a license, for as long as we must keep our records. For a clinician whose district key has been revoked, we or the district can also erase the address from the district&apos;s log. If we are ever legally compelled to disclose
        license records, we will tell the buyer first unless a court order forbids it. If we ever discover a breach
        affecting license or purchase information, we will tell affected buyers by email within 72 hours of learning
        about it, and say what was affected, when it happened, and what we have done about it. The app never sends student data to a server, so a breach of the license server cannot affect it. For the email we keep, see Copies of email under Business information.
      </p>
    </Section>
  );
}

// Business records kept outside the app: districts, check-in dates, totals, and what customers tell us. Keep it in step
// with the admin app and district portal (the tallymetrics-admin repo).
function BusinessSection() {
  return (
    <Section title="Business information">
      <p>This is what we keep to sell, support and run {APP_NAME}. None of it is student data, unless someone puts some in a message to us.</p>
      <p>
        <strong>District customers.</strong> For a district or other organization that buys licenses, we keep its name, a
        contact&apos;s name and email address, the number of licenses and the dates they run, billing status, purchase
        order number, and our own notes about the order. For staff who manage its licenses, we keep their email address,
        role and sign-in times. A log records changes to organizations and licenses: what was done, when, and by whom. It covers individual licenses too. It can include the email address on a license, the administrator&apos;s email address and, when a device is removed, its random ID, app version and when it was first and last seen. The district portal, where
        administrators sign in, uses one cookie to keep them signed in. It is needed for sign-in and isn&apos;t used for
        tracking.
      </p>
      <p>
        <strong>When devices last checked in.</strong> We use these dates to see which licenses are in use, to help
        districts with unused licenses and renewals, and to support you. They show that the app was opened on a licensed
        device, not what was done in it. We can see them for each license. A district&apos;s license administrators can see, for each clinician, the email address, the license&apos;s status and dates, the last 4 characters of the key (the whole key is shown once, to the administrator who issues or replaces it), and the devices using it (a shortened device ID, app version and the date first seen). They can also see their district&apos;s other license administrators, and a log of what administrators and we did in the district&apos;s account, with who and when: for example, keys issued, replaced or revoked, a clinician&apos;s email address changed, devices removed, and administrators&apos; sign-ins. They see later check-ins only as counts for groups of licenses, never when a particular clinician last used the app.
      </p>
      <p>
        <strong>Totals.</strong> We count such things as licenses sold, renewed and ended, trials started, and how soon
        new licenses are first used. These are worked out from the records described in this notice. The app sends nothing extra for them. A trial can be matched to a buyer only if it shared its device ID (see Licenses and payments).
      </p>
      <p>
        <strong>What you choose to tell us.</strong> If you write to us, we keep the messages (see Copies of email) and what we did about them.
        We may ask optional questions, such as how you heard about {APP_NAME} or what your role is, or invite you to a
        survey. You can skip them. We publish a testimonial only with your written permission.{' '}
        <strong>Please never include student information in a message, survey or screenshot.</strong>
      </p>
      <p>
        <strong>Email.</strong> We use email addresses to deliver keys and sign-in links, and to write about your license,
        purchase, renewal or support request, or about changes to our terms or this notice. We send marketing or survey
        emails only if you have agreed to them, and you can stop them at any time.
      </p>
      <p>
        <strong>Copies of email.</strong> Email sent to our tallymetrics.app addresses is forwarded to our mailbox. We may also keep a text copy of it, and of the email our services send, in a private database on Cloudflare. Only we can open that database; the license server and the district portal can&apos;t. A copy holds the names and email addresses of the sender and recipients, the reply address, the date, the subject, the text, the name, type and size of any attachments, whether an email we sent was delivered, and whether Cloudflare could confirm that an email to us really came from the address it shows. Attached files, such as PDFs and spreadsheets, are not copied, but the text of another email attached to a message, or of a plain-text file placed inside it, can be. License keys (all but the last 4 characters), sign-in links and sign-in codes are removed before a copy is saved, as far as our software recognizes them. We use the copies to answer you, to support licenses and to check that email arrived.
      </p>
      <p>Each copy is deleted automatically after 365 days. The messages in our mailbox, with any attachments, stay there until we delete them. Email sent straight to devinllewis+tallymetrics@pm.me goes only to the mailbox. You can ask us to delete your messages from both places, and we will, except any we must keep for tax or accounting. If we find student information in a message, we delete the message from both as soon as we no longer need it to help you. After any deletion, Cloudflare&apos;s recovery copies of the database can still hold a copy for up to 30 days, and Resend keeps an email our services sent until 30 days after it was sent.</p>
      <p>If a breach ever affects the email we keep, we will tell the people whose messages were affected by email within 72 hours of learning about it, and say what was affected, when it happened, and what we have done about it. If a message held student information, we will also tell the district, or ask the sender to if we don&apos;t know which district it is.</p>
      <p>
        <strong>Who handles it for us.</strong> Cloudflare hosts the license records, Stripe handles online payments, and
        Resend delivers the emails sent by our license server (your key after you buy online), the district portal and our license admin app. Messages you send us are held by Proton Mail. Cloudflare Email Routing receives messages to our tallymetrics.app addresses and forwards them to that mailbox, and Cloudflare hosts the database of email copies. We
        don&apos;t sell business information, share it for advertising, or use it to build advertising profiles.
      </p>
    </Section>
  );
}

export default function PrivacyContent() {
  const licensing = licensingEnabled();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-10 w-10 shrink-0 text-primary" aria-hidden />
            <div>
              <h1 className="text-3xl font-bold">Privacy Notice</h1>
              <p className="text-sm text-muted-foreground">In effect and last updated {LAST_UPDATED}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed">
          <p>
            <strong>In short:</strong> {APP_NAME} keeps student information only on the device where you enter it.{' '}
            {licensing
              ? "The app never sends student data to a server, the developer, or anyone else. It sends only license checks (your license key, a random device ID, the app version and the kind of device and browser) and, for a free trial, the day it started and, unless you turn it off, the device's random ID and kind. If you buy online, it also gives Stripe the device ID and uses Stripe's checkout reference to fetch your key (see Licenses and payments). It has no accounts or advertising, and doesn't track what you do in it. We keep the business records needed to sell and support licenses, and use totals from them to run the business. We may also keep copies of email sent to us and by us, so please leave student information out of messages (see Business information)."
              : 'Nothing is sent to a server, the developer, or anyone else. There are no accounts, analytics, advertising or tracking.'}
          </p>
          {licensing && (
            <p className="mt-3">
              <strong>Changed December 26, 2026 (app version 6.14.4):</strong> we may now keep a text copy of email sent to our tallymetrics.app addresses, and of the email our services send, for up to 365 days in a private database on Cloudflare. Before this, we kept no copy there: email sent to us was only forwarded to our mailbox. When we start, the copies can include email our services sent in the 30 days before. See Copies of email, under Business information. What the app does, and what it sends, did not change.
            </p>
          )}
          {licensing && (
            <p className="mt-3">
              <strong>Changed December 25, 2026 (app version 6.14.0):</strong> when you buy online, the license server now sends your license key to the email address you gave at checkout, through Resend, which delivers our email. Version 6.14.1, the same day, corrects and completes the wording of this notice; what happens to your information did not change.
            </p>
          )}
          <p className="mt-3">
            Published by {APP_NAME} LLC (“we”, “us”), a single-member Oregon limited liability company, sole member Devin Lewis, effective January 1, 2027.
          </p>
        </CardContent>
      </Card>

      <Section title="Who this covers">
        <p>
          {licensing
            ? 'You, the clinician, or your district is the customer. This notice also covers the district staff who buy or manage licenses (see Business information).'
            : 'You, the clinician, are the customer.'}{' '}Your students are not customers and have no account. Their information
          is in the app only because you put it there. The app collects nothing from a student or a family directly.
        </p>
      </Section>

      <Section title="What is stored">
        <p>Only what you type or record in the app:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Student names (a first name or initials is enough).</li>
          <li>Each student&apos;s communication modes, if you set them up, and your labels for them.</li>
          <li>IEP details you add: IEP, annual review and re-evaluation dates, and required service minutes.</li>
          <li>Each student&apos;s goals: the goal text, type, session target, target date, baseline, baseline note, mastery criteria, task steps, item lists, for Goal Attainment Scale goals the five level descriptions, and the goal plan if you fill it in (such as routine, partner, support given, who collects data and review date).</li>
          <li>Session data: dates and times, trial and count results, prompt levels, ratings, attainment levels, behavior records (ABC incidents and the times of behaviors), communication functions used, utterance lengths for language samples, words logged for vocabulary goals, item results for item mastery goals, access barriers noted in a session (such as fatigue or sensory load), activity descriptions and notes.</li>
          <li>Missed sessions and their reason (for example student absent), used for therapy attendance and service minutes. This is not the school&apos;s daily attendance.</li>
          <li>Goal templates, saved student groups (a name and the students in it), custom ABC lists, your communication functions list, the custom goal types you build (their names, labels and targets), and app settings such as the school or district name and your own name and title (Prepared by) for printed reports, school-year dates, theme and display size.</li>
          <li>Unsaved Data Entry work, so it isn&apos;t lost if the app closes.</li>
        </ul>
        <p>
          {/* With licensing on, the license server gets a random ID the app made for the device (see Licenses and
              payments), so say which identifiers aren't collected rather than contradict that section. */}
          The app does not collect student ID numbers, dates of birth, addresses, photos, parent contacts, grades,{' '}
          {licensing ? 'hardware or advertising device identifiers' : 'device identifiers'}, location, or a record of what you do
          in the app, such as the pages or features you use.{' '}
          {licensing && 'The license server does see when a licensed device checks in (see Licenses and payments). '}The app sets no cookies. Please don&apos;t enter medical diagnoses or other information the goals don&apos;t need.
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
          Cloudflare sees the network (IP) address, the time, and the path requested on each app load{licensing && ', license check, free trial message and district portal visit'}, in order to answer it.{' '}
          {licensing && 'For license checks, free trial messages and portal sign-in, the address is also used to limit how many requests can come from it in a minute. The license server and the portal do not record IP addresses.'} The browser only allows
          the app&apos;s own scripts to run, and the app loads nothing from other companies&apos; servers. It includes open-source components, such as the PDF reader used for importing, which run inside the app from its own files.
        </p>
        <p>
          Encryption at rest is opt-in. Student data is encrypted on the device only when Passcode Protection is set
          (see Who can see it). If you skip the passcode, student lists stay unencrypted in the browser&apos;s storage
          on that device.
        </p>
      </Section>

      {licensing && <LicenseSection />}
      {licensing && <BusinessSection />}

      <Section title="Who can see it">
        <p>This section is about the student information on your device.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Anyone who can open the app on this device. The app is single-device and single-user: there are no accounts, and the device lock is the only access control until <strong>Passcode Protection</strong> is set. New installs are asked to set a passcode when the app first opens; with it on, the student data is encrypted (AES-256) and the app locks after a period without use. Goal templates, student groups, custom ABC lists, your communication functions list and your custom goal types are encrypted too, including the built-in goal templates, which share one list with your own templates (the built-in goals themselves are the same on every device and are not private). Turn it on any time in Settings; turning it on encrypts everything already saved, not only new work. When you set a passcode the app shows a recovery key once: keep it somewhere safe, since it is the only way back in if you forget the passcode. After 5 wrong passcodes in a row the lock screen waits a minute before the next try, and longer after more (up to an hour). While Passcode Protection is on, the student and goals you last picked on Reports are remembered only until the app closes, not saved.</li>
          <li>Nobody else. The developer, the hosting company and the district can&apos;t see it unless you share it, such as in a file or a message.</li>
          <li>Files you create leave the device only where you put them: <strong>backups</strong> (which can be protected with a password) and <strong>CSV exports</strong> (not encrypted; a de-identified option leaves out names, notes and other written text), and <strong>progress reports, narratives and session notes</strong> you print, save or copy (not encrypted; they can name the student). Store them only in district-approved places.</li>
          <li>An unencrypted (plaintext) backup can be read by anyone who has the file. Before the app creates one, it warns you and asks you to type the word PLAINTEXT to confirm. Choose a password-protected backup unless you have a specific reason not to.</li>
          <li>CSV exports are not encrypted, and the app warns you before export. A de-identified export leaves out names, notes and other written text, and is the safer choice when the file will be shared.</li>
        </ul>
      </Section>

      <Section title="How it is used">
        <p>
          Student information is used only to record and report students&apos; progress on their goals. It is never sold, shared, used for advertising,
          used to build profiles, or used to train AI models. {APP_NAME} is designed to help districts meet their own duties under FERPA and Oregon&apos;s Student Information Protection Act (ORS 336.184); each district decides how the app fits its obligations. The district stays the custodian of its students&apos; education records. For any student information that does reach {APP_NAME}, such as in an email or a file sent for support, {APP_NAME} uses it only to provide the service and does not disclose it to anyone beyond the companies that carry and store our email, unless the law requires it, and it acts as a school official where a district designates it as one. A data privacy
          agreement (DPA) is available for district purchases. A district can send its
          own DPA for consideration; contact the address in Questions.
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
          {licensing
            ? 'If a change affects what happens to student, license or business information, we will note the change at the top of this page and, where license holders or district contacts are affected, email them before the change takes effect.'
            : 'If a change affects what happens to student information, we will note the change at the top of this page.'}
        </p>
      </Section>

      <Section title="Questions">
        <p>
          Contact devinllewis+tallymetrics@pm.me,{' '}
          or your district&apos;s technology or data privacy office, or the staff member who provided {APP_NAME}.
          See also <Link href="/help" className="underline hover:text-primary">Help</Link> and{' '}
          <Link href="/settings" className="underline hover:text-primary">Settings</Link>.
        </p>
      </Section>
    </div>
  );
}
