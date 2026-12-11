import { describe, expect, it } from 'vitest'
import { buildPlan } from './pdf'
import { emptyState } from './storage'

describe('pdf plan', () => {
  it('builds with nothing chosen', () => {
    expect(buildPlan(emptyState()).getNumberOfPages()).toBeGreaterThanOrEqual(3)
  })
  it('builds a full plan with custom items and a date', () => {
    const s = emptyState()
    s.proc = 'joint'; s.surgeryDate = '2027-03-01'
    s.done = { g1: true, j2: true }
    s.customChecks = [{ id: 'mabcd1', t: 'Ask neighbour to feed the cat' }]
    s.customQs = [{ id: 'uabcd1', t: 'Can I have a spinal anaesthetic?' }]
    s.qsel = { q1: true, jq1: true, uabcd1: true }
    const doc = buildPlan(s, new Date(2026, 11, 10))
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(8000)
  })
})
