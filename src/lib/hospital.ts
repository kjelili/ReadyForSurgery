/**
 * Optional hospital-specific setup, loaded at runtime from /hospital.json.
 * A trust deploys its own copy of the app with its own hospital.json: no code changes needed.
 * Everything is validated: unknown fields are ignored, links must be https, logos must be local files.
 */
import { PROCEDURES } from '../data/content'

export interface Contact { label: string; phone?: string; url?: string; hours?: string }
export interface Service { name: string; description?: string; phone?: string; url?: string }
export interface Leaflet { title: string; url: string; procedures: string[] }
export interface Hospital {
  name: string
  logo?: string
  colour?: string
  procedures?: string[] // procedure ids offered; omit to show all
  contacts: Contact[]
  prehab: Service[]
  leaflets: Leaflet[]
  note?: string
  waitingListEmail?: string // where "still waiting" and move requests go
  icb?: { name: string; email?: string; url?: string } // for escalation
}

const PROC_IDS = new Set(PROCEDURES.map((p) => p.id))
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
const arr = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : [])

export function httpsUrl(v: unknown): string | undefined {
  const s = text(v, 500)
  if (!s) return undefined
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password ? u.href : undefined } catch { return undefined }
}
export function phone(v: unknown): string | undefined {
  const s = text(v, 30)
  return s && /^\+?[0-9 ()-]{3,25}$/.test(s) ? s : undefined
}
export function email(v: unknown): string | undefined {
  const s = text(v, 120)
  return s && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s) ? s.toLowerCase() : undefined
}
export const telHref = (p: string) => `tel:${p.replace(/[^0-9+]/g, '')}`

/** WCAG relative luminance contrast of white text on the colour. */
export function contrastWithWhite(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  return 1.05 / (L + 0.05)
}
function colour(v: unknown): string | undefined {
  const s = text(v, 7)
  return s && /^#[0-9a-fA-F]{6}$/.test(s) && contrastWithWhite(s) >= 4.5 ? s.toLowerCase() : undefined
}
function logo(v: unknown): string | undefined {
  const s = text(v, 120)
  return s && /^\/[a-zA-Z0-9/_-]+\.(svg|png|webp)$/.test(s) && !s.includes('..') ? s : undefined
}

export function sanitiseHospital(raw: unknown): Hospital | null {
  const r = obj(raw)
  const name = r && text(r.name, 120)
  if (!r || !name) return null
  const contacts: Contact[] = []
  for (const c of arr(r.contacts, 8)) {
    const o = obj(c); const label = o && text(o.label, 80)
    if (!o || !label) continue
    const ph = phone(o.phone), url = httpsUrl(o.url)
    if (!ph && !url) continue
    contacts.push({ label, phone: ph, url, hours: text(o.hours, 80) })
  }
  const prehab: Service[] = []
  for (const c of arr(r.prehab, 10)) {
    const o = obj(c); const n = o && text(o.name, 100)
    if (!o || !n) continue
    prehab.push({ name: n, description: text(o.description, 300), phone: phone(o.phone), url: httpsUrl(o.url) })
  }
  const leaflets: Leaflet[] = []
  for (const c of arr(r.leaflets, 30)) {
    const o = obj(c); const title = o && text(o.title, 120); const url = o && httpsUrl(o.url)
    if (!o || !title || !url) continue
    leaflets.push({ title, url, procedures: arr(o.procedures, 10).filter((p): p is string => typeof p === 'string' && PROC_IDS.has(p)) })
  }
  const procs = arr(r.procedures, 20).filter((p): p is string => typeof p === 'string' && PROC_IDS.has(p))
  return {
    name, logo: logo(r.logo), colour: colour(r.colour),
    procedures: procs.length ? [...new Set([...procs, 'other'])] : undefined,
    contacts, prehab, leaflets, note: text(r.note, 400),
    waitingListEmail: email(r.waitingListEmail),
    icb: (() => { const o = obj(r.icb); const n = o && text(o.name, 120); return o && n ? { name: n, email: email(o.email), url: httpsUrl(o.url) } : undefined })(),
  }
}

/** Leaflets for a procedure; leaflets with no procedures listed apply to everyone. */
export const leafletsFor = (h: Hospital, proc: string | null) => h.leaflets.filter((l) => !l.procedures.length || (proc !== null && l.procedures.includes(proc)))

export async function loadHospital(fetcher: typeof fetch = fetch): Promise<Hospital | null> {
  try {
    const res = await fetcher('/hospital.json', { cache: 'no-cache' })
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null
    return sanitiseHospital(await res.json())
  } catch { return null }
}
