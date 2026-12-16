import { describe, expect, it } from 'vitest'
import { emptyDetails, formatNhsNumber, sanitiseDetails, sanitiseLog, validNhsNumber } from './details'
import { checkinMessage, icbEscalation, idBlock, mailto, moveRequest } from './messages'
import { checkMessage } from './scam'
import { buildEventsIcs } from './ics'
import { emptyState, loadState, saveState, STORAGE_KEY } from './storage'
import { sanitiseHospital } from './hospital'

const d = { ...emptyDetails(), name: 'Jane Smith', dob: '1958-03-14', nhsNumber: '9434765919', hospitalNumber: 'RX123456', specialty: 'Orthopaedics', phone: '07700 900123' }
const x = { shortNotice: true, unavailable: '1 to 14 August', access: 'Polish interpreter', referral: '2026-06-02' }

describe('details', () => {
  it('checks NHS numbers with the modulus 11 check digit', () => {
    expect(validNhsNumber('943 476 5919')).toBe(true)
    expect(validNhsNumber('9434765918')).toBe(false)
    expect(validNhsNumber('12345')).toBe(false)
    expect(formatNhsNumber('9434765919')).toBe('943 476 5919')
  })
  it('sanitises details and the reply log', () => {
    expect(sanitiseDetails({ name: 'A\nB', dob: '2026-02-30', nhsNumber: 5 })).toMatchObject({ name: 'A B', dob: '', nhsNumber: '' })
    const log = sanitiseLog([{ id: 'labcde', date: '2026-12-01', kind: 'checkin', how: 'text', note: 'ok' }, { id: 'bad', date: '2026-12-01', kind: 'checkin', how: 'text' }, { id: 'lzzzzz', date: '2026-13-01', kind: 'checkin', how: 'text' }, { id: 'lyyyyy', date: '2026-12-01', kind: 'hack', how: 'text' }])
    expect(log).toHaveLength(1)
  })
})

describe('messages', () => {
  it('builds the identity block from filled fields only', () => {
    expect(idBlock(d, '2026-06-02')).toBe('Name: Jane Smith\nDate of birth: 14 March 1958\nNHS number: 943 476 5919\nHospital number: RX123456\nSpecialty or clinic: Orthopaedics\nReferred on: 2 June 2026')
    expect(idBlock(emptyDetails())).toBe('')
  })
  it('writes each check-in reply', () => {
    const need = checkinMessage('need', d, x)
    expect(need.subject).toBe('Yes, I still need my treatment (Orthopaedics)')
    expect(need.body).toContain('confirm that I still need my hospital treatment')
    expect(need.body).toContain('I can come in at short notice')
    expect(need.body).toContain('Support I need: Polish interpreter.')
    expect(need.body).toContain('You can contact me on 07700 900123.')
    expect(need.body.trim().endsWith('Jane Smith')).toBe(true)
    expect(checkinMessage('changed', d, x, { changes: 'pain at night' }).body).toContain('has changed while I have been waiting: pain at night')
    expect(checkinMessage('noneed', d, x, { reason: 'elsewhere' }).body).toContain('already had this treatment elsewhere')
    expect(checkinMessage('noneed', d, x, { reason: 'elsewhere' }).body).not.toContain('short notice')
    expect(checkinMessage('removed', d, x).body).toContain('original referral date still applies')
    expect(checkinMessage('unsure', d, x).body).toContain('keep me on the waiting list for now')
    expect(checkinMessage('contact', emptyDetails(), x).body).toContain('[your name]')
  })
  it('writes the move request and ICB escalation', () => {
    const m = moveRequest(d, x, { weeks: 28, travel: '100', independent: true, transport: '' })
    expect(m.body).toContain('referred on 2 June 2026 and have now been waiting 28 weeks')
    expect(m.body).toContain('up to 100 miles')
    expect(m.body).toContain('independent (private) hospital')
    const i = icbEscalation(d, x, { weeks: 30, travel: 'any', independent: false, transport: 'no car', askedOn: '2026-12-01', hospitalName: 'Riverside' })
    expect(i.body).toContain('On 1 December 2026 I asked Riverside')
    expect(i.body).toContain('anywhere in England')
    expect(i.body).toContain('Travel or transport needs: no car.')
  })
  it('makes safe mailto links', () => {
    const m = checkinMessage('need', d, x)
    expect(mailto('wl@example.nhs.uk', m)).toMatch(/^mailto:wl@example\.nhs\.uk\?subject=Yes%2C%20I/)
    expect(mailto('bad address?cc=x@y.com', m)).toMatch(/^mailto:\?subject=/)
    expect(mailto('a@b.co', { subject: 's', body: 'x'.repeat(3000) })).toBe('')
  })
})

