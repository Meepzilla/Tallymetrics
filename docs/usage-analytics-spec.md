# Optional Usage Analytics: Feature Spec

Status: **proposed, not built.** Written December 25, 2026. The app sends no usage analytics today, and no notice or agreement should say it does until this ships.

## Goal

Learn which parts of the app get used, so work goes to the right places, without being able to tell who used them. A clinician can say no, and a district can say no for all its clinicians.

Out of scope: following one person over time, funnels, why a customer left, and crash reports. Conversion and retention are already on the admin app's Conversion and retention page, from license records.

## Who is asked

| License on the device | Asked? |
| --- | --- |
| Monthly or yearly | Yes, once |
| District, setting off (the default) | Never asked, nothing sent |
| District, setting on | Yes, once. Each clinician still chooses |
| Free trial, no license | Never. The app can't tell whether a trial device belongs to a district. (The trial's own record, which has a device ID, is separate and holds no usage: see `docs/licensing.md`) |
| Older shared district key (`site`), `lifetime`, `developer` | Never |

Leaving out trials costs useful data about new users. It is what makes the promise to districts true, so it should stay.

## The question

Shown once on the Dashboard after a week with the license, never over a session or an open dialog. Two buttons of equal weight. Closing it counts as no.

> **Help improve Tallymetrics?**
> Once a week, this device can send which features were used, such as Reports or Backup. It never sends student information, what you type, your name, your license or a device ID. You can change this in Settings.
> **Share** / **Don't share**

Settings → Interface gets a "Share which features are used" switch, off until someone chooses Share, with a "See what is sent" link showing the exact message. When a district has it off, the switch is replaced by "Your district has turned this off." If the browser sends Global Privacy Control, the app doesn't ask; the switch in Settings still works.

## What is sent

At most one message a week per device:

```json
POST /api/license/feature-week
{ "week": "2027-W10", "features": ["reports", "backup"] }
```

`week` is the last full week. `features` lists what was used at least once, as yes or no, not how often. An empty list is sent too, so shares can be worked out.

First list:

| ID | Counted when |
| --- | --- |
| `data-entry` | A session is saved |
| `groups` | A saved group is loaded |
| `reports` | Reports is opened |
| `progress-report` | A progress report is printed |
| `import-students` | Import Students is completed |
| `goal-library` | The goal library is opened |
| `custom-goal-types` | The custom goal type builder is opened |
| `csv-export` | A CSV is exported |
| `backup` | A backup is saved |
| `passcode` | Passcode Protection is on |

**Never sent, even after a yes:** student data or anything typed; numbers of students, goals or sessions; goal types, capture methods, behavior or feeding features, or anything else that hints at a student's needs; days or times of use; license key, device ID, email, district or plan; app version, browser or screen size.

A new ID needs a changelog entry, a Privacy Notice update, and the notice to districts that the DPA requires.

## What is kept

One new table. The server adds one to each total and discards the message, so it doesn't keep which features came together.

```sql
CREATE TABLE IF NOT EXISTS feature_weeks (
  week TEXT NOT NULL,      -- ISO week, 2027-W10
  feature TEXT NOT NULL,   -- an ID from the list, or '_reports' for the number of messages
  devices INTEGER NOT NULL,
  PRIMARY KEY (week, feature)
);
```

Totals are deleted after 24 months. The message body is never logged. Cloudflare still sees the IP address, time and path in order to answer, as it does for license checks. It carries the message for us, so "we can't tell who sent it" depends on not logging it.

## How the district switch works

1. **Database** (`tallymetrics-admin` migration): `organizations.usage_analytics INTEGER NOT NULL DEFAULT 0`.
2. **Admin app:** the organization page turns it on only with a confirmation and the date of the district's written approval, and turns it off with one click. Both are audited.
3. **District portal:** shows the setting. A district admin can turn it off at any time, but not on.
4. **License server:** adds `ua: 1` to the signed license token when the plan is monthly or yearly, or the organization's setting is on. Otherwise the claim is left out.
5. **App:** no claim means no. App versions that don't know the claim ignore it (`parsePayload` keeps only the fields it knows), so they aren't affected.

A token can last 180 days offline, so a stored one could be out of date. The app therefore sends only straight after a license check that has just returned a fresh token with `ua: 1`. Turning the setting off takes effect at each device's next check, before anything more can be sent.

## On the device

- The week's feature IDs are kept in local storage, only while sharing is on and the license allows it. Turning either off deletes them.
- They are left out of backups, and Delete All Data removes them and the choice.
- The choice is per device. Safari and the Home Screen app are separate. A different license key on the device resets it to not asked.
- One tab sends at a time, using the same lock as the trial count. The week is marked as sent before sending, so a lost reply undercounts instead of counting twice.
- A failed send never shows an error or holds up the app.

## On the server

- Accept only the last full week, by the device's calendar, and only listed IDs, each once. Refuse anything else, including extra fields.
- The existing license rate limit applies. Anyone can still send a made-up message, so the numbers are estimates.

## Admin page

"Feature use" in the admin app: for each feature, the share of reporting devices that used it, by month. A month needs at least 20 messages to show, so one small district can't be read from the totals. The page says that the numbers come only from people who chose to share.

## Tests that must exist

- Nothing is stored or sent before a choice, after a no, in a trial, or with a token without `ua`.
- Turning a district off stops a device that was sharing at its next check, and deletes its unsent week.
- The request body has exactly `week` and `features`, and every ID is on the list.
- The database holds only week, feature and count.
- Backups don't contain the choice or the week's features.
- The feature list in the app, the server and the Privacy Notice is the same.

## Order of work

1. Settle the DPA clause (Section 3.7 of the draft) with the lawyer, before a district signs.
2. Admin migration, organization setting and portal display. Nothing is sent yet.
3. `feature_weeks` table, token claim and endpoint.
4. App question, Settings switch and sending, with the Privacy Notice, Terms, Help, README, SECURITY.md, IT overview, DPA prep page, BAA and compliance documents changed in the same release. License holders and district contacts are emailed before it takes effect, as the notice promises.
5. Admin Feature use page.

Existing districts stay off. Nobody is switched on by an update.

## Decisions for Devin

- **Leave out trials?** Recommended: yes.
- **Ask each clinician even when their district says yes?** Recommended: yes.
- **Is it worth building yet?** With few customers the page would mostly say "too few". Settle the contract wording now and build it once around 50 devices could be asked. Until then, a short survey will tell you more.
