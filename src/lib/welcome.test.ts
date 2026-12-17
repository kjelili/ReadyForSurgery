import { describe, expect, it } from 'vitest'
import { split } from '../data/glossary'
import { isoWeek, weeklyFocus } from './focus'
import { checkinMessage, withHelper } from './messages'
import { emptyDetails } from './details'
import { emptyState, loadState, saveState, STORAGE_KEY } from './storage'

const T = '2026-12-17'
const plus = (n: number) => { const d = new Date(Date.UTC(2026, 11, 17 + n)); return d.toISOString().slice(0, 10) }
const o = { easy: false, forOther: false }

describe('this week focus', () => {
  it('changes with the time to surgery and never gives fasting or medicine instructions', () => {
    expect(weeklyFocus(T, plus(-3), o).title).toBe('Has the date changed?')
    expect(weeklyFocus(T, T, o).title).toBe('Today is the day')
    expect(weeklyFocus(T, plus(1), o).title).toBe('Tomorrow')
    expect(weeklyFocus(T, plus(5), o).title).toBe('This week: get ready to go in')
    expect(weeklyFocus(T, plus(20), o).title).toBe('This week: arrange help at home')
    expect(weeklyFocus(T, plus(40), o).title).toBe('This week: build strength')
    for (const n of [-3, 0, 1, 5, 20, 40, 90]) {
      const f = weeklyFocus(T, plus(n), o)
      expect(f.text).not.toMatch(/\b(\d+ ?hours?|midnight|nil by mouth|stop taking)\b/i)
    }
  })
  it('rotates a general tip each week when there is no date, and speaks to carers', () => {
    const a = weeklyFocus('2026-12-14', '', o), b = weeklyFocus('2026-12-21', '', o)
    expect(a.title).toMatch(/^This week: /)
    expect(a.title).not.toBe(b.title)
    expect(isoWeek('2026-12-17')).toBe(51)
    expect(weeklyFocus(T, plus(5), { easy: false, forOther: true }).text).toMatch(/^Pack their bag/)
  })
})

describe('helper messages', () => {
  it('keeps the patient\'s voice and says who sent it', () => {
    const d = { ...emptyDetails(), name: 'Jane Smith' }
    const m = withHelper(checkinMessage('need', d, { shortNotice: false, unavailable: '', access: '', referral: '' }), d, 'Ade Smith')
    const parts = m.body.split('\n\n')
    expect(parts[0]).toBe('Dear Waiting List Team,')
    expect(parts[1]).toBe('I am Ade Smith, and I am helping Jane Smith with this message, with their permission. The message below is written for them.')
    expect(parts.at(-1)).toBe('Sent on their behalf by Ade Smith.')
    expect(withHelper(m, emptyDetails(), '').body).toContain('I am [your name], and I am helping the patient named below')
  })
})

describe('glossary', () => {
  it('finds terms in the advice text', () => {
    expect(split('Keep to 14 units a week').some((p) => 'term' in p && p.text === 'units')).toBe(true)
    expect(split('Contact PALS or your ICB').filter((p) => 'term' in p).map((p) => p.text)).toEqual(['PALS', 'ICB'])
  })
})

describe('new settings', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } }
  it('keeps the welcome and helper choices, but the helper\'s name only if asked', () => {
    const st = mem()
    saveState({ ...emptyState(), onboarded: true, forOther: true, helperName: 'Ade' }, st)
    expect(st.m.get(STORAGE_KEY)).not.toContain('Ade')
    const s = loadState(st)
    expect([s.onboarded, s.forOther, s.helperName]).toEqual([true, true, ''])
    saveState({ ...emptyState(), forOther: true, helperName: 'Ade', rememberDetails: true }, st)
    expect(loadState(st).helperName).toBe('Ade')
  })
})
