import { useState } from 'react'
import { buildEventsIcs } from '../lib/ics'
import { decodeLetter, KIND_TITLE, type EventKind, type LetterEvent, type LetterResult } from '../lib/letter'
import { formatNhsNumber } from '../lib/details'
import type { State } from '../lib/storage'
import { download, fmtDate } from '../lib/util'

interface Props { s: State; today: string; set: (fn: (s: State) => State) => void; toast: (m: string) => void }
const SELECTABLE: EventKind[] = ['operation', 'preop', 'test', 'appointment', 'other']
const telHref = (p: string) => `tel:${p.replace(/[^0-9+]/g, '')}`

export function LetterDecoder({ s, today, set, toast }: Props) {
  const easy = s.easyRead
  const [text, setText] = useState('')
  const [res, setRes] = useState<LetterResult | null>(null)
  const [events, setEvents] = useState<LetterEvent[]>([])
  const upd = (id: string, patch: Partial<LetterEvent>) => setEvents((ev) => ev.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  const chosen = events.filter((e) => e.include)
  const op = events.find((e) => e.kind === 'operation' && e.date >= today)
  const ref = events.find((e) => e.kind === 'referral' && e.date <= today)

  function read() {
    const r = decodeLetter(text, today)
    setRes(r)
    setEvents(r.events.filter((e) => e.kind !== 'dob'))
    toast(r.events.length ? 'Letter read. Check each date below against your letter.' : 'No dates found. Check the text was pasted in full.')
  }
  function ics() {
    const body = (e: LetterEvent) => `From your hospital letter: "${e.source}". Always check the time and place on the letter itself.`
    const file = buildEventsIcs(chosen.map((e) => ({ date: e.date, time: e.time, title: e.title, location: e.location, body: body(e), minutes: e.kind === 'operation' ? 240 : 60 })), new Date(), Math.random().toString(36).slice(2, 10))
    download('hospital-appointments.ics', new Blob([file], { type: 'text/calendar;charset=utf-8' }))
    toast(`Calendar file downloaded with ${chosen.length} appointment${chosen.length === 1 ? '' : 's'}. Open it to add ${chosen.length === 1 ? 'it' : 'them'} to your calendar.`)
  }
  function useDetails() {
    if (!res) return
    const r = res.refs
    set((p) => ({ ...p, details: {
      ...p.details,
      hospitalNumber: p.details.hospitalNumber || r.hospitalNumber || '',
      nhsNumber: p.details.nhsNumber || (r.nhsNumber && r.nhsNumberValid ? formatNhsNumber(r.nhsNumber) : ''),
      specialty: p.details.specialty || r.specialty || '',
      consultant: p.details.consultant || r.consultant || '',
      hospital: p.details.hospital || r.hospital || '',
    } }))
    toast('Saved to your details for messages to the hospital.')
  }
  const refRows = res ? ([
    ['Hospital number', res.refs.hospitalNumber], ['NHS number', res.refs.nhsNumber ? `${formatNhsNumber(res.refs.nhsNumber)}${res.refs.nhsNumberValid ? '' : ' (check this: it doesn\'t look valid)'}` : undefined],
    ['Specialty', res.refs.specialty], ['Consultant', res.refs.consultant], ['Hospital', res.refs.hospital],
  ] as const).filter((r) => r[1]) : []

  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <section className="panel" aria-labelledby="h-lt">
        <h1 id="h-lt" className="h1">{easy ? 'Understand your hospital letter' : 'Make sense of your hospital letter'}</h1>
        <p>{easy ? 'Copy the words from your letter and paste them here. We find the dates, times, places and phone numbers. Then you can add them to your calendar.' : 'Paste the text of a hospital letter, email or NHS App message. We pick out the dates, times, places, phone numbers and instructions, so you can add the appointments to your calendar.'}</p>
        <p className="hint">{easy ? 'Your letter stays on this device. It is not saved or sent.' : 'The text is read on this device only. It isn\'t saved or uploaded, and it\'s cleared when you leave the page.'} Got a paper letter? On most phones you can copy text from a photo: open the photo and press on the words.</p>
        <label className="f" htmlFor="letter">The text of your letter</label>
        <textarea id="letter" rows={8} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your letter here" />
        <div className="actions">
          <button type="button" className="btn" disabled={!text.trim()} onClick={read}>Read my letter</button>
          {text && <button type="button" className="btn ghost" onClick={() => { setText(''); setRes(null); setEvents([]) }}>Clear</button>}
        </div>
      </section>

      {res && (
        <>
          <section className="panel" aria-labelledby="h-ev">
            <h2 id="h-ev">{easy ? 'Dates we found' : 'Appointments and dates'}</h2>
            {events.length === 0 ? <p>No dates found. Check that you pasted the whole letter.</p> : (
              <>
                <p className="sub"><strong>{easy ? 'Check each one against your letter.' : 'Check every date and time against your letter.'}</strong> {easy ? 'Change anything that is wrong.' : 'You can change anything that\'s wrong, and untick dates you don\'t want in your calendar.'}</p>
                <ul className="evs">
                  {events.map((e, i) => (
                    <li key={e.id} className={`ev${e.include ? ' on' : ''}`}>
                      <label className="inl ev-inc"><input type="checkbox" checked={e.include} onChange={(x) => upd(e.id, { include: x.target.checked })} /> <span>Add to calendar</span></label>
                      <div className="card-grid ev-grid">
                        <div><label className="f" htmlFor={`k${i}`}>What</label>
                          <select id={`k${i}`} value={SELECTABLE.includes(e.kind) ? e.kind : 'other'} onChange={(x) => { const k = x.target.value as EventKind; upd(e.id, { kind: k, title: KIND_TITLE[k] }) }}>
                            {SELECTABLE.map((k) => <option key={k} value={k}>{KIND_TITLE[k]}</option>)}
                          </select>
                          {(e.kind === 'letter' || e.kind === 'referral') && <p className="hint">We think this is the {e.kind === 'letter' ? 'date of the letter' : 'date you were referred'}.</p>}
                        </div>
                        <div><label className="f" htmlFor={`d${i}`}>Date</label><input id={`d${i}`} type="date" value={e.date} onChange={(x) => x.target.value && upd(e.id, { date: x.target.value })} /></div>
                        <div><label className="f" htmlFor={`t${i}`}>Time</label><input id={`t${i}`} type="time" value={e.time} onChange={(x) => upd(e.id, { time: x.target.value })} /></div>
                        <div><label className="f" htmlFor={`l${i}`}>Where</label><input id={`l${i}`} value={e.location} maxLength={120} onChange={(x) => upd(e.id, { location: x.target.value })} /></div>
                      </div>
                      <p className="src-line"><span className="hint">From your letter:</span> “{e.source}”{e.date < today && <strong className="past"> This date has passed.</strong>}</p>
                    </li>
                  ))}
                </ul>
                <div className="actions">
                  <button type="button" className="btn" disabled={!chosen.length} onClick={ics}>Add {chosen.length || ''} to my calendar</button>
                  {op && s.surgeryDate !== op.date && <button type="button" className="btn secondary" onClick={() => { set((p) => ({ ...p, surgeryDate: op.date })); toast(`Operation date set to ${fmtDate(op.date)}. Your preparation plan has been updated.`) }}>Use {fmtDate(op.date)} as my operation date</button>}
                  {ref && !s.referralDate && <button type="button" className="btn secondary" onClick={() => { set((p) => ({ ...p, referralDate: ref.date })); toast(`Referral date set to ${fmtDate(ref.date)}.`) }}>Use {fmtDate(ref.date)} as my referral date</button>}
                </div>
                <p className="hint">Calendar reminders go off the day before and 2 hours before each appointment with a time.</p>
              </>
            )}
          </section>

          {res.instructions.length > 0 && (
            <section className="panel" aria-labelledby="h-ins">
              <h2 id="h-ins">{easy ? 'Things your letter asks you to do' : 'Instructions in your letter'}</h2>
              <p className="sub">{easy ? 'These are copied from your letter. Some may be missing, so read all of your letter. Do what it says. Ask the hospital if you are not sure.' : 'Copied word for word from your letter, so they\'re easy to find. This list may not include every instruction: read your whole letter, follow it exactly, and call the hospital if anything is unclear.'}</p>
              <ul className="ins">{res.instructions.map((t) => <li key={t}>{t}</li>)}</ul>
            </section>
          )}

          {(res.phones.length > 0 || refRows.length > 0) && (
            <section className="panel" aria-labelledby="h-con">
              <h2 id="h-con">{easy ? 'Phone numbers and your details' : 'Phone numbers and reference details'}</h2>
              {res.phones.length > 0 && <ul className="contacts">{res.phones.map((p) => <li key={p.number}><strong>{p.label}</strong> <a href={telHref(p.number)}>{p.number}</a></li>)}</ul>}
              {refRows.length > 0 && (
                <>
                  <dl className="refs">{refRows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                  <button type="button" className="btn secondary" onClick={useDetails}>Use these in my messages to the hospital</button>
                  <p className="hint">They fill in any empty boxes on the "Still waiting?" and "Move hospital" pages.</p>
                </>
              )}
            </section>
          )}
        </>
      )}
    </main>
  )
}
