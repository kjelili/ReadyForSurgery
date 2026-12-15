import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { contrastWithWhite, httpsUrl, leafletsFor, loadHospital, phone, sanitiseHospital, telHref } from './hospital'
import { forSpeech } from './speech'

const example = JSON.parse(readFileSync(new URL('../../public/hospital.example.json', import.meta.url), 'utf8'))

describe('hospital config', () => {
  it('accepts the shipped example in full', () => {
    const h = sanitiseHospital(example)!
    expect(h.name).toBe('Example Hospitals NHS Foundation Trust')
    expect(h.colour).toBe('#005eb8')
    expect(h.logo).toBe('/hospital-logo.svg')
    expect(h.contacts).toHaveLength(2)
    expect(h.prehab).toHaveLength(2)
    expect(h.leaflets).toHaveLength(3)
    expect(h.procedures).toContain('other') // "Other" is always offered
  })
  it('needs a name', () => {
    expect(sanitiseHospital({ contacts: [] })).toBeNull()
    expect(sanitiseHospital(null)).toBeNull()
    expect(sanitiseHospital([])).toBeNull()
  })
  it('rejects unsafe links, logos and colours', () => {
    const h = sanitiseHospital({
      name: 'X', logo: 'https://evil.example/logo.svg', colour: '#ffff00',
      contacts: [{ label: 'A', url: 'javascript:alert(1)' }, { label: 'B', url: 'http://plain.example' }, { label: 'C', phone: 'call me' }, { label: 'D', phone: '0191 000 0000' }],
      leaflets: [{ title: 'L', url: 'https://user:pw@x.example/a.pdf' }, { title: 'M', url: 'https://ok.example/a.pdf', procedures: ['joint', 'brain'] }],
      procedures: ['brain'],
    })!
    expect(h.logo).toBeUndefined()
    expect(h.colour).toBeUndefined() // yellow fails contrast with white
    expect(h.contacts.map((c) => c.label)).toEqual(['D'])
    expect(h.leaflets).toEqual([{ title: 'M', url: 'https://ok.example/a.pdf', procedures: ['joint'] }])
    expect(h.procedures).toBeUndefined()
    expect(sanitiseHospital({ name: 'X', logo: '/../../etc/passwd.png' })!.logo).toBeUndefined()
  })
  it('caps lengths and counts', () => {
    const h = sanitiseHospital({ name: 'N'.repeat(500), contacts: Array.from({ length: 20 }, (_, i) => ({ label: `C${i}`, phone: '01234 567890' })) })!
    expect(h.name).toHaveLength(120)
    expect(h.contacts).toHaveLength(8)
  })
  it('filters leaflets by operation', () => {
    const h = sanitiseHospital(example)!
    expect(leafletsFor(h, 'joint').map((l) => l.title)).toEqual(['Your hip or knee replacement', 'Coming into hospital'])
    expect(leafletsFor(h, null).map((l) => l.title)).toEqual(['Coming into hospital'])
  })
  it('validates helpers', () => {
    expect(httpsUrl('https://a.example/x')).toBe('https://a.example/x')
    expect(httpsUrl('ftp://a.example')).toBeUndefined()
    expect(phone('+44 (0)191 000-0000')).toBe('+44 (0)191 000-0000')
    expect(telHref('+44 (0)191 000-0000')).toBe('tel:+4401910000000')
    expect(contrastWithWhite('#000000')).toBeCloseTo(21, 0)
    expect(contrastWithWhite('#005eb8')).toBeGreaterThan(4.5)
  })
  it('loads safely from the network', async () => {
    const ok = (body: unknown, type = 'application/json') => async () => new Response(JSON.stringify(body), { headers: { 'content-type': type } })
    expect((await loadHospital(ok(example) as typeof fetch))?.name).toBe(example.name)
    expect(await loadHospital(ok('<html>', 'text/html') as typeof fetch)).toBeNull()
    expect(await loadHospital((async () => new Response('nope', { status: 404 })) as typeof fetch)).toBeNull()
    expect(await loadHospital((async () => { throw new Error('offline') }) as typeof fetch)).toBeNull()
  })
})

describe('read aloud text', () => {
  it('expands abbreviations voices misread', () => {
    expect(forSpeech('Call 999 or go to A&E. Ask your GP or NHS 111.')).toBe('Call 9 9 9 or go to A and E. Ask your G P or N H S 1 1 1.')
  })
})