describe('scam check', () => {
  it('flags payment, codes, look-alike links and pressure', () => {
    const r = checkMessage('NHS: You will be removed from the waiting list today unless you pay a £2.99 admin fee at nhs-waitinglist-verify.com within 24 hours')
    expect(r.verdict).toBe('warning')
    expect(r.signs.map((s) => s.title)).toEqual(expect.arrayContaining(['Asks for money or bank details', 'Look-alike web address (nhs-waitinglist-verify.com)', 'Pressure to act fast', 'Threat about losing your place']))
  })
  it('treats NHS links as information only, and email addresses as not links', () => {
    const r = checkMessage('Riverside Hospital: please confirm if you still need your appointment at https://drdoctor.thirdparty.nhs.uk/abc or email wl@riverside.nhs.uk')
    expect(r.verdict).toBe('none')
    expect(r.links).toEqual(['drdoctor.thirdparty.nhs.uk'])
  })
  it('asks to check non-NHS and shortened links without calling them scams', () => {
    expect(checkMessage('Confirm here: bit.ly/abc123').signs[0].title).toBe('Shortened link (bit.ly)')
    expect(checkMessage('Book at www.patientbookings.co.uk').verdict).toBe('check')
    expect(checkMessage('Your appointment is at 8.30am in Ward 2.').links).toEqual([])
  })
})

describe('appointment calendar file', () => {
  it('writes timed events in UK time with reminders, and all-day events', () => {
    const ics = buildEventsIcs([
      { date: '2027-02-01', time: '07:15', title: 'Operation or admission', location: 'Ward 22, Riverside', body: 'From your letter', minutes: 240 },
      { date: '2027-03-04', time: '', title: 'Scan', location: '', body: 'x', minutes: 60 },
    ], new Date(Date.UTC(2026, 11, 16, 9)), 'seed')
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/London')
    expect(ics).toContain('DTSTART;TZID=Europe/London:20270201T071500\r\nDTEND;TZID=Europe/London:20270201T111500')
    expect(ics).toContain('LOCATION:Ward 22\\, Riverside')
    expect(ics).toContain('TRIGGER:-P1D')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270304\r\nDTEND;VALUE=DATE:20270305')
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })
  it('never runs an event past midnight', () => {
    expect(buildEventsIcs([{ date: '2027-02-01', time: '23:30', title: 't', location: '', body: '', minutes: 240 }], new Date(), 's')).toContain('DTEND;TZID=Europe/London:20270201T235900')
  })
})

describe('storage of personal details', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } }
  it('does not save details unless the patient asks', () => {
    const st = mem()
    saveState({ ...emptyState(), details: d }, st)
    expect(st.m.get(STORAGE_KEY)).not.toContain('Jane')
    saveState({ ...emptyState(), details: d, rememberDetails: true }, st)
    expect(loadState(st).details.name).toBe('Jane Smith')
  })
  it('keeps the reply log and move preferences', () => {
    const st = mem()
    saveState({ ...emptyState(), log: [{ id: 'labcdef', date: '2026-12-01', kind: 'move', how: 'email', note: '' }], move: { travel: 'any', independent: false, transport: 'bus' } }, st)
    const s = loadState(st)
    expect(s.log).toHaveLength(1)
    expect(s.move).toEqual({ travel: 'any', independent: false, transport: 'bus' })
  })
})

describe('hospital setup', () => {
  it('accepts a waiting list email and ICB, and rejects bad ones', () => {
    const h = sanitiseHospital({ name: 'X', contacts: [], waitingListEmail: 'WL@Example.nhs.uk', icb: { name: 'NHS Y ICB', email: 'no', url: 'http://insecure' } })
    expect(h).toMatchObject({ waitingListEmail: 'wl@example.nhs.uk', icb: { name: 'NHS Y ICB', email: undefined, url: undefined } })
    expect(sanitiseHospital({ name: 'X', waitingListEmail: 'a@b' })?.waitingListEmail).toBeUndefined()
  })
})
