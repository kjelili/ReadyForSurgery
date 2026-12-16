import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decodeLetter, findDates } from './letter'

const fx = (n: string) => readFileSync(new URL(`./__fixtures__/${n}`, import.meta.url), 'utf8')
const T = '2026-12-16'
const brief = (r: ReturnType<typeof decodeLetter>) => r.events.map((e) => [e.kind, e.date, e.time, e.include, e.location])

describe('letter decoder', () => {
  it('reads an orthopaedic admission letter', () => {
    const r = decodeLetter(fx('letter1.txt'), T)
    expect(brief(r)).toEqual([
      ['letter', '2026-12-03', '', false, expect.any(String)],
      ['dob', '1958-03-14', '', false, expect.any(String)],
      ['referral', '2026-06-02', '', false, expect.any(String)],
      ['preop', '2027-01-12', '10:30', true, 'Pre-assessment Clinic, Level 2, Outpatients Building'],
      ['operation', '2027-02-01', '07:15', true, 'Ward 22, Riverside General Hospital'],
    ])
    expect(r.refs).toEqual({ hospitalNumber: 'RX123456', nhsNumber: '9434765919', nhsNumberValid: true, specialty: 'Trauma and Orthopaedics', consultant: 'Mr A Patel', hospital: 'Riverside General Hospital' })
    expect(r.phones).toEqual([{ label: 'Waiting List Office', number: '0191 000 0001' }, { label: 'Pre-assessment team', number: '0191 000 0002' }])
    expect(r.instructions).toContain('Do not eat anything after midnight before your operation.')
    expect(r.instructions).toContain('Please bring all your medicines in their original boxes.')
  })
  it('reads an eye clinic letter with numeric dates, a missing year and a phone appointment', () => {
    const r = decodeLetter(fx('letter2.txt'), T)
    expect(brief(r)).toEqual([
      ['letter', '2026-12-12', '', false, expect.any(String)],
      ['appointment', '2027-01-07', '14:00', true, 'Telephone or video appointment'],
      ['operation', '2027-03-04', '08:00', true, 'Day Surgery Unit, Ground Floor'],
    ])
    expect(r.refs).toMatchObject({ hospitalNumber: 'K0987654', specialty: 'Ophthalmology', consultant: 'Dr Sarah Jones' })
    expect(r.phones.map((p) => p.label)).toEqual(['Main phone number', 'To cancel or rearrange'])
    expect(r.instructions).toContain('Someone must collect you and stay with you for 24 hours.')
  })
  it('rolls a date without a year into next year when it would be in the past', () => {
    expect(findDates('Your appointment is on 5 January.', T)[0].iso).toBe('2027-01-05')
    expect(findDates('Your appointment is on 20 December.', T)[0].iso).toBe('2026-12-20')
  })
  it('rejects impossible dates and reads two-digit years and ISO dates', () => {
    expect(findDates('on 31/02/2027 or 30 February 2027', T)).toHaveLength(0)
    expect(findDates('on 1/3/27', T)[0].iso).toBe('2027-03-01')
    expect(findDates('on 2027-05-09', T)[0].iso).toBe('2027-05-09')
    expect(findDates('on March 9th, 2027', T)[0].iso).toBe('2027-03-09')
  })
  it('does not read phone numbers or decimals as times, and handles noon and pm', () => {
    const r = decodeLetter('Your clinic appointment is on 3 March 2027 at 2.15pm. Call 0191 123 4567.', T)
    expect(r.events[0].time).toBe('14:15')
    expect(decodeLetter('Appointment on 3 March 2027 at noon', T).events[0].time).toBe('12:00')
    expect(decodeLetter('Appointment on 3 March 2027. Phone 0300 123 4567 for help.', T).events[0].time).toBe('')
  })
  it('never includes past dates or dates of birth by default and copes with empty or huge input', () => {
    const r = decodeLetter('DOB 01/01/1960. Clinic appointment 01/01/2020 at 9am.', T)
    expect(r.events.every((e) => !e.include)).toBe(true)
    expect(decodeLetter('', T).events).toEqual([])
    expect(decodeLetter('x '.repeat(50000), T).events).toEqual([])
  })
})
