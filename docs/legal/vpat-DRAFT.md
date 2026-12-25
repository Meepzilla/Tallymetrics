# Tallymetrics — Voluntary Product Accessibility Template (VPAT®) 2.5, Section 508 Edition

> **DRAFT — VENDOR SELF-ASSESSMENT, NOT A CERTIFICATION.** Prepared 2026-12-23. This draft has not been reviewed by an independent evaluator, is not certified or approved by any body, and must not be described as final until Devin approves it and the open items at the end are resolved. It carries forward the product's own Accessibility Conformance Report (ACR) for v5.3.1 (2026-12-12, repo `docs/accessibility-conformance-report.md`) and adds the limited checks run on 2026-12-23 listed under Evaluation Methods. **A full re-test of the current version has not been done.** Where a rating rests only on the December 12 ACR, the remark says so.

> Update 2026-12-24 at Devin's direction: settled facts applied and their DECISION flags removed, mirroring the BAA update in PR 385. Vendor is Tallymetrics LLC, sole member Devin Lewis, effective January 1, 2027, IP assigned. Contact is devinllewis+tallymetrics@pm.me (the +git address is the admin and sign-in identity only). Still open: the Chapter 6 answers in 602.4 and 603.3, the version confirmation and full re-test, and every LAWYER REVIEW item.
>
> Update 2026-12-25: 1.3.1 and 1.4.3 changed to Partially Supports, the 1.4.11 discrepancy explained, the Accessibility Statement located, and several remarks corrected, from the code and theme colors of version 6.14.0 and a look at the live marketing site. The ACR was corrected to match the same day. No new scan or re-test was run.
>
VPAT® is a registered trademark of the Information Technology Industry Council (ITI). This document follows the ITI VPAT 2.5 (Section 508 edition) structure: WCAG 2.1 A/AA tables, Revised Section 508 Chapter 3 (Functional Performance Criteria), Chapter 4/5 notes, and Chapter 6 (Support Documentation and Services).

## Product information

