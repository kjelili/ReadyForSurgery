import { describe, expect, it } from 'vitest'
import { buildIcs, escapeText, fold, planReminders } from './ics'

describe('planReminders', () => {
  it('gives 8 weekly check-ins when there is no date', () => {
    const r = planReminders('2026-12-10', '', null)
    expect(r).toHaveLength(8)
    expect(r[0].date).toBe('2026-12-17')
    expect(r[7].date).toBe('2027-02-04')
  })
  it('adds week-before, two-days-before and operation-day reminders', () => {
    const r = planReminders('2026-12-10', '2027-02-01', 'Cataract surgery')
    const titles = r.map((x) => `${x.date} ${x.title}`)
    expect(titles).toContain('2027-01-25 ReadyForMySurgery: one week to go')
    expect(titles).toContain('2027-01-30 ReadyForMySurgery: re-read your hospital instructions')
    expect(titles).toContain('2027-02-01 Operation day')
    const weekly = r.filter((x) => x.title.includes('weekly'))
    expect(weekly.every((x) => x.date <= '2027-01-24')).toBe(true)
    expect(r[0].body).toContain('cataract surgery')
  })
  it('skips reminders already in the past for a near date', () => {
    const r = planReminders('2026-12-10', '2026-12-11', null)
    expect(r.map((x) => x.date)).toEqual(['2026-12-11'])
  })
  it('treats a past date like no date', () => {
    expect(planReminders('2026-12-10', '2026-12-01', null)).toHaveLength(8)
  })
  it('is sorted by date', () => {
    const r = planReminders('2026-12-10', '2027-06-30', null)
    expect([...r].sort((a, b) => a.date.localeCompare(b.date))).toEqual(r)
    expect(r.length).toBeLessThanOrEqual(29)
  })
})

describe('ics format', () => {
  it('escapes special characters', () => expect(escapeText('a,b;c\\d\ne')).toBe(String.raw`a\,b\;c\\d\ne`))
  it('folds long lines at 75 octets without splitting characters', () => {
    const line = 'DESCRIPTION:' + 'é'.repeat(80)
    const parts = fold(line).split('\r\n')
    const enc = new TextEncoder()
    expect(enc.encode(parts[0]).length).toBeLessThanOrEqual(75)
    for (const p of parts.slice(1)) { expect(p.startsWith(' ')).toBe(true); expect(enc.encode(p).length).toBeLessThanOrEqual(75) }
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(line)
  })
  it('builds a valid calendar', () => {
    const ics = buildIcs(planReminders('2026-12-10', '2027-01-20', 'Hernia repair'), new Date(Date.UTC(2026, 11, 10, 9, 5, 7)), 'seed')
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('DTSTAMP:20261210T090507Z')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270120')
    expect(ics).toContain('DTEND;VALUE=DATE:20270121')
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(ics.match(/END:VEVENT/g)?.length)
    expect(ics).not.toMatch(/[^\r]\n/)
    const uids = [...ics.matchAll(/UID:(.+)\r/g)].map((m) => m[1])
    expect(new Set(uids).size).toBe(uids.length)
  })
})
