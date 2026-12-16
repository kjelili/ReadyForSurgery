/**
 * Letter decoder: finds appointment dates, times, places, phone numbers and instructions in pasted text.
 * Runs entirely in the browser. It only finds and copies text: it never interprets clinical instructions.
 * Dates are read the UK way (day first).
 */
import { validNhsNumber } from './details'

export type EventKind = 'operation' | 'preop' | 'test' | 'appointment' | 'referral' | 'letter' | 'dob' | 'other'
export interface LetterEvent {
  id: string
  kind: EventKind
  date: string // yyyy-mm-dd
  time: string // HH:MM or ''
  title: string
  location: string
  source: string // the line it came from, for the patient to check
  include: boolean
}
export interface LetterResult {
  events: LetterEvent[]
  places: string[]
  phones: { label: string; number: string }[]
  instructions: string[]
  refs: { hospitalNumber?: string; nhsNumber?: string; nhsNumberValid?: boolean; specialty?: string; consultant?: string; hospital?: string }
}

export const KIND_TITLE: Record<EventKind, string> = {
  operation: 'Operation or admission', preop: 'Pre-operative assessment', test: 'Scan or test', appointment: 'Hospital appointment',
  referral: 'Referral date', letter: 'Date of the letter', dob: 'Date of birth', other: 'Date in your letter',
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MON = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
const WD = '(?:(?:Mon|Tues?|Wed(?:nes)?|Thu(?:rs?)?|Fri|Sat(?:ur)?|Sun)(?:day)?\\.?,?\\s+)?'
const DATE_RES: { re: RegExp; get: (m: RegExpExecArray) => [number, number, number | null] }[] = [
  { re: new RegExp(`\\b${WD}(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\.?,?(?:\\s+(\\d{4}))?\\b`, 'gi'), get: (m) => [Number(m[1]), monthNum(m[2]), m[3] ? Number(m[3]) : null] },
  { re: new RegExp(`\\b${WD}${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(\\d{4}))?\\b`, 'gi'), get: (m) => [Number(m[2]), monthNum(m[1]), m[3] ? Number(m[3]) : null] },
  { re: /\b(\d{4})-(\d{2})-(\d{2})\b/g, get: (m) => [Number(m[3]), Number(m[2]), Number(m[1])] },
  { re: new RegExp(`\\b${WD}(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4}|\\d{2})\\b`, 'gi'), get: (m) => [Number(m[1]), Number(m[2]), yr(m[3])] },
]
function monthNum(s: string) { return MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1 }
function yr(s: string) { return s.length === 2 ? 2000 + Number(s) : Number(s) }
const pad = (n: number) => String(n).padStart(2, '0')
const isoOf = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : ''
}

