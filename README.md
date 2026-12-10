# ReadyForSurgery

A "waiting well" companion for people on UK elective surgery waiting lists.

- General preparation advice for everyone, plus advice for specific operations: hip or knee replacement, cataract, hernia, gallbladder, hysterectomy, and other surgery.
- A personal checklist (built-in items plus the user's own) and questions to ask the surgeon (BRAN, plus extras for each operation).
- Prints to a PDF. Ticks are stored only in the browser.
- **No symptom tracking, no personalised advice and no deterioration alerts.** This keeps the product outside medical device regulation. Don't add those features without a DCB0129 clinical safety case and an MHRA classification review.
- There is no backend and no health data is collected. A strict CSP is set in `vercel.json`.

## Deploy
Static site: import it in Vercel (no build step) and add your domain.

## Before launch
- Ask a clinician (ideally a perioperative or pre-assessment nurse, or an anaesthetist) to review the wording, and record the review date in the footer.
- Check every external link once a quarter.
- Check the product name is free to use (IPO trademark search). Don't use NHS logos or branding.
