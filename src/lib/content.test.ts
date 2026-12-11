import { describe, expect, it } from 'vitest'
import { CONTENT, GENERAL, GENERAL_CHECK, GENERAL_QS, PROCEDURES, SOURCES } from '../data/content'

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
