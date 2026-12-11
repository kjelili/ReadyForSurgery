import { describe, expect, it } from 'vitest'
import { daysUntil, emptyState, loadState, sanitise, saveState, STORAGE_KEY } from './storage'

describe('sanitise', () => {
  it('keeps known ids and drops unknown ones', () => {
    const s = sanitise({ proc: 'joint', done: { g1: true, j1: 1, bogus: true }, qsel: { q1: true, '<img>': true } })
    expect(s.proc).toBe('joint')
    expect(s.done).toEqual({ g1: true, j1: true })
    expect(s.qsel).toEqual({ q1: true })
  })
  it('validates custom items, dates and procedure', () => {
    const s = sanitise({ proc: 'brain', customChecks: [{ id: 'mabc123', t: 'x'.repeat(300) }, { id: 'bad id', t: 'no' }, { id: 'mzzz999', t: '   ' }], surgeryDate: '2027-02-30x', largeText: 'yes' })
    expect(s.proc).toBeNull()
    expect(s.customChecks).toHaveLength(1)
    expect(s.customChecks[0].t).toHaveLength(140)
    expect(s.surgeryDate).toBe('')
    expect(s.largeText).toBe(false)
  })
  it('lets ticks on custom items survive', () => {
    const s = sanitise({ customQs: [{ id: 'uabc12345', t: 'Mine' }], qsel: { uabc12345: true } })
    expect(s.qsel).toEqual({ uabc12345: true })
  })
  it('caps custom items at 50', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ id: `m${String(i).padStart(5, 'a')}`, t: 'x' }))
    expect(sanitise({ customChecks: many }).customChecks).toHaveLength(50)
  })
})

describe('storage', () => {
  it('migrates data from the original static site', () => {
    const mem = new Map([['readyforsurgery-v1', JSON.stringify({ proc: 'cataract', done: { c1: 1 } })]])
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
    const s = loadState(st)
    expect(s.proc).toBe('cataract')
    expect(s.done.c1).toBe(true)
    saveState(s, st)
    expect(mem.has(STORAGE_KEY)).toBe(true)
  })
  it('survives blocked storage', () => {
    const bad = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
    expect(loadState(bad)).toEqual(emptyState())
    expect(() => saveState(emptyState(), bad)).not.toThrow()
  })
})

describe('daysUntil', () => {
  it('counts calendar days across DST', () => {
    expect(daysUntil('2027-04-01', new Date(2027, 2, 20, 23, 30))).toBe(12)
    expect(daysUntil('2026-12-10', new Date(2026, 11, 10, 8))).toBe(0)
  })
})
