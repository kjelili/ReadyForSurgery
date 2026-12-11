# ReadyForSurgery

A "waiting well" companion for people on UK planned surgery waiting lists. It covers general preparation advice, advice for specific operations, a personal checklist, questions for the surgeon, calendar reminders and a downloadable PDF plan.

## Safety scope
- **General information only.** There is no symptom tracking, no scoring, no personalised advice and no deterioration alerts, which keeps the product outside UK medical device regulation. Don't add those features without a DCB0129 clinical safety case and an MHRA classification review.
- Every screen and the PDF carry safety-netting: follow your hospital's instructions, don't change medicines, NHS 111 and 999.
- All content lives in `src/data/content.ts`, with a version, a review date, a next review date, a field for the named clinical reviewer, and a source for every tip. Unit tests enforce that every tip has a source and that no personalised-advice language appears.

## Features
- Six operation types: hip or knee replacement, cataract, hernia, gallbladder, hysterectomy and other surgery.
- A checklist with the user's own items, and questions for the surgeon using BRAN (Benefits, Risks, Alternatives, Nothing).
- **Calendar reminders** (.ics file, RFC 5545): weekly check-ins, then reminders one week before, two days before and on the day if a date is given. Works with Google, Outlook and Apple calendars.
- **PDF plan** (jsPDF): the safety box, a checklist with tick boxes, chosen questions with space for notes, key advice and sources.
- A **larger text** mode, keyboard-accessible tabs, and confirmation boxes built into the page.
- Works offline once loaded, as an installable PWA.
- Has no backend, no cookies and no analytics. Data stays in the user's browser and is sanitised on load. Data saved by the original static version is migrated automatically.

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
