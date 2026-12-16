import { describe, expect, it } from 'vitest'
import { daysWaited, eighteenWeekDate, waitReminders, waitStage, weeksWaited } from './wait'
import { buildCard } from './cardPdf'
import { emptyState, sanitise } from './storage'

describe('waiting list maths', () => {
  it('counts weeks and the 18-week point', () => {
    expect(daysWaited('2026-01-01', '2026-01-15')).toBe(14)
    expect(weeksWaited('2026-01-01', '2026-01-14')).toBe(1)
    expect(eighteenWeekDate('2026-01-01')).toBe('2026-05-07')
  })
  it('works out the stage', () => {
    expect(waitStage('', '2026-12-15')).toBe('none')
    expect(waitStage('2026-12-20', '2026-12-15')).toBe('future')
    expect(waitStage('2026-10-01', '2026-12-15')).toBe('under18')
    expect(waitStage('2026-08-11', '2026-12-15')).toBe('over18') // exactly 18 weeks
    expect(waitStage('2026-08-12', '2026-12-15')).toBe('under18')
  })
  it('handles the clocks changing', () => expect(daysWaited('2027-03-20', '2027-04-01')).toBe(12))
})

describe('waiting list reminders', () => {
  it('adds the 18-week point and 12-weekly checks, only in the future and before surgery', () => {
    const r = waitReminders('2026-11-01', '2026-12-15', '2027-06-01')
    expect(r[0]).toMatchObject({ date: '2027-03-07', title: 'ReadyForMySurgery: 18 weeks since referral' })
    const keep = r.filter((x) => x.title.includes('keep your place')).map((x) => x.date)
    expect(keep).toEqual(['2027-01-24', '2027-04-18'])
    expect(r.every((x) => x.date > '2026-12-15' && x.date < '2027-06-01')).toBe(true)
  })
  it('skips the 18-week reminder once passed, and returns nothing without a referral date', () => {
    expect(waitReminders('2026-01-01', '2026-12-15', '').some((x) => x.title.includes('18 weeks'))).toBe(false)
    expect(waitReminders('', '2026-12-15', '')).toEqual([])
    expect(waitReminders('2027-01-01', '2026-12-15', '')).toEqual([])
  })
  it('always mentions scam safety in keep-your-place reminders', () => {
    for (const r of waitReminders('2026-11-01', '2026-12-15', '').filter((x) => x.title.includes('keep'))) expect(r.body).toMatch(/never ask for bank details/)
  })
})

describe('hospital card', () => {
  it('sanitises the card', () => {
    const s = sanitise({ referralDate: '2026-02-30', shortNotice: 'yes', card: { meds: [...Array(30)].map((_, i) => ({ name: `M${i}`, dose: 'x'.repeat(100) })), allergies: 5, noAllergies: true } })
    expect(s.referralDate).toBe('')
    expect(s.shortNotice).toBe(false)
    expect(s.card.meds).toHaveLength(20)
    expect(s.card.meds[0].dose).toHaveLength(60)
    expect(s.card.allergies).toBe('')
    expect(s.card.noAllergies).toBe(true)
  })
  it('drops empty medicine rows', () => {
    expect(sanitise({ card: { meds: [{ name: ' ', dose: '', when: '' }, { name: 'Ramipril' }] } }).card.meds.map((m) => m.name)).toEqual(['Ramipril'])
  })
  it('builds the card PDF, empty or full', () => {
    expect(buildCard(emptyState()).getNumberOfPages()).toBe(1)
    const s = emptyState(); s.shortNotice = true
    s.card = { ...s.card, meds: [{ name: 'Ramipril', dose: '5mg', when: 'morning' }, { name: 'Łódź café 🙂', dose: '', when: '' }], allergies: 'Penicillin – rash', language: 'Polish' }
    expect(buildCard(s).output('arraybuffer').byteLength).toBeGreaterThan(4000)
  })
})