const TIME_RES: { re: RegExp; get: (m: RegExpExecArray) => string }[] = [
  { re: /\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi, get: (m) => { let h = Number(m[1]); const min = Number(m[2] ?? 0); if (h < 1 || h > 12 || min > 59) return ''; const pm = m[3].toLowerCase().startsWith('p'); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; return `${pad(h)}:${pad(min)}` } },
  { re: /\b([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(?:hrs|hours|h)\b)?/gi, get: (m) => `${pad(Number(m[1]))}:${m[2]}` },
  { re: /\b(?:12\s*)?(noon|midday)\b/gi, get: () => '12:00' },
]

const KIND_WORDS: [EventKind, RegExp][] = [
  ['dob', /\b(date of birth|d\.?o\.?b\.?|born)\b/i],
  ['referral', /\b(referred|referral (?:date|received))\b/i],
  ['preop', /\b(pre-?\s?op(?:erative)?(?: assessment)?|pre-?\s?assessment|preassessment)\b/i],
  ['operation', /\b(operation|surgery|admission|admitted|admit|procedure|theatre|day case|day surgery|ward)\b/i],
  ['test', /\b(scan|mri|ct|x-?ray|ultrasound|blood tests?|ecg|echo(?:cardiogram)?)\b/i],
  ['appointment', /\b(appointment|clinic|consultation|outpatients?|telephone call|video call|see the consultant)\b/i],
]

const PLACE_RE = /\b(clinic|ward|department|dept|unit|outpatients?|suite|centre|center|level|floor|building|wing|entrance|reception|hospital|infirmary)\b/i
const HOSPITAL_RE = /\b((?:[A-Z][A-Za-z'&.-]+ ){0,5}(?:Hospital|Infirmary|Treatment Centre|Surgical Centre|Health Centre|Medical Centre))\b/
const POSTCODE_RE = /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/
const PHONE_RE = /(?:\+44\s?\(0\)\s?|\+44\s?|\b0)(?:\d[\s-]?){8,10}\d\b/g
const INSTRUCTION_RE = /\b(nil by mouth|fast(?:ing)?|do not eat|don't eat|stop eating|no food|do not drink|don't drink|stop drinking|clear fluids|sips of water|stop taking|continue (?:to )?tak|medicines?|medication|tablets|bring|arrive|report to|cannot attend|can't attend|unable to attend|cancel|rearrange|interpreter|transport|parking|wear|remove|contact lens|jewellery|nail varnish|make-?up|shower|wash|escort|someone\b[^.]{0,25}\b(?:take|collect|drive|stay)|drive)\b/i
const SPECIALTIES = ['Trauma and Orthopaedics', 'Orthopaedics', 'Ophthalmology', 'General Surgery', 'Colorectal Surgery', 'Upper GI Surgery', 'Vascular Surgery', 'Plastic Surgery', 'Breast Surgery', 'Urology', 'Gynaecology', 'Ear, Nose and Throat', 'ENT', 'Oral and Maxillofacial Surgery', 'Neurosurgery', 'Cardiothoracic Surgery', 'Cardiology', 'Gastroenterology', 'Dermatology', 'Rheumatology', 'Neurology', 'Respiratory Medicine', 'Pain Management', 'Spinal Surgery', 'Hand Surgery']

/** Split into sentences and lines while keeping offsets. */
function segments(text: string): { s: string; start: number }[] {
  const out: { s: string; start: number }[] = []
  const re = /(?:[^\n.!?]|[.!?](?!\s|$))+(?:[.!?](?=\s|$)|\n|$)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue }
    const s = m[0].trim()
    if (s) out.push({ s, start: m.index })
  }
  return out
}
function lineAt(text: string, i: number) {
  const a = text.lastIndexOf('\n', i - 1) + 1
  const b = text.indexOf('\n', i)
  return text.slice(a, b < 0 ? undefined : b).trim()
}

interface Hit { start: number; end: number; iso: string; noYear: boolean }

export function findDates(text: string, ref: string): Hit[] {
  const hits: Hit[] = []
  for (const { re, get } of DATE_RES) {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      const start = m.index, end = start + m[0].length
      if (hits.some((h) => start < h.end && end > h.start)) continue
      const [d, mo, y] = get(m)
      if (!mo) continue
      let year = y ?? Number(ref.slice(0, 4))
      let iso = isoOf(year, mo, d)
      if (!iso) continue
      if (y === null && iso < addDays(ref, -60)) { year += 1; iso = isoOf(year, mo, d) }
      if (iso) hits.push({ start, end, iso, noYear: y === null })
    }
  }
  return hits.sort((a, b) => a.start - b.start)
}
const addDays = (iso: string, n: number) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}` }

function findTimes(masked: string): { at: number; time: string }[] {
  const out: { at: number; time: string }[] = []
  for (const { re, get } of TIME_RES) {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(masked))) {
      const t = get(m)
      if (t && !out.some((o) => Math.abs(o.at - m!.index) < 3)) out.push({ at: m.index, time: t })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

function nearestKind(text: string, at: number, end: number, isFirstLines: boolean, hasTime: boolean): EventKind {
  const before = text.slice(Math.max(0, at - 160), at), after = text.slice(end, end + 100)
  // Dates of birth and referral dates are labelled right next to the date.
  const close = text.slice(Math.max(0, at - 40), at) + ' ' + text.slice(end, end + 15)
  if (KIND_WORDS[0][1].test(close)) return 'dob'
  if (KIND_WORDS[1][1].test(close)) return 'referral'
  // A line that is only a date, near the top, is the date of the letter.
  const line = lineAt(text, at)
  if (isFirstLines && !hasTime && line.replace(/^(?:date|dated)\s*[:-]?\s*/i, '').length <= end - at + 2) return 'letter'
  // Words in the same sentence win, in priority order (a "pre-operative assessment appointment" is a pre-op).
  const seg = segments(text).find((g) => at >= g.start && at < g.start + g.s.length + 2)
  if (seg) for (const [k, re] of KIND_WORDS.slice(2)) if (re.test(seg.s)) return k
  let best: { k: EventKind; d: number } | null = null
  for (const [k, re] of KIND_WORDS.slice(2)) {
    const g = new RegExp(re.source, 'gi')
    let m: RegExpExecArray | null
    while ((m = g.exec(before))) { const d = before.length - m.index; if (!best || d < best.d) best = { k, d } }
    g.lastIndex = 0
    while ((m = g.exec(after))) { const d = m.index + 20; if (!best || d < best.d) best = { k, d } }
  }
  return best ? best.k : 'other'
}

export function decodeLetter(raw: string, today: string): LetterResult {
  const text = raw.replace(/\r\n?/g, '\n').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/ /g, ' ').slice(0, 20000)
  const dates = findDates(text, today)
  const headEnd = text.split('\n').slice(0, 8).join('\n').length
  // Mask dates and phone numbers so their digits are not read as times.
  let masked = text
  const mask = (a: number, b: number) => { masked = masked.slice(0, a) + ' '.repeat(b - a) + masked.slice(b) }
  for (const h of dates) mask(h.start, h.end)
  PHONE_RE.lastIndex = 0
  for (let m; (m = PHONE_RE.exec(text));) mask(m.index, m.index + m[0].length)
  const times = findTimes(masked)
  const used = new Set<number>()

  // Places: lines that look like a clinic, ward or hospital name.
  const placeLines: { at: number; s: string }[] = []
  let off = 0
  for (const ln of text.split('\n')) {
    const s = ln.trim()
    if (s && s.length <= 100 && (PLACE_RE.test(s) || POSTCODE_RE.test(s)) && !/\b(please|you|your|if|will|we|number|no\.|date|tel|phone|email|re)\b|:/i.test(s)) placeLines.push({ at: off, s: s.replace(/[,;]\s*$/, '') })
    off += ln.length + 1
  }
  const segs = segments(text)
  /** "in the X Clinic, Level 2" or "at Ward 22, Y Hospital" in the date's sentence or the next one. */
  const inSentence = (at: number) => {
    const i = segs.findIndex((g) => at >= g.start && at < g.start + g.s.length + 2)
    for (const g of [segs[i], segs[i + 1]]) {
      if (!g) continue
      const re = /\b(?:in|at|to)\s+(?:the\s+)?(?=[A-Z])/g
      for (let m; (m = re.exec(g.s));) {
        const rest = g.s.slice(m.index + m[0].length).split(/,?\s+(?:on|at|by|from|before|for|until|between|after|no later than|and then)\s+(?=\d|[A-Z][a-z]+day\b)|\.\s|[.!?]$/)[0].trim().replace(/[,.;]+$/, '')
        if (rest.length <= 100 && PLACE_RE.test(rest)) return rest
      }
    }
    return ''
  }
  const nearestPlace = (at: number) => {
    const s = inSentence(at)
    if (s) return s
    let best: { s: string; d: number } | null = null
    for (const p of placeLines) { const d = Math.abs(p.at - at); if (d < 600 && (!best || d < best.d)) best = { s: p.s, d } }
    return best?.s ?? ''
  }

  const events: LetterEvent[] = dates.map((h, i) => {
    let time = ''
    let bestD = Infinity, bestAt = -1
    for (const t of times) {
      if (used.has(t.at)) continue
      const d = t.at >= h.end ? t.at - h.end : h.start - t.at + 15 // prefer a time after the date
      const between = t.at >= h.end ? masked.slice(h.end, t.at) : masked.slice(t.at, h.start)
      if (d < bestD && d <= 90 && !/\n\s*\n/.test(between)) { bestD = d; bestAt = t.at; time = t.time }
    }
    if (bestAt >= 0) used.add(bestAt)
    const kind = nearestKind(text, h.start, h.end, h.start <= headEnd, !!time)
    const location = kind === 'appointment' && /\b(telephone|phone call|video)\b/i.test(text.slice(Math.max(0, h.start - 160), h.end + 100)) ? 'Telephone or video appointment' : nearestPlace(h.start)
    return {
      id: `e${i}`, kind, date: h.iso, time, title: KIND_TITLE[kind], location,
      source: lineAt(text, h.start).slice(0, 200),
      include: h.iso >= today && !['letter', 'dob', 'referral'].includes(kind),
    }
  })
  // The same date mentioned twice (e.g. in a heading and a sentence): keep the one with a time.
  const dedup = events.filter((e, i) => !events.some((o, j) => j !== i && o.date === e.date && o.kind === e.kind && ((o.time && !e.time) || (o.time === e.time && j < i))))

  const phones: { label: string; number: string }[] = []
  PHONE_RE.lastIndex = 0
  for (let m; (m = PHONE_RE.exec(text));) {
    const number = m[0].replace(/\s+/g, ' ').trim()
    const digits = number.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 12) continue
    if (phones.some((p) => p.number.replace(/\D/g, '') === digits)) continue
    if (/\bNHS\b/i.test(text.slice(Math.max(0, m.index - 20), m.index))) continue // an NHS number, not a phone
    const line = lineAt(text, m.index)
    let label = line.slice(0, Math.max(0, line.indexOf(m[0].trim()))).replace(/[\s:,(-]*$/, '').replace(/,?\s*\b(?:on|at|phone|call|ring|tel|telephone)$/i, '').replace(/[\s:,(-]*$/, '')
    const who = label.match(/\b(?:call|phone|ring|contact)\s+(?:the\s+|our\s+)?(.+)$/i)
    if (who) label = who[1]
    if (!label) label = line.slice(line.indexOf(m[0].trim()) + m[0].trim().length).replace(/^[\s:,)(-]+|[\s.,]+$/g, '')
    label = label.replace(/\s+/g, ' ').trim().slice(0, 90)
    label = label.charAt(0).toUpperCase() + label.slice(1)
    if (!label || /^(tel|telephone|phone|t)\.?$/i.test(label)) label = 'Main phone number'
    phones.push({ label: label || 'Phone number in your letter', number })
    if (phones.length >= 8) break
  }

  const instructions: string[] = []
  for (const g of segments(text)) {
    const s = g.s.replace(/\s+/g, ' ')
    if (s.length < 12 || s.length > 320 || !INSTRUCTION_RE.test(s)) continue
    if (!instructions.includes(s)) instructions.push(s)
    if (instructions.length >= 14) break
  }

  const refs: LetterResult['refs'] = {}
  const hn = text.match(/\b(?:hospital|hosp\.?|unit|patient|case|medical record|mrn)\s*(?:no\.?|number|num|id)?\s*[:#-]?\s*([A-Z]{0,3}\d[A-Z\d]{3,11})\b/i)
  if (hn) refs.hospitalNumber = hn[1].toUpperCase()
  const nn = text.match(/\bNHS\s*(?:no\.?|number)?\s*[:#-]?\s*(\d{3}[\s-]?\d{3}[\s-]?\d{4})\b/i)
  if (nn) { refs.nhsNumber = nn[1].replace(/\D/g, ''); refs.nhsNumberValid = validNhsNumber(refs.nhsNumber) }
  const sp = SPECIALTIES.find((x) => new RegExp(`\\b${x.replace(/[,]/g, ',?')}\\b`, 'i').test(text))
  if (sp) refs.specialty = sp
  const cons = text.match(/\b((?:Mr|Mrs|Ms|Miss|Dr|Prof(?:essor)?)\.?\s+[A-Z][\w'-]*(?:\s+[A-Z][\w'-]+)?)\s*,?\s*(?:\(|-|,)?\s*Consultant\b/) || text.match(/\bConsultant(?:\s+(?:Surgeon|Physician|Ophthalmologist|Urologist|Gynaecologist))?\s*[:-]?\s*((?:Mr|Mrs|Ms|Miss|Dr|Prof(?:essor)?)\.?\s+[A-Z][\w'-]*(?:\s+[A-Z][\w'-]+)?)/)
  if (cons) refs.consultant = cons[1].trim()
  const hosp = text.match(HOSPITAL_RE)
  if (hosp) refs.hospital = hosp[1].trim()

  return { events: dedup, places: [...new Set(placeLines.map((p) => p.s))].slice(0, 10), phones, instructions, refs }
}
