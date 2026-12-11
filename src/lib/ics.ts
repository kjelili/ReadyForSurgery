/** RFC 5545 calendar file of preparation reminders. Pure and deterministic given `now` and `uidSeed`. */

export interface Reminder { date: string; title: string; body: string }

const pad = (n: number) => String(n).padStart(2, '0')
const toDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const addDays = (s: string, n: number) => { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return iso(d) }

export function planReminders(today: string, surgeryDate: string, procName: string | null): Reminder[] {
  const what = procName ? procName.toLowerCase() : 'your operation'
  const weekly = (i: number): Reminder => ({
    date: addDays(today, 7 * i),
    title: 'ReadyForSurgery: weekly check-in',
    body: `Keep preparing for ${what}: stay active, eat well, and tick off your checklist. If your symptoms get worse while you wait, contact your GP or hospital team, or NHS 111.`,
  })
  const out: Reminder[] = []
  if (!surgeryDate || surgeryDate <= today) {
    for (let i = 1; i <= 8; i++) out.push(weekly(i))
    return out
  }
  for (let i = 1; i <= 26; i++) {
    const r = weekly(i)
    if (r.date > addDays(surgeryDate, -8)) break
    out.push(r)
  }
  const add = (offset: number, title: string, body: string) => {
    const date = addDays(surgeryDate, offset)
    if (date > today) out.push({ date, title, body })
  }
  add(-7, 'ReadyForSurgery: one week to go', 'Pack your bag, confirm your lift home and who will stay with you, and check your hospital letter.')
  add(-2, 'ReadyForSurgery: re-read your hospital instructions', "Check your hospital's instructions on eating, drinking and medicines before your operation. Call the hospital if anything is unclear.")
  add(0, 'Operation day', 'Check your hospital letter for the time and where to go. Take your medicines in their boxes.')
  return out
}

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Fold to 75 octets per line, never splitting a UTF-8 character. */
export function fold(line: string): string {
  const enc = new TextEncoder()
  const parts: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const b = enc.encode(ch).length
    const limit = parts.length === 0 ? 75 : 74 // continuation lines start with a space
    if (bytes + b > limit) { parts.push(cur); cur = ''; bytes = 0 }
    cur += ch
    bytes += b
  }
  parts.push(cur)
  return parts.join('\r\n ')
}

export function buildIcs(reminders: Reminder[], now: Date, uidSeed: string): string {
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ReadyForSurgery//Preparation reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Surgery preparation']
  reminders.forEach((r, i) => {
    const d = r.date.replace(/-/g, '')
    const next = addDays(r.date, 1).replace(/-/g, '')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uidSeed}-${i}@readyforsurgery`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`,
      `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${escapeText(r.title)}`,
      `DESCRIPTION:${escapeText(r.body)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(r.title)}`, 'TRIGGER;RELATED=START:PT9H', 'END:VALARM',
      'END:VEVENT',
    )
  })
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
