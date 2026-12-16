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
    title: 'ReadyForMySurgery: weekly check-in',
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
  add(-7, 'ReadyForMySurgery: one week to go', 'Pack your bag, confirm your lift home and who will stay with you, and check your hospital letter.')
  add(-2, 'ReadyForMySurgery: re-read your hospital instructions', "Check your hospital's instructions on eating, drinking and medicines before your operation. Call the hospital if anything is unclear.")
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
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ReadyForMySurgery//Preparation reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Surgery preparation']
  reminders.forEach((r, i) => {
    const d = r.date.replace(/-/g, '')
    const next = addDays(r.date, 1).replace(/-/g, '')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uidSeed}-${i}@readyformysurgery.org`,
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

export interface TimedEvent { date: string; time: string; title: string; location: string; body: string; minutes: number }

/** Europe/London rules (GMT, and BST from the last Sunday in March to the last Sunday in October). */
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/London',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'TZNAME:BST', 'DTSTART:19700329T010000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'TZNAME:GMT', 'DTSTART:19701025T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
]

/** Appointments with a time (in UK local time) or all-day if time is ''. Reminders the day before and on the day. */
export function buildEventsIcs(events: TimedEvent[], now: Date, uidSeed: string): string {
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ReadyForMySurgery//Hospital appointments//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...VTIMEZONE]
  events.forEach((e, i) => {
    const d = e.date.replace(/-/g, '')
    lines.push('BEGIN:VEVENT', `UID:${uidSeed}-appt-${i}@readyformysurgery.org`, `DTSTAMP:${stamp}`)
    if (e.time) {
      const [h, m] = e.time.split(':').map(Number)
      const endMin = h * 60 + m + Math.max(15, e.minutes)
      const sameDay = endMin < 24 * 60
      const end = sameDay ? `${d}T${pad(Math.floor(endMin / 60))}${pad(endMin % 60)}00` : `${d}T235900`
      lines.push(`DTSTART;TZID=Europe/London:${d}T${pad(h)}${pad(m)}00`, `DTEND;TZID=Europe/London:${end}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, '')}`)
    }
    lines.push(`SUMMARY:${escapeText(e.title)}`)
    if (e.location.trim()) lines.push(`LOCATION:${escapeText(e.location.trim())}`)
    lines.push(`DESCRIPTION:${escapeText(e.body)}`)
    const alarms = e.time ? ['-P1D', '-PT2H'] : ['-PT15H']
    for (const t of alarms) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, `TRIGGER:${t}`, 'END:VALARM')
    lines.push('END:VEVENT')
  })
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
