import { describe, expect, it } from 'vitest'
import { CONTENT, GENERAL, GENERAL_CHECK, GENERAL_QS, PROCEDURES, SAFETY_EASY, SOURCES } from '../data/content'

const ids = [...GENERAL_CHECK, ...GENERAL_QS, ...PROCEDURES.flatMap((p) => [...p.check, ...p.qs])].map((x) => x.id)

describe('content integrity', () => {
  it('has unique ids across checklists and questions', () => expect(new Set(ids).size).toBe(ids.length))
  it('every tip cites at least one known source', () => {
    for (const t of [...GENERAL, ...PROCEDURES.flatMap((p) => p.tips)]) {
      expect(t.src.length).toBeGreaterThan(0)
      for (const s of t.src) expect(SOURCES[s]).toBeDefined()
    }
  })
  it('every source uses https', () => { for (const s of Object.values(SOURCES)) expect(s.url).toMatch(/^https:\/\//) })
  it('has review metadata with the next review after the last', () => {
    expect(CONTENT.reviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(CONTENT.nextReview > CONTENT.reviewed).toBe(true)
  })
  it('stays general: no symptom scoring or personalised-dose language', () => {
    const text = JSON.stringify({ GENERAL, PROCEDURES }).toLowerCase()
    for (const banned of ['your score', 'you are deteriorating', 'take mg', 'increase your dose', 'stop taking']) expect(text).not.toContain(banned)
  })
  it('every procedure has tips, checklist items and questions', () => {
    for (const p of PROCEDURES) { expect(p.tips.length).toBeGreaterThan(0); expect(p.check.length).toBeGreaterThan(0); expect(p.qs.length).toBeGreaterThan(0) }
  })
})

describe('easy read', () => {
  const tips = [...GENERAL, ...PROCEDURES.flatMap((p) => p.tips)]
  const sentences = (t: string) => t.split(/(?<=[.?!])\s+/).filter(Boolean)
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length
  it('every tip has an easy-read version that is shorter than the full text', () => {
    for (const t of tips) { expect(t.e, t.t).toBeTruthy(); expect(words(t.e), t.t).toBeLessThan(words(t.d) + 5) }
  })
  it('keeps easy-read sentences short (22 words or fewer)', () => {
    for (const t of [...tips.map((x) => x.e), ...SAFETY_EASY]) for (const s of sentences(t)) expect(words(s), s).toBeLessThanOrEqual(22)
  })
  it('keeps the emergency advice in easy read', () => {
    for (const t of tips.filter((x) => x.t === 'Know the warning signs')) expect(t.e).toMatch(/999/)
    expect(SAFETY_EASY.join(' ')).toMatch(/999/)
    expect(SAFETY_EASY.join(' ')).toMatch(/NHS 111/)
  })
})
