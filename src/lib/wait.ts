/** Waiting-list helpers (NHS England rules). Pure date maths on yyyy-mm-dd strings in local calendar days. */
import type { Reminder } from './ics'

const toUTC = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) }
const fromUTC = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}` }
export const addDays = (iso: string, n: number) => fromUTC(toUTC(iso) + n * 86_400_000)

export function daysWaited(referral: string, today: string): number { return Math.round((toUTC(today) - toUTC(referral)) / 86_400_000) }
export function weeksWaited(referral: string, today: string): number { return Math.floor(daysWaited(referral, today) / 7) }
export const eighteenWeekDate = (referral: string) => addDays(referral, 18 * 7)

export type WaitStage = 'none' | 'future' | 'under18' | 'over18'
export function waitStage(referral: string, today: string): WaitStage {
  if (!referral) return 'none'
  if (referral > today) return 'future'
  return daysWaited(referral, today) >= 18 * 7 ? 'over18' : 'under18'
}

/** Reminders about the waiting list itself: the 18-week point, and 12-weekly "keep your place" checks. */
export function waitReminders(referral: string, today: string, surgeryDate: string): Reminder[] {
  if (!referral || referral > today) return []
  const out: Reminder[] = []
  const end = surgeryDate && surgeryDate > today ? surgeryDate : addDays(today, 52 * 7)
  const e18 = eighteenWeekDate(referral)
  if (e18 > today && e18 < end) out.push({ date: e18, title: 'ReadyForMySurgery: 18 weeks since referral', body: 'In England you now have the right to ask to move to a different hospital if it could treat you sooner. Ask your GP or the hospital, or visit www.pidmas.nhs.uk.' })
  for (let k = 1; k <= 8; k++) {
    const d = addDays(referral, k * 12 * 7)
    if (d <= today) continue
    if (d >= end) break
    out.push({ date: d, title: 'ReadyForMySurgery: keep your place on the list', body: 'Hospitals regularly check that people still need treatment. Reply to any letter or text from the hospital, and tell them if your address, phone number or health has changed. Real NHS messages never ask for bank details.' })
  }
  return out
}