| Item | Detail |
| --- | --- |
| Product name | Tallymetrics |
| Product description | Web app (and iPad Home Screen app) for school speech-language pathologists and special education staff to record IEP goal progress-monitoring data during sessions and review it in charts, narratives, and printable progress reports. Staff-only tool. Student data stays on the device. |
| Version evaluated | **Mixed evidence — [OPEN: version confirmation].** Prior full evaluation: v5.3.1 ACR, 2026-12-12. This pass (2026-12-23): local checkout `~/workspace/scratch/tallymetrics-redeploy` reports version **6.4.3** in package.json; the live site at https://tallymetrics.devinllewis-git.workers.dev was fetched but its exact version could not be confirmed from the server-returned HTML (the app renders client-side). The task brief described the checkout as v6.4.2. Which version a district would receive, and whether it matches either build, is unconfirmed. |
| Report date | December 23, 2026 (ratings corrected December 25, 2026) |
| Vendor | Tallymetrics LLC, a single-member Oregon limited liability company, sole member Devin Lewis, effective January 1, 2027, IP assigned to the LLC. The LLC is not filed yet (nothing filed or paid); do not sign against this VPAT until the filing completes. If signed before then, the vendor is Devin Lewis, doing business as Tallymetrics. |
| Contact | devinllewis+tallymetrics@pm.me |
| Product URL | https://app.tallymetrics.app |
| Accessibility statement | The Accessibility Statement, dated December 21, 2026, is on the marketing site (https://tallymetrics.app/#accessibility, footer: Accessibility), not in the app. It aims for WCAG 2.2 AA. It also says color is never the only way information is conveyed in the app, which does not match criterion 1.4.1 below: **correct the statement before publishing this VPAT.** The detailed conformance record in the repo is `docs/accessibility-conformance-report.md` (the ACR summarized here). |

## Applicable standards

- **WCAG 2.1 Level A and AA** — evaluated, tables below.
- **Revised Section 508 Standards (36 CFR Part 1194)** — Chapter 3 and Chapter 6 evaluated as noted; Chapters 4 and 5 addressed briefly. Section 508 incorporates WCAG 2.0 A/AA by reference; this report evaluates the stricter WCAG 2.1 set, and 2.0-only differences are not separately scored. [LAWYER / REVIEW — confirm this framing is acceptable to district reviewers.]
- **EN 301 549** — not separately evaluated. The WCAG 2.1 criteria below are the same criteria EN 301 549 incorporates for web content, but EN 301 549's non-WCAG clauses (for example Chapters 5–13 requirements on ICT beyond web content) were **Not Evaluated**. Do not present this document as an EN 301 549 conformance report.

## Terms

| Term | Meaning (per ITI VPAT 2.5) |
| --- | --- |
| Supports | The functionality of the product has at least one method that meets the criterion without known defects or meets with equivalent facilitation. |
| Partially Supports | Some functionality of the product does not meet the criterion. |
| Does Not Support | The majority of product functionality does not meet the criterion. |
| Not Applicable | The criterion is not relevant to the product. |
| Not Evaluated | The product has not been evaluated against the criterion (used here where the December 12 ACR did not cover an item and this pass did not test it). |

## Evaluation methods used

Checks actually run for this draft, with dates and results. Anything not listed here was not done in this pass.

1. **Prior ACR review (source evidence, 2026-10-31 to 2026-12-12, by the developer).** Repo `docs/accessibility-conformance-report.md`, last updated 2026-12-12 for v5.3.1 when this review was done. Its stated methods: axe-core scans (4.10.x, later 4.14.0; rule tags wcag2a, wcag2aa, wcag21a, wcag21aa) across all pages, dialogs, four color themes, iPad and phone viewports, with violations found and fixed across successive re-tests (last full re-test v4.6.0, 2026-11-30, 68 views; v5.3.x checks were targeted re-checks, not full re-tests); manual keyboard checks (Tab, Shift+Tab, Enter, Space, Escape), visible focus, skip link, headings, reflow at 320 CSS px, text spacing overrides, and text resize. Ratings in the WCAG tables below are the ACR's unless a remark says this pass changed or could not confirm them.
2. **Live-site fetch (2026-12-23, curl).** Fetched `/`, `/privacy/`, `/help/`, `/settings/`, `/accessibility/` from the live URL. All except `/accessibility/` returned HTTP 200; `/accessibility/` returned 404. The server-returned HTML is a client-side app shell: `lang="en"` is present on the `<html>` element, page titles are present ("Tallymetrics - Data Collection for School SLPs"; the privacy page also carries "Privacy Notice | Tallymetrics"), and the shell contains 1 aria-label and 2 aria-live occurrences — but headings, landmarks, labels, and content are rendered by JavaScript after load, so **curl could not verify rendered structure**. No claim below rests on the shell alone.
3. **Unit test run (2026-12-23, local checkout v6.4.3).** Ran the three accessibility test files with Vitest: `accessibility-focus-and-names.test.tsx`, `chart-accessibility.test.tsx`, `chart-data-table.test.tsx` — **3 files, 17 tests, all passed.** These cover dialog focus return on Escape (including dialogs whose first field takes focus, and alert dialogs), accessible names containing visible text (label-in-name), chart accessibility names, and the chart data-table alternative. jsdom tests only; they are not a screen reader or browser test.
4. **Code inspection (2026-12-23, local checkout).** Grep-level inspection of `src/`: roughly 283 `aria-label` occurrences and roughly 120 `role=` attributes across components; Radix UI primitives used for dialogs/menus; `prefers-reduced-motion` is respected in `src/app/globals.css` (media query, ~line 400) and in the confetti hook; a High Contrast theme exists in globals.css (built on the dark theme, with light outlines for low vision). Code inspection shows intent and presence of patterns, not rendered behavior.
5. **Contrast spot calculation (2026-12-23, computed from globals.css tokens, light theme).** WCAG contrast ratios computed from the CSS custom properties: body text on background **10.17:1**; muted text on background **6.87:1**; white text on primary **6.11:1**; destructive-foreground on destructive **6.19:1**; focus ring on background **5.84:1** — all pass AA text / non-text thresholds for those pairs. **Exception:** the `--border` / `--input` token against the page background computes to **1.45:1**. The ACR's earlier figure, "about 3.05:1," is for the Dark theme, which was calculated on 2026-12-25 together with the other themes: see 1.4.11. Token math is not a rendered-pixel measurement.
6. **Rating corrections (2026-12-25, version 6.14.0).** A review of the code (card title markup for 1.3.1, `autocomplete` values for 1.3.5) and contrast calculated from the theme colors in `src/app/globals.css` (1.4.3 badges and interval numbers, 1.4.11 field borders and focus rings, in the five built-in themes). Not a scan or a re-test: nothing was measured in a browser.

**Evaluation environment (this pass):** Linux VM, curl, Vitest/jsdom, manual CSS token computation. No browser rendering, no axe run, and no assistive technology were used in this pass. The December ACR's environment was Chromium (desktop and iPad viewports) driven by Playwright, plus Safari on iPadOS as the stated main-use platform, per the ACR.

## What was NOT tested in this pass

- No screen reader testing (VoiceOver, NVDA, JAWS, TalkBack) — the ACR also states VoiceOver on iPad was not done and recommends a district VoiceOver test before wider rollout.
- No real keyboard walkthrough of the rendered current version (keyboard evidence is the ACR's, to v5.3.1, plus jsdom focus tests).
- No axe-core or other automated scan of the current version (6.4.x).
- No testing on a physical iPad, phone, or district device; pinch zoom on district iPads was already unconfirmed in the ACR.
- No authenticated / licensed flows, no data-entry flows with real or test student data in a browser, no Android app testing.
- No evaluation of changes shipped between v5.3.1 (2026-12-12) and the current build, other than the unit tests and code patterns above. Newer features (for example the licensing screens and any 6.x changes) have no accessibility evaluation on record.

---

## Table 1: WCAG 2.1 Level A

| Criterion | Conformance | Remarks and explanations |
| --- | --- | --- |
| 1.1.1 Non-text Content | Supports | Per ACR (v5.3.1): icon buttons, progress bars, and form controls have text names; decorative icons are hidden; every Reports chart has a descriptive name and a "Show data as table" toggle that swaps the chart for a table of the same figures (fixed in 5.15.0 per ACR notes — version numbering in the ACR's remediation table postdates the ACR's own evaluated version; [OPEN: confirm the chart table toggle is in the current build]). Chart data-table unit tests passed 2026-12-23 (10 tests). Same data also available as text on Sessions, in the narrative, and in CSV export. |
| 1.2.1 Audio-only and Video-only (Prerecorded) | Not Applicable | No audio or video content (ACR). |
| 1.2.2 Captions (Prerecorded) | Not Applicable | No video (ACR). |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | Not Applicable | No video (ACR). |
| 1.3.1 Info and Relationships | Partially Supports | Many card titles, such as those on Settings and Reports and the One Tab at a Time notice, look like headings but are not marked up as headings (code review, 2026-12-25). Per ACR: landmarks (banner, navigation, main), one level-1 heading per page, table markup for data, programmatic form labels, labeled dialogs and regions. Known exception noted in the ACR: when the One Tab at a Time notice (5.1.0) blocks Data Entry in a second tab, the notice replaces page content and the page then has no level-1 heading. Not re-verified on the current build; server HTML is a JS shell (see Evaluation Methods). |
| 1.3.2 Meaningful Sequence | Supports | Per ACR: DOM order matches visual order. Not re-tested this pass. |
| 1.3.3 Sensory Characteristics | Supports | Per ACR: instructions refer to button and field names, not only shape or position. Not re-tested this pass. |
| 1.4.1 Use of Color | Partially Supports | Per ACR: trial results pair color with icons (check, X, A) and prompt levels with text abbreviations; IEP date badges state status in words. Chart series are still distinguished primarily by color with a text legend; the ACR records partial fixes (dashed series with different markers on line charts) and bar series still told apart by color and legend text. Rating carried from ACR. |
| 1.4.2 Audio Control | Supports | Per ACR: the only sound is a short (under 3 seconds), optional, user-started interval cue. |
| 2.1.1 Keyboard | Supports | Per ACR, including 2026-12-12 checks of newer controls. Chart hover tooltips are mouse-only, with values available as text (see 1.1.1). Not re-tested on the current build in a browser this pass. |
| 2.1.2 No Keyboard Trap | Supports | Per ACR: dialogs and menus close with Escape; since 5.3.1 closing a dialog returns focus to the opener (see 2.4.3). Focus-return unit tests passed 2026-12-23. |
| 2.1.4 Character Key Shortcuts | Supports | Per ACR: Data Entry single-key shortcuts are active only when no text field, dialog, list, or menu has focus, follow the typed letter on non-US layouts (code review only in the ACR, not tested on those layouts), and can be turned off in Settings → Interface. |
| 2.2.1 Timing Adjustable | Supports | Per ACR: the only time limit is the optional passcode auto-lock, settable from 5 to 60 minutes or off with passcode protection; work in progress is kept when it locks. |
| 2.2.2 Pause, Stop, Hide | Supports | Per ACR: no moving content over 5 seconds; a short celebration animation ends by itself; the interval timer is user-started and stoppable. Code inspection 2026-12-23 confirms `prefers-reduced-motion` is respected in globals.css and the confetti hook. |
| 2.3.1 Three Flashes or Below Threshold | Supports | Per ACR: no flashing content. |
| 2.4.1 Bypass Blocks | Supports | Per ACR: a "Skip to main content" link is the first Tab stop; landmarks present. Not verifiable from the server HTML shell this pass (content renders client-side). |
| 2.4.2 Page Titled | Supports | Per ACR: each page has a unique title, for example "Data Entry \| Tallymetrics". This pass confirmed titles in live server HTML for the landing and privacy pages. |
| 2.4.3 Focus Order | Supports | Per ACR as updated for 5.3.1: focus moves in reading order, dialogs keep focus inside while open, and closing a dialog returns focus to the button that opened it — verified in the ACR for the main dialogs; the Restore password, Student Access Lock PIN, and student group name dialogs use the same shared dialog but were not checked in a browser. Focus-return unit tests (5 tests in the focus-and-names file, within the 17 passed) passed 2026-12-23. |
| 2.4.4 Link Purpose (In Context) | Supports | Per ACR: link text names its destination. |
| 2.5.1 Pointer Gestures | Supports | Per ACR: no path-based or multipoint gestures required; sideways-scrolling student cards also have arrow buttons. |
| 2.5.2 Pointer Cancellation | Supports | Per ACR: actions run on click (pointer up). |
| 2.5.3 Label in Name | Supports | Per ACR as updated for 5.3.1: accessible names contain the visible text; axe-core 4.14 found no label-content-name-mismatch on the five Reports tabs, Edit Session, or Data Entry on 2026-12-12. Label-in-name unit tests passed 2026-12-23. |
| 2.5.4 Motion Actuation | Not Applicable | No motion-triggered functions (ACR). |
| 3.1.1 Language of Page | Supports | `lang="en"` is set. Confirmed directly in live server HTML on 2026-12-23. |
| 3.2.1 On Focus | Supports | Per ACR: focus never triggers a change of context. |
| 3.2.2 On Input | Supports | Per ACR: changing a setting or selection updates content in place, with no unexpected navigation. |
| 3.3.1 Error Identification | Supports | Per ACR: errors (wrong passcode, mismatched passwords, failed saves) are described in text with `role="alert"` or a toast. |
| 3.3.2 Labels or Instructions | Supports | Per ACR: fields have visible labels; passcode rules are stated. |
| 4.1.1 Parsing | Supports | Per ACR: React-generated markup. This criterion is obsolete and removed in WCAG 2.2; it is retained here because Section 508 references WCAG 2.0, where it applies. |
| 4.1.2 Name, Role, Value | Supports | Per ACR: built on Radix UI components with ARIA roles and states; custom controls have names; automated scans reported no name/role/value violations. Code inspection 2026-12-23 found extensive aria-label and role usage across components. Not re-scanned on the current build. |

## Table 2: WCAG 2.1 Level AA

| Criterion | Conformance | Remarks and explanations |
| --- | --- | --- |
| 1.2.4 Captions (Live) | Not Applicable | No live audio or video (ACR). |
| 1.2.5 Audio Description (Prerecorded) | Not Applicable | No video (ACR). |
| 1.3.4 Orientation | Supports | Per ACR: works in portrait and landscape on iPad and phone. Not re-tested this pass. |
| 1.3.5 Identify Input Purpose | Supports | The Progress Report's "Prepared by" field uses `autocomplete="name"`, and the school or district name in Settings uses `organization`. Passcode fields use `current-password` and `new-password`. Checked in the code on 2026-12-25, not in a browser. |
| 1.4.3 Contrast (Minimum) | Partially Supports | In the current build, some small text is below 4.5:1 (worked out from the theme colors of version 6.14.0 on 25 December 2026): count badges on Goals and Settings and some report badges, 3.49:1 in the Dark theme; the count badge on the selected Settings category, 4.26:1 in Dark and 4.02:1 in Light; and the small numbers on Data Entry's interval buttons, in every built-in theme except High Contrast (as low as 2.50:1 in Dark). Per ACR: automated scans up to v5.3.1 found no contrast failures after fixes (including fixes on 2026-11-16 and 2026-11-30 for calendar day colors and Reports tabs, re-scanned clean). The 2026-12-23 pass corroborated the main light-theme text pairs by token calculation: body text 10.17:1, muted text 6.87:1, white on primary 6.11:1, destructive pair 6.19:1. Apart from the badges and numbers above, the Dark, High Contrast, Pastel, Pink and Custom theme pairs were not recalculated for this draft, and no rendered scan of the current build was run. |
| 1.4.4 Resize Text | Supports | Per ACR: text enlarges to 200% with browser zoom on desktop and pinch zoom on iPad; the Display Size setting changes overall zoom. ACR caveat carried forward: the iPad viewport sets `maximum-scale` to stop Safari's automatic zoom on field focus; iPadOS still allows pinch zoom, but **this has not been confirmed on a district iPad**. |
| 1.4.5 Images of Text | Supports | Per ACR: no images of text. Help screenshots contain text as part of screenshots of the app itself; [OPEN: ACR does not address Help screenshots under this criterion — confirm treatment.] |
| 1.4.10 Reflow | Supports | Per ACR: no horizontal page scrolling at 320 CSS px on the pages tested, most recently Analysis & Reports and the One Tab notice on 2026-12-12. Data Entry's student card row scrolls sideways by design as a two-dimensional layout and has arrow buttons. Not re-tested this pass. |
| 1.4.11 Non-text Contrast | Partially Supports | Field borders, and the track of a switch that is off, are below 3:1 against the page background in the Light (1.45:1), Pastel (1.67:1) and Pink (1.74:1) themes. In Dark they are 3.06:1 on the page background but 2.74:1 on a card. In High Contrast they are 10.54:1. Focus rings are 5.8:1 or more against the page background in every built-in theme. These figures were calculated from the theme colors of version 6.14.0 on 2026-12-25. They explain the earlier discrepancy: the ACR's 3.05:1 was the Dark theme and this draft's 1.45:1 was the Light theme. Partially Supports stands until the border colors are changed. |
| 1.4.12 Text Spacing | Supports | Per ACR: tested with WCAG text-spacing overrides on Data Entry, Settings, Sessions, and Dashboard; cut-off text found in that testing was fixed. Not re-tested this pass. |
| 1.4.13 Content on Hover or Focus | Partially Supports | Per ACR: Radix tooltips and menus can be dismissed with Escape and persist while hovered. Recharts tooltips on Reports charts disappear when the pointer leaves; since 5.12.6 Escape hides them until the pointer moves again, **not yet re-tested with assistive technology**. Tooltips appear on pointer hover only. Rating carried from ACR. |
| 2.4.5 Multiple Ways | Supports | Per ACR: every page is reachable from the menu bar, Dashboard shortcuts, keyboard shortcuts (Alt+1–6), and the student sidebar. |
| 2.4.6 Headings and Labels | Supports | Per ACR: descriptive page headings, section headings, and field labels. Many card titles are not marked up as headings, and the One Tab notice has no level-1 heading: both are scored under 1.3.1. |
| 2.4.7 Focus Visible | Supports | Per ACR: every interactive element shows a visible focus ring. This pass: a focus ring token exists and computes to 5.84:1 against the light background; rendered visibility on the current build was not checked in a browser. |
| 3.1.2 Language of Parts | Supports | Per ACR: all content is in English, so no part has a different language to mark. |
| 3.2.3 Consistent Navigation | Supports | Per ACR: the same menu bar appears on every page, at the top or bottom as set by the user. |
| 3.2.4 Consistent Identification | Supports | Per ACR: icons and labels are used consistently, for example Add Student and Save. |
| 3.3.3 Error Suggestion | Supports | Per ACR: error messages say how to fix the problem, for example "Use at least 6 characters." |
| 3.3.4 Error Prevention (Legal, Financial, Data) | Supports | Per ACR: deleting students, sessions, or all data asks for confirmation, and bulk deletion requires typing DELETE; unsaved Data Entry work is kept as a draft; backups allow recovery. (Purchases are handled by Stripe's checkout, outside the app; this criterion is scored for the in-app data operations.) [REVIEW — confirm Stripe checkout is out of scope for this VPAT or evaluate it separately.] |
| 4.1.3 Status Messages | Supports | Per ACR: toast notifications use a polite live region and are announced without moving focus; the One Tab notice uses `role="status"` with `aria-live="polite"` but **was not checked with a screen reader**. Live server HTML shell contains aria-live regions; rendered behavior not verified this pass. |

## Table 3: Revised Section 508, Chapter 3 — Functional Performance Criteria

The December ACR did not evaluate Chapter 3, and this pass ran no assistive-technology or device testing. Every criterion below is therefore **Not Evaluated**, with the closest available evidence noted. Do not convert these to Supports without the testing named.

| Criterion | Conformance | Remarks |
| --- | --- | --- |
| 302.1 Without Vision | Not Evaluated | No screen reader test has ever been run (ACR recommends a VoiceOver test on iPad before wider rollout). Semantic markup, labels, chart data tables, and live regions exist per the WCAG tables, which is necessary but not sufficient evidence. |
| 302.2 With Limited Vision | Not Evaluated | Supporting features exist: Display Size setting, browser/pinch zoom, five built-in color themes including High Contrast, and a Custom theme. The Pink and Custom themes were added after the scans on record and have not been scanned in a browser; unit tests check only some of their color pairs. Not tested with low-vision users or magnification software. Pinch zoom on district iPads unconfirmed (see 1.4.4). |
| 302.3 Without Perception of Color | Not Evaluated | Partial evidence under WCAG 1.4.1 (Partially Supports): status is not carried by color alone in most places; chart series remain a known weakness. No color-vision simulation check was run this pass. |
| 302.4 Without Hearing | Not Evaluated | The product has essentially no audio content (one optional short interval cue), but no formal evaluation was done. |
| 302.5 With Limited Hearing | Not Evaluated | Same as 302.4. |
| 302.6 Without Speech | Not Evaluated | No voice input is required by any known feature (code/product review), but this was not formally evaluated. |
| 302.7 With Limited Manipulation | Not Evaluated | Keyboard operability evidence exists under WCAG 2.1.1; target sizes were noted in the ACR only for date picker days (44 px, code review). No switch-device or limited-manipulation testing. |
| 302.8 With Limited Reach and Strength | Not Evaluated | No evaluation performed. Product runs on the user's own tablet/desktop. |
| 302.9 With Limited Language, Cognitive, and Learning Abilities | Not Evaluated | Plain-language writing is a product goal and error messages give fix suggestions (3.3.3), but no cognitive accessibility evaluation was performed. |

## Chapter 4 (Hardware) and Chapter 5 (Software) — notes

- **Chapter 4, Hardware:** Not Applicable. Tallymetrics supplies no hardware; it runs on the District's own devices and browsers. (Criteria 402–412 are not scored.)
- **Chapter 5, Software:** Not evaluated as a separate table in this draft. Interoperability with assistive technology (502), accessibility services (503), and authoring-tool criteria (504, the app does not author content for publication) were not separately tested. The WCAG tables above are the operative evaluation for this web app. [REVIEW — a district using the strict ITI 508 template may expect a Chapter 5 table; completing one requires the assistive-technology testing listed in Known Limitations.]

## Table 4: Revised Section 508, Chapter 6 — Support Documentation and Services

| Criterion | Conformance | Remarks |
| --- | --- | --- |
| 602.2 Accessibility and Compatibility Features | Partially Supports | Documentation of accessibility features exists: the repo ACR (`docs/accessibility-conformance-report.md`) describes features and testing in detail, and the marketing site has an Accessibility Statement (https://tallymetrics.app/#accessibility, dated 2026-12-21). However, the ACR lives in the developer repo rather than in user-facing documentation, and the statement is not linked from the app or Help. Until the statement is corrected (see Product Information) and linked from the app or Help, this is Partially Supports. |
| 602.3 Electronic Support Documentation | Not Evaluated | Help and Privacy pages exist in the app, but the accessibility of the support documentation itself (headings, reading order, PDF/print output, including the printable Progress Report) was not separately evaluated in this pass or scored in the ACR. |
| 602.4 Alternate Formats for Non-Electronic Support Documentation | Not Evaluated | No non-electronic support documentation is known to exist, and no alternate-format offer (braille, large print) has been documented. [DECISION — state whether alternate formats are available on request, and through what contact, or record that none are offered.] |
| 603.2 Information on Accessibility and Compatibility Features | Partially Supports | Support is a single contact email (devinllewis+tallymetrics@pm.me); accessibility information is available in the ACR / statement described under 602.2. No dedicated accessibility support channel or published response process exists. |
| 603.3 Accommodation of Communication Needs | Not Evaluated | No documented process exists for support communication accommodations (for example relay services or alternative formats for support). [DECISION — document what a user who cannot use email support should do.] |

## Known limitations and untested areas

1. **Version gap.** All full evaluations predate the current build. The last full axe re-test was v4.6.0 (2026-11-30); v5.3.x checks were targeted. Nothing on record evaluates v6.x, including the licensing screens. Except for the 2026-12-25 corrections to 1.3.1, 1.3.5, 1.4.3 and 1.4.11, every WCAG rating above should be read as "v5.3.1, carried forward, pending re-test."
2. **No screen reader testing, ever, on record.** VoiceOver on iPad is the ACR's own recommended next step before wider district rollout. NVDA/JAWS/TalkBack also untested.
3. **Field borders are below 3:1 in most themes (1.4.11).** Light is 1.45:1, Pastel 1.67:1 and Pink 1.74:1 against the page background, and Dark is 3.06:1 there but 2.74:1 on a card. The ACR's earlier 3.05:1 was the Dark theme only. High Contrast is 10.54:1.
4. **Five criteria are Partially Supports:** 1.3.1 (card titles not marked up as headings), 1.4.1 (chart series by color), 1.4.3 (small badges and numbers), 1.4.11 (field borders) and 1.4.13 (chart tooltips on hover only, Escape behavior not re-tested with assistive technology).
5. **Pinch zoom on district iPads unconfirmed** (1.4.4), per the ACR.
6. **Dialogs not checked in a browser** for focus return: Restore password, Student Access Lock PIN, student group name (ACR). They share the dialog component whose focus return is unit-tested and passing.
7. **Live site could not be structurally verified by fetch** — the app renders client-side; a browser-driven scan (Playwright + axe, as in the ACR method) is the correct re-test and was not run this pass.
8. **The Accessibility Statement is on the marketing site only.** It is not linked from the app or Help, and its sentence about color needs correcting (see Product Information).
9. **Chapter 3, Chapter 5, EN 301 549 non-WCAG clauses, and 602.3 / 602.4 / 603.3** are Not Evaluated, as marked.

## Remediation / next evaluation steps (from the ACR, still open)

- Run a VoiceOver test on iPad, ideally by district accessibility staff, before wider rollout.
- Re-run the ACR's own method (static build, Playwright, axe-core, four themes, iPad and phone viewports) on the current build and update every rating to that version.
- Change the field border color to reach 3:1 in every theme (1.4.11), then confirm it with a rendered measurement.
- Mark up card titles as headings (1.3.1) and raise the contrast of the small badges and interval numbers (1.4.3), then re-test.
- Confirm pinch zoom and Display Size behavior on a district iPad.
- Decide the chart-series fix for 1.4.1 beyond line-chart dash patterns, and re-test chart tooltips for 1.4.13 with assistive technology.

## Legal disclaimer

This document is a **vendor self-assessment draft**. It is not an independent third-party audit, not a certification of conformance with Section 508, WCAG, or EN 301 549, and not legal advice. It describes the product as of the evidence dates stated (principally 2026-12-12 for v5.3.1, with limited spot checks on 2026-12-23 and code and color checks on 2026-12-25) and will change as the app changes. A purchaser's own evaluation, including assistive-technology testing in its environment, is the deciding test for its use. [LAWYER REVIEW — disclaimer wording and any district-required VPAT edition (for example a WCAG-only or INT edition) to be confirmed before this is sent to any district.]
