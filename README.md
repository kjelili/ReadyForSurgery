# ReadyForMySurgery

A "waiting well" companion for people on UK planned surgery waiting lists. It covers general preparation advice, advice for specific operations, a personal checklist, questions for the surgeon, calendar reminders and a downloadable PDF plan.

**Live at [readyformysurgery.org](https://readyformysurgery.org/).** Source: [github.com/kjelili/ReadyForSurgery](https://github.com/kjelili/ReadyForSurgery).

## Safety scope
- **General information only.** There is no symptom tracking, no scoring, no personalised advice and no deterioration alerts, which keeps the product outside UK medical device regulation. Don't add those features without a DCB0129 clinical safety case and an MHRA classification review.
- Every screen and the PDF carry safety-netting: follow your hospital's instructions, don't change medicines, NHS 111 and 999.
- All content lives in `src/data/content.ts`, with a version, a review date, a next review date, a field for the named clinical reviewer, and a source for every tip. Unit tests enforce that every tip has a source and that no personalised-advice language appears.

## Welcoming features (v1.5)
- **First-visit welcome**: three skippable screens explain the app and privacy, and set who the operation is for, larger text and easy read.
- **Helping someone else**: carers and family see "their" wording, a short note on what "you" means in the advice, and messages that stay in the patient's voice with a covering line saying who sent them. The helper's name is only stored if they choose to remember details.
- **This week**: a card on Today with one general next step based on time to surgery (or a weekly tip when there is no date). It never gives eating, drinking or medicine instructions and always points back to the hospital's own.
- **Tap to explain**: terms such as prehab, units, PALS, ICB and PIDMAS show a plain-English meaning when tapped (`src/data/glossary.ts`).

## Features
- Six operation types: hip or knee replacement, cataract, hernia, gallbladder, hysterectomy and other surgery.
- A checklist with the user's own items, and questions for the surgeon using BRAN (Benefits, Risks, Alternatives, Nothing).
- **Calendar reminders** (.ics file, RFC 5545): weekly check-ins, then reminders one week before, two days before and on the day if a date is given. Works with Google, Outlook and Apple calendars.
- **PDF plan** (jsPDF): the safety box, a checklist with tick boxes, chosen questions with space for notes, key advice and sources.
- A **larger text** mode, keyboard-accessible tabs, and confirmation boxes built into the page.
- **Easy read:** short, plain sentences for every tip and the safety box, also used in the PDF. Tests keep sentences to 22 words or fewer and make sure the 999 and NHS 111 advice is always present.
- **Read aloud:** a Listen button on the safety box and every tip, using the device's built-in voices (Web Speech API). It prefers British English voices, expands abbreviations like "A&E" and "999", and sends nothing to us. The button is hidden where the browser doesn't support speech.
- Works offline once loaded, as an installable PWA.
- Has no backend, no cookies and no analytics. Data stays in the user's browser and is sanitised on load. Data saved by the original static version is migrated automatically.

## Waiting-list rights and the hospital card (v1.2)
- **Your place on the waiting list:** the user enters their referral date. The app shows weeks waited and the 18-week point. After 18 weeks it explains the NHS England right to ask to move to another hospital, with a link to www.pidmas.nhs.uk. It explains waiting-list validation (always reply to hospital letters and texts), gives scam-message safety advice, and has a "short-notice slots" option. Calendar reminders are added for the 18-week point and every 12 weeks ("keep your place").
- **My details for the hospital:** a printable pre-assessment card with medicines (up to 20), allergies or "no known allergies", conditions, support needs, interpreter language, next of kin or carer, availability and short-notice preference. Name, date of birth and NHS number are left blank to write by hand, so the app never stores identifiers. The card is clearly marked as written by the patient, for clinicians to verify.

## Waiting list tools (v1.3)
- **Still waiting?** (`#checkin`): when a hospital asks whether a patient still needs treatment (waiting list validation), the patient can paste the text or email into a **scam warning-sign check** (payment or bank requests, codes, look-alike `nhs` web addresses, shortened links, premium numbers, pressure to act), choose their answer (still need it; condition changed; not sure; no longer need it, with a confirmation step; think I was removed; contact details changed), and get a clear message to send. **"I've sent it"** adds the reply to a dated **record of replies** that can be downloaded, as proof they replied if removed by mistake.
- **Read a letter** (`#letter`): paste a hospital letter. It finds dates (UK day-first, numeric, written, missing years), times, the kind of appointment (operation or admission, pre-op assessment, scan or test, clinic, telephone), the place, phone numbers, reference details (hospital number, NHS number with check digit, specialty, consultant) and instructions, copied word for word. The patient checks and edits each item, then downloads a calendar file in UK time with reminders the day before and 2 hours before. It can also set the operation and referral dates and fill message details. The letter is never saved or uploaded.
- **Move hospital** (`#move`): for patients waiting over 18 weeks. It shows when they become eligible, explains what moving means, points to PIDMAS (www.pidmas.nhs.uk, 0345 450 6166) and My Planned Care, and writes a request to the hospital (travel distance as in PIDMAS: 50 miles, 100 miles or anywhere; independent sector; transport needs) and, if there's no answer after 2 weeks, an escalation to the ICB, with a chase reminder.
- **Personal details** (name, date of birth, NHS number and so on) are used only to fill messages, and are kept in memory unless the patient ticks "Remember these details on this device". Messages are always sent by the patient (copy, their own email app or download); the app sends nothing.
- These are administrative tools: they don't assess symptoms. A patient who says their condition has changed is told to contact their GP or NHS 111, or 999 in an emergency, and their own words go only into their message.

## Hospital-specific setup (for trusts)
A trust can deploy its own copy with its own details and no code changes. Add `public/hospital.json` (see `public/hospital.example.json`) and, optionally, a logo file in `public/`:

| Field | What it does |
|---|---|
| `name` | Required. Shown in a banner and on the PDF. |
| `logo` | A local file path, such as `/hospital-logo.svg` (svg, png or webp). External URLs are ignored. |
| `colour` | A brand colour as `#rrggbb`. Ignored if white text on it would fail WCAG AA contrast. |
| `procedures` | The operation ids to offer (`joint`, `cataract`, `hernia`, `gall`, `hyst`). "Other" is always shown. |
| `note` | A short message shown to every patient. |
| `contacts` | Up to 8 contacts: `label`, plus `phone` and/or an https `url`, with optional `hours`. |
| `prehab` | Up to 10 classes or services: `name`, plus optional `description`, `phone` and `url`. |
| `leaflets` | Up to 30 leaflets: `title`, an https `url`, and optional `procedures` (leave it out to show the leaflet to everyone). |
| `waitingListEmail` | The waiting list office's email. Adds an "Email the waiting list office" button to check-in replies and move requests. |
| `icb` | The local ICB for escalations: `name`, plus optional `email` and an https `url`. |

Everything is validated: invalid entries are dropped, and a missing or broken file just shows the standard version. The file is cached for offline use and refreshed from the network when online.

## Stack
React 19, TypeScript, Vite, Vitest, Playwright and axe-core (WCAG 2.2 AA, desktop and mobile), GitHub Actions CI, and Vercel.

## Develop and test
```powershell
npm install; if ($?) { npm run dev }
npm run check
npx playwright install chromium; if ($?) { npm run test:e2e }
```

## Before each content release
1. Edit `src/data/content.ts`.
2. Bump `CONTENT.version` and `reviewed`.
3. Get clinical sign-off and set `CONTENT.reviewer`.
4. Run `npm run check`.

## Disclaimer
This is an independent information tool. It is not a medical device and is not affiliated with or endorsed by the NHS.

## Domain
The app is served from `readyformysurgery.org` on Vercel. In Vercel, open the project's Settings → Domains and add `readyformysurgery.org` and `www.readyformysurgery.org` (redirect `www` to the bare domain). Then, at the domain registrar, add the DNS records that Vercel shows: usually an `A` record for `readyformysurgery.org` and a `CNAME` record for `www`. HTTPS certificates are issued automatically.

## Security and licence
- Report vulnerabilities privately, as set out in [SECURITY.md](SECURITY.md). The live site also publishes `/.well-known/security.txt` (RFC 9116). Renew its `Expires` date every year.
- `.github/workflows/security-scan.yml` runs a passive OWASP ZAP baseline scan of the live site every Monday, or on demand. Set the repository variable `SITE_URL` to `https://readyformysurgery.org` to switch it on. Reports are kept for 90 days as security evidence for DTAC.
- Released under the [MIT licence](LICENSE), so an NHS organisation can host and adapt its own copy.

The Atkinson Hyperlegible typeface is bundled through Fontsource under the SIL Open Font Licence 1.1.
