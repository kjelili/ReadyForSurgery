/** The patient's own identifying details, used only to fill messages they choose to send. */
export interface Details {
  name: string
  dob: string // yyyy-mm-dd or ''
  nhsNumber: string
  hospitalNumber: string
  hospital: string
  specialty: string
  consultant: string
  phone: string
  email: string
}
export const emptyDetails = (): Details => ({ name: '', dob: '', nhsNumber: '', hospitalNumber: '', hospital: '', specialty: '', consultant: '', phone: '', email: '' })

export type LogKind = 'checkin' | 'move' | 'icb' | 'other'
export type Channel = 'text' | 'letter' | 'phone' | 'email' | 'online' | 'person'
export interface LogEntry { id: string; date: string; kind: LogKind; how: Channel; note: string }
export const MAX_LOG = 60
export const CHANNEL_LABEL: Record<Channel, string> = { text: 'Text message link', letter: 'Letter or form', phone: 'Phone call', email: 'Email', online: 'Online form or NHS App', person: 'In person' }
export const KIND_LABEL: Record<LogKind, string> = { checkin: 'Confirmed I still need treatment', move: 'Asked to move hospital', icb: 'Contacted the ICB', other: 'Other contact' }

const LIMITS: Record<keyof Details, number> = { name: 80, dob: 10, nhsNumber: 12, hospitalNumber: 20, hospital: 120, specialty: 80, consultant: 80, phone: 30, email: 120 }

/** NHS number check digit (modulus 11). Accepts spaces. */
export function validNhsNumber(v: string): boolean {
  const d = v.replace(/\s/g, '')
  if (!/^\d{10}$/.test(d)) return false
  let sum = 0
  for (let i = 0; i < 9; i++) sum += Number(d[i]) * (10 - i)
  const check = 11 - (sum % 11)
  if (check === 10) return false
  return (check === 11 ? 0 : check) === Number(d[9])
}
export const formatNhsNumber = (v: string) => { const d = v.replace(/\s/g, ''); return /^\d{10}$/.test(d) ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : v.trim() }

export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

export function sanitiseDetails(raw: unknown): Details {
  const out = emptyDetails()
  if (!raw || typeof raw !== 'object') return out
  const r = raw as Record<string, unknown>
  for (const k of Object.keys(LIMITS) as (keyof Details)[]) {
    const v = r[k]
    if (typeof v === 'string') out[k] = v.replace(/[\r\n\t]+/g, ' ').slice(0, LIMITS[k])
  }
  if (!isIsoDate(out.dob)) out.dob = ''
  return out
}

const KINDS = new Set<LogKind>(['checkin', 'move', 'icb', 'other'])
const CHANNELS = new Set<Channel>(['text', 'letter', 'phone', 'email', 'online', 'person'])
export function sanitiseLog(raw: unknown): LogEntry[] {
  if (!Array.isArray(raw)) return []
  const out: LogEntry[] = []
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue
    const o = e as Record<string, unknown>
    if (typeof o.id !== 'string' || !/^l[a-z0-9]{4,24}$/.test(o.id) || !isIsoDate(o.date)) continue
    if (!KINDS.has(o.kind as LogKind) || !CHANNELS.has(o.how as Channel)) continue
    out.push({ id: o.id, date: o.date, kind: o.kind as LogKind, how: o.how as Channel, note: typeof o.note === 'string' ? o.note.slice(0, 300) : '' })
    if (out.length >= MAX_LOG) break
  }
  return out
}

export const newLogId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
