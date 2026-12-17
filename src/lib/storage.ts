import { GENERAL_CHECK, GENERAL_QS, PROCEDURES } from '../data/content'
import { emptyDetails, sanitiseDetails, sanitiseLog, type Details, type LogEntry } from './details'
import type { Travel } from './messages'

export interface Custom { id: string; t: string }
export interface Medicine { name: string; dose: string; when: string }
export interface Card {
  meds: Medicine[]
  allergies: string
  noAllergies: boolean
  conditions: string
  access: string
  language: string
  contact: string
  unavailable: string
}
export const emptyCard = (): Card => ({ meds: [], allergies: '', noAllergies: false, conditions: '', access: '', language: '', contact: '', unavailable: '' })
export const MAX_MEDS = 20

export interface State {
  proc: string | null
  done: Record<string, true>
  qsel: Record<string, true>
  customChecks: Custom[]
  customQs: Custom[]
  surgeryDate: string // yyyy-mm-dd or ''
  largeText: boolean
  easyRead: boolean
  referralDate: string // yyyy-mm-dd or ''
  shortNotice: boolean
  card: Card
  details: Details
  rememberDetails: boolean // details are only saved on this device when true
  log: LogEntry[]
  move: { travel: Travel; independent: boolean; transport: string }
  onboarded: boolean // has seen the welcome screens
  forOther: boolean // a carer or family member is using the app for someone else
  helperName: string // the helper's own name, for messages sent on the patient's behalf
}

export const STORAGE_KEY = 'readyforsurgery-v2'
const LEGACY_KEY = 'readyforsurgery-v1' // static v0 site; migrated on first load
const MAX_CUSTOM = 50

export const emptyState = (): State => ({ proc: null, done: {}, qsel: {}, customChecks: [], customQs: [], surgeryDate: '', largeText: false, easyRead: false, referralDate: '', shortNotice: false, card: emptyCard(), details: emptyDetails(), rememberDetails: false, log: [], move: { travel: '50', independent: true, transport: '' }, onboarded: false, forOther: false, helperName: '' })

const KNOWN_IDS = new Set<string>([
  ...GENERAL_CHECK.map((c) => c.id), ...GENERAL_QS.map((q) => q.id),
  ...PROCEDURES.flatMap((p) => [...p.check.map((c) => c.id), ...p.qs.map((q) => q.id)]),
])
const isCustomId = (id: string) => /^[mu][a-z0-9]{4,24}$/.test(id)
const isDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

function customs(v: unknown, prefix: 'm' | 'u', max: number): Custom[] {
  if (!Array.isArray(v)) return []
  const out: Custom[] = []
  for (const c of v) {
    if (!c || typeof c !== 'object') continue
    const { id, t } = c as Record<string, unknown>
    if (typeof id === 'string' && id.startsWith(prefix) && isCustomId(id) && typeof t === 'string' && t.trim()) out.push({ id, t: t.slice(0, max) })
    if (out.length >= MAX_CUSTOM) break
  }
  return out
}

/** Accepts untrusted input and returns only well-formed fields. */
export function sanitise(raw: unknown): State {
  const s = emptyState()
  if (!raw || typeof raw !== 'object') return s
  const r = raw as Record<string, unknown>
  s.proc = PROCEDURES.some((p) => p.id === r.proc) ? (r.proc as string) : null
  s.customChecks = customs(r.customChecks, 'm', 140)
  s.customQs = customs(r.customQs, 'u', 200)
  const allowed = new Set([...KNOWN_IDS, ...s.customChecks.map((c) => c.id), ...s.customQs.map((c) => c.id)])
  for (const key of ['done', 'qsel'] as const) {
    const m = r[key]
    if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (v && allowed.has(k)) s[key][k] = true
  }
  s.surgeryDate = isDate(r.surgeryDate) ? r.surgeryDate : ''
  s.largeText = r.largeText === true
  s.easyRead = r.easyRead === true
  s.referralDate = isDate(r.referralDate) ? r.referralDate : ''
  s.shortNotice = r.shortNotice === true
  const c = (r.card && typeof r.card === 'object' ? r.card : {}) as Record<string, unknown>
  const txt = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
  s.card = {
    meds: (Array.isArray(c.meds) ? c.meds : []).slice(0, MAX_MEDS).map((m) => {
      const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>
      return { name: txt(o.name, 80), dose: txt(o.dose, 60), when: txt(o.when, 60) }
    }).filter((m) => m.name.trim() || m.dose.trim() || m.when.trim()),
    allergies: txt(c.allergies, 300), noAllergies: c.noAllergies === true, conditions: txt(c.conditions, 400),
    access: txt(c.access, 300), language: txt(c.language, 60), contact: txt(c.contact, 160), unavailable: txt(c.unavailable, 200),
  }
  s.rememberDetails = r.rememberDetails === true
  s.details = s.rememberDetails ? sanitiseDetails(r.details) : emptyDetails()
  s.log = sanitiseLog(r.log)
  const mv = (r.move && typeof r.move === 'object' ? r.move : {}) as Record<string, unknown>
  s.move = { travel: mv.travel === '100' || mv.travel === 'any' ? mv.travel : '50', independent: mv.independent !== false, transport: txt(mv.transport, 200) }
  s.onboarded = r.onboarded === true
  s.forOther = r.forOther === true
  s.helperName = s.rememberDetails ? txt(r.helperName, 80) : '' // a name: kept only if the user asked
  return s
}

type Store = Pick<Storage, 'getItem' | 'setItem'>
const safe = (): Store | undefined => { try { return window.localStorage } catch { return undefined } }

export function loadState(st: Store | undefined = safe()): State {
  try {
    const raw = st?.getItem(STORAGE_KEY) ?? st?.getItem(LEGACY_KEY)
    return raw ? sanitise(JSON.parse(raw)) : emptyState()
  } catch { return emptyState() }
}
export function saveState(s: State, st: Store | undefined = safe()): void {
  const out = s.rememberDetails ? s : { ...s, details: emptyDetails(), helperName: '' }
  try { st?.setItem(STORAGE_KEY, JSON.stringify(out)) } catch { /* keep working in memory */ }
}

export const newId = (p: 'm' | 'u') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
export function daysUntil(iso: string, today = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number)
  const a = Date.UTC(y, m - 1, d)
  const b = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((a - b) / 86_400_000)
}
