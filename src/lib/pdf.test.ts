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

describe('pdf with hospital and easy read', () => {
  it('adds the hospital block and uses easy-read wording', async () => {
    const { sanitiseHospital } = await import('./hospital')
    const { readFileSync } = await import('node:fs')
    const h = sanitiseHospital(JSON.parse(readFileSync(new URL('../../public/hospital.example.json', import.meta.url), 'utf8')))
    const s = emptyState(); s.proc = 'joint'; s.easyRead = true
    s.customChecks = [{ id: 'mabcd1', t: 'Łódź café 🙂' }]
    const doc = buildPlan(s, new Date(2026, 11, 15), h)
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(8000)
  })
  it('pdfSafe keeps Latin-1 and replaces the rest', async () => {
    const { pdfSafe } = await import('./pdf')
    expect(pdfSafe('café – “ok” £5')).toBe('café – “ok” £5')
    expect(pdfSafe('Łódź 🙂')).toBe('?ódz ?')
  })
})
