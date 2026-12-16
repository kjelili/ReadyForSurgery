import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CONTENT, GENERAL, GENERAL_CHECK, GENERAL_QS, PROCEDURES, SAFETY_EASY, SOURCES, procedureById, type Tip } from './data/content'
import { leafletsFor, loadHospital, telHref, type Hospital } from './lib/hospital'
import { speak, speechSupported, stopSpeaking } from './lib/speech'
import { waitReminders } from './lib/wait'
import { YourWait } from './views/YourWait'
import { MyCard } from './views/MyCard'
import { CheckIn } from './views/CheckIn'
import { LetterDecoder } from './views/LetterDecoder'
import { MoveHospital } from './views/MoveHospital'
import { Icon } from './Icon'
import { buildIcs, planReminders } from './lib/ics'
import { daysUntil, emptyState, formatDate, loadState, localDate, newId, saveState, type State } from './lib/storage'
import { AccessibilityStatement, Privacy } from './pages'

type Route = 'home' | 'privacy' | 'accessibility' | 'checkin' | 'letter' | 'move'
const ROUTES: Route[] = ['privacy', 'accessibility', 'checkin', 'letter', 'move']
const routeFromHash = (): Route => (ROUTES as string[]).includes(location.hash.slice(1)) ? (location.hash.slice(1) as Route) : 'home'
const NAV: [Route, string, string][] = [['home', 'Prepare', 'Prepare'], ['checkin', 'Still waiting?', 'Still waiting?'], ['letter', 'Read a letter', 'Read a letter'], ['move', 'Move hospital', 'Move hospital']]

function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function App() {
  const [s, setS] = useState<State>(() => loadState())
  const [route, setRoute] = useState<Route>(routeFromHash)
  const [tab, setTab] = useState<'gen' | 'proc'>(() => (s.proc ? 'proc' : 'gen'))
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const dlg = useRef<HTMLDialogElement>(null)
  const guideRef = useRef<HTMLElement>(null)
  const proc = procedureById(s.proc)
  const today = localDate()

  useEffect(() => { saveState(s) }, [s])
  useEffect(() => { document.documentElement.dataset.size = s.largeText ? 'large' : 'normal' }, [s.largeText])
  const [hospital, setHospital] = useState<Hospital | null>(null)
  const [speaking, setSpeaking] = useState<string | null>(null)
  const canSpeak = speechSupported()
  useEffect(() => { loadHospital().then(setHospital) }, [])
  useEffect(() => {
    if (!hospital?.colour) return
    const r = document.documentElement.style
    r.setProperty('--brand', hospital.colour); r.setProperty('--brand-2', hospital.colour)
  }, [hospital])
  useEffect(() => () => stopSpeaking(), [])
  const listen = (id: string, text: string) => {
    if (speaking === id) { stopSpeaking(); setSpeaking(null); return }
    if (speak(text, () => setSpeaking((cur) => (cur === id ? null : cur)))) setSpeaking(id)
  }
  const listenProps = { canSpeak, speaking, listen, easy: s.easyRead }
  const offered = hospital?.procedures ? PROCEDURES.filter((p) => hospital.procedures!.includes(p.id)) : PROCEDURES
  useEffect(() => {
    const on = () => {
      const n = routeFromHash()
      setRoute((prev) => { if (n !== prev) window.scrollTo(0, 0); return n })
      // In-page links such as #refDate: show and focus that field once the page has rendered.
      if (n === 'home' && location.hash.length > 1) requestAnimationFrame(() => { const el = document.getElementById(location.hash.slice(1)); if (el) { el.scrollIntoView({ block: 'center' }); el.focus() } })
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 4000); return () => clearTimeout(t) } }, [toast])

  const toggle = (key: 'done' | 'qsel', id: string) => setS((p) => {
    const m = { ...p[key] }
    if (m[id]) delete m[id]; else m[id] = true
    return { ...p, [key]: m }
  })

  const checks = [...GENERAL_CHECK, ...(proc?.check ?? []), ...s.customChecks.map((c) => ({ id: c.id, t: c.t, w: 'Mine' as const, custom: true }))]
  const doneCount = checks.filter((c) => s.done[c.id]).length
  const qs = [...GENERAL_QS, ...(proc?.qs ?? []), ...s.customQs.map((q) => ({ ...q, custom: true }))]
  const days = s.surgeryDate ? daysUntil(s.surgeryDate) : null
  const reminders = [...planReminders(today, s.surgeryDate, proc?.n ?? null), ...waitReminders(s.referralDate, today, s.surgeryDate)].sort((a, b) => a.date.localeCompare(b.date))

  function pick(id: string) {
    setS((p) => ({ ...p, proc: id }))
    setTab('proc')
    requestAnimationFrame(() => guideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  function addCustom(e: FormEvent<HTMLFormElement>, kind: 'customChecks' | 'customQs') {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('t') as HTMLInputElement
    const t = input.value.trim()
    if (!t) return
    if (s[kind].length >= 50) { setToast('You can add up to 50 of your own items.'); return }
    const id = newId(kind === 'customChecks' ? 'm' : 'u')
    setS((p) => ({ ...p, [kind]: [...p[kind], { id, t }], ...(kind === 'customQs' ? { qsel: { ...p.qsel, [id]: true as const } } : {}) }))
    input.value = ''
  }
  function removeCustom(kind: 'customChecks' | 'customQs', id: string) {
    setS((p) => {
      const done = { ...p.done }; const qsel = { ...p.qsel }
      delete done[id]; delete qsel[id]
      return { ...p, [kind]: p[kind].filter((c) => c.id !== id), done, qsel }
    })
  }
  async function pdf() {
    setBusy(true)
    try {
      const { buildPlan } = await import('./lib/pdf')
      download(`my-surgery-preparation-${today}.pdf`, buildPlan(s, new Date(), hospital).output('blob'))
      setToast('Your plan has been downloaded.')
    } catch { setToast("Sorry, the PDF couldn't be created. Please try again.") } finally { setBusy(false) }
  }
  async function cardPdf() {
    setBusy(true)
    try {
      const { buildCard } = await import('./lib/cardPdf')
      download(`my-hospital-card-${today}.pdf`, buildCard(s, new Date(), hospital).output('blob'))
      setToast('Your hospital card has been downloaded. Print it and take it with you.')
    } catch { setToast("Sorry, the PDF couldn't be created. Please try again.") } finally { setBusy(false) }
  }
  function ics() {
    const text = buildIcs(reminders, new Date(), Math.random().toString(36).slice(2, 10))
    download('surgery-preparation-reminders.ics', new Blob([text], { type: 'text/calendar;charset=utf-8' }))
    setToast('Calendar file downloaded. Open it to add the reminders to your calendar.')
  }

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="wrap tools">
          <a className="logo" href="#"><span className="mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="m6 12.5 4 4 8-9" stroke="#fff" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></span>ReadyForSurgery</a>
          <button type="button" className="size" aria-pressed={s.largeText} onClick={() => setS((p) => ({ ...p, largeText: !p.largeText }))}>
            <span aria-hidden="true">A<span className="big">A</span></span> {s.largeText ? 'Smaller text' : 'Larger text'}
          </button>
          <button type="button" className="size" aria-pressed={s.easyRead} onClick={() => setS((p) => ({ ...p, easyRead: !p.easyRead }))}>
            {s.easyRead ? 'Standard wording' : 'Easy read'}
          </button>
        </div>
      </header>
      {hospital && (
        <div className="provider"><div className="wrap">
          {hospital.logo && <img src={hospital.logo} alt="" height={32} />}
          <span>Information for patients of <strong>{hospital.name}</strong></span>
        </div></div>
      )}

      <nav className="nav" aria-label="Main">
        <div className="wrap">
          {NAV.map(([r, label]) => <a key={r} href={r === 'home' ? '#' : `#${r}`} aria-current={route === r ? 'page' : undefined}>{label}</a>)}
        </div>
      </nav>

      {route === 'privacy' ? <Privacy /> : route === 'accessibility' ? <AccessibilityStatement />
        : route === 'checkin' ? <CheckIn s={s} today={today} hospital={hospital} set={setS} toast={setToast} />
        : route === 'letter' ? <LetterDecoder s={s} today={today} set={setS} toast={setToast} />
        : route === 'move' ? <MoveHospital s={s} today={today} hospital={hospital} set={setS} toast={setToast} /> : (
        <>
          <section className="hero">
            <div className="wrap">
              <h1>Waiting for an operation? Use the time to get ready.</h1>
              <p>People who prepare for surgery tend to have fewer complications and recover faster. Choose your operation for simple steps, a checklist, questions for your surgeon and calendar reminders.</p>
              <p>No sign-up. Nothing you enter leaves this device.</p>
            </div>
          </section>

          <main id="main" className="wrap" tabIndex={-1}>
            <section className="safety" aria-labelledby="h-safe">
              <div className="sec-top">
                <h2 id="h-safe"><Icon name="alert" /> Read this first</h2>
                <ListenButton id="safety" label="Read this first" text={(s.easyRead ? SAFETY_EASY : SAFETY_FULL).join(' ')} {...listenProps} />
              </div>
              {s.easyRead ? (
                <ul className="easy">{SAFETY_EASY.map((t) => <li key={t}>{t}</li>)}</ul>
              ) : (
                <ul>
                  <li>This is general information. It doesn't replace advice from your own doctors. <strong>Always follow your hospital's instructions</strong>, especially about eating, drinking and medicines before your operation.</li>
                  <li><strong>Don't stop or change any medicine</strong> unless your doctor, nurse or pharmacist tells you to.</li>
                  <li>If your symptoms get worse while you wait, contact your GP or hospital team, or get help from <a href="https://111.nhs.uk/" rel="noopener noreferrer" target="_blank">NHS 111</a> (call 111). In an emergency, call <strong>999</strong>.</li>
                </ul>
              )}
            </section>

            <section className="card" aria-labelledby="h-proc">
              <h2 id="h-proc"><span className="step">1</span> Which operation are you waiting for?</h2>
              <p className="sub">Not listed? Choose "Other planned surgery". The general advice applies to almost everyone.</p>
              <div className="procs" role="group" aria-labelledby="h-proc">
                {offered.map((p) => (
                  <button key={p.id} type="button" aria-pressed={s.proc === p.id} onClick={() => pick(p.id)}>
                    <strong>{p.n}</strong><span>{p.s}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="card" aria-labelledby="h-guide" ref={guideRef}>
              <h2 id="h-guide"><span className="step">2</span> What to do while you wait</h2>
              <p className="sub">{proc ? `Showing advice for: ${proc.n}.` : 'Choose your operation above to see extra advice for it.'}</p>
              <div className="tabs" role="tablist" aria-label="Guidance">
                {(['gen', 'proc'] as const).map((k) => (
                  <button key={k} role="tab" id={`tab-${k}`} aria-controls={`pan-${k}`} aria-selected={tab === k} tabIndex={tab === k ? 0 : -1}
                    onClick={() => setTab(k)}
                    onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = k === 'gen' ? 'proc' : 'gen'; setTab(n); document.getElementById(`tab-${n}`)?.focus() } }}>
                    {k === 'gen' ? 'For everyone' : proc ? `For ${proc.n.toLowerCase()}` : 'For your operation'}
                  </button>
                ))}
              </div>
              <div role="tabpanel" id="pan-gen" aria-labelledby="tab-gen" hidden={tab !== 'gen'}><Tips tips={GENERAL} {...listenProps} /></div>
              <div role="tabpanel" id="pan-proc" aria-labelledby="tab-proc" hidden={tab !== 'proc'}>
                {proc ? <Tips tips={proc.tips} {...listenProps} /> : <p className="sub">Choose your operation in step 1.</p>}
              </div>
            </section>

            {hospital && <HospitalCard h={hospital} proc={s.proc} easy={s.easyRead} />}

            <section className="card" aria-labelledby="h-check">
              <h2 id="h-check"><span className="step">3</span> My checklist</h2>
              <div className="meter"><span>{doneCount} of {checks.length} done</span><div className="bar" role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={checks.length} aria-valuenow={doneCount}><span style={{ width: `${checks.length ? (doneCount / checks.length) * 100 : 0}%` }} /></div></div>
              <ul className="list">
                {checks.map((c) => (
                  <li key={c.id} className={s.done[c.id] ? 'is-done' : ''}>
                    <input type="checkbox" id={`ck-${c.id}`} checked={!!s.done[c.id]} onChange={() => toggle('done', c.id)} />
                    <label htmlFor={`ck-${c.id}`}>{c.t} <span className="when">{c.w}</span></label>
                    {'custom' in c && <button type="button" className="rm" onClick={() => removeCustom('customChecks', c.id)} aria-label={`Remove: ${c.t}`}>Remove</button>}
                  </li>
                ))}
              </ul>
              <form className="addrow" onSubmit={(e) => addCustom(e, 'customChecks')}>
                <label htmlFor="addCheck" className="vh">Add your own checklist item</label>
                <input id="addCheck" name="t" maxLength={140} placeholder="Add your own, e.g. ask a neighbour to feed the cat" autoComplete="off" />
                <button className="btn secondary" type="submit">Add</button>
              </form>
            </section>

            <section className="card" aria-labelledby="h-qs">
              <h2 id="h-qs"><span className="step">4</span> Questions to ask your surgeon</h2>
              <p className="sub">Tick the ones you want to ask. They go into your printable plan with space for notes.</p>
              <ul className="bran" aria-label="Four key questions">
                <li><b>B</b>What are the <strong>benefits</strong>?</li><li><b>R</b>What are the <strong>risks</strong>?</li>
                <li><b>A</b>What are the <strong>alternatives</strong>?</li><li><b>N</b>What if I do <strong>nothing</strong>?</li>
              </ul>
              <ul className="list">
                {qs.map((q) => (
                  <li key={q.id}>
                    <input type="checkbox" id={`q-${q.id}`} checked={!!s.qsel[q.id]} onChange={() => toggle('qsel', q.id)} />
                    <label htmlFor={`q-${q.id}`}>{q.t}</label>
                    {'custom' in q && <button type="button" className="rm" onClick={() => removeCustom('customQs', q.id)} aria-label={`Remove: ${q.t}`}>Remove</button>}
                  </li>
                ))}
              </ul>
              <form className="addrow" onSubmit={(e) => addCustom(e, 'customQs')}>
                <label htmlFor="addQ" className="vh">Add your own question</label>
                <input id="addQ" name="t" maxLength={200} placeholder="Add your own question" autoComplete="off" />
                <button className="btn secondary" type="submit">Add</button>
              </form>
            </section>

            <YourWait referral={s.referralDate} today={today} shortNotice={s.shortNotice} easy={s.easyRead}
              onReferral={(d) => setS((p) => ({ ...p, referralDate: d }))} onShortNotice={(v) => setS((p) => ({ ...p, shortNotice: v }))} />

            <MyCard card={s.card} easy={s.easyRead} busy={busy} onChange={(card) => setS((p) => ({ ...p, card }))} onPdf={cardPdf} />

            <section className="card" aria-labelledby="h-plan">
              <h2 id="h-plan"><span className="step">7</span> Reminders and your plan</h2>
              <div className="plan">
                <div>
                  <label className="f" htmlFor="sDate">Operation date, if you know it (optional)</label>
                  <input id="sDate" type="date" min={today} value={s.surgeryDate} onChange={(e) => setS((p) => ({ ...p, surgeryDate: e.target.value }))} aria-describedby="sDateHelp" />
                  <p id="sDateHelp" className="hint">Only kept on this device. It's used to time your reminders.</p>
                  {days !== null && days >= 0 && <p className="countdown"><strong>{days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'} to go`}</strong> · {formatDate(s.surgeryDate)}</p>}
                </div>
                <div>
                  <h3>Your reminders ({reminders.length})</h3>
                  <ul className="rem">
                    {reminders.slice(0, 4).map((r) => <li key={r.date + r.title}><span>{new Date(r.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>{r.title.replace('ReadyForSurgery: ', '')}</li>)}
                    {reminders.length > 4 && <li className="more">and {reminders.length - 4} more</li>}
                  </ul>
                </div>
              </div>
              <div className="actions">
                <button type="button" className="btn" onClick={ics}><Icon name="calendar" size={20} /> Add reminders to my calendar</button>
                <button type="button" className="btn" onClick={pdf} disabled={busy}><Icon name="doc" size={20} /> {busy ? 'Creating PDF…' : 'Download my plan (PDF)'}</button>
                <button type="button" className="btn secondary" onClick={() => dlg.current?.showModal()}>Clear everything</button>
              </div>
              <p className="hint">The calendar file works with Google Calendar, Outlook and Apple Calendar.</p>
            </section>

            <section className="card" aria-labelledby="h-src">
              <h2 id="h-src">Where this advice comes from</h2>
              <ul className="src">
                {Object.values(SOURCES).map((x) => <li key={x.url}><a href={x.url} rel="noopener noreferrer" target="_blank">{x.name}</a> – {x.org}</li>)}
              </ul>
            </section>
          </main>
        </>
      )}

      <footer>
        <div className="wrap">
          <p>ReadyForSurgery is an independent information tool. It is not a medical device, doesn't give personal medical advice, and is not affiliated with or endorsed by the NHS.</p>
          <p>Content version {CONTENT.version}, last reviewed {formatDate(CONTENT.reviewed)}{CONTENT.reviewer ? `, clinically reviewed by ${CONTENT.reviewer}` : ''}. <a href="#privacy">Privacy</a> · <a href="#accessibility">Accessibility statement</a></p>
        </div>
      </footer>

      <dialog ref={dlg} aria-labelledby="dlg-h" className="dlg">
        <h2 id="dlg-h">Clear everything?</h2>
        <p>This removes your ticks, your own items, your operation, your dates, your hospital card, your details for messages and your record of replies from this device.</p>
        <div className="actions">
          <button type="button" className="btn danger" onClick={() => { setS(emptyState()); setTab('gen'); dlg.current?.close(); setToast('Everything has been cleared.') }}>Clear everything</button>
          <button type="button" className="btn secondary" onClick={() => dlg.current?.close()}>Cancel</button>
        </div>
      </dialog>
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </>
  )
}

type ListenProps = { canSpeak: boolean; speaking: string | null; listen: (id: string, text: string) => void; easy: boolean }

const SAFETY_FULL = [
  "This is general information. It doesn't replace advice from your own doctors. Always follow your hospital's instructions, especially about eating, drinking and medicines before your operation.",
  "Don't stop or change any medicine unless your doctor, nurse or pharmacist tells you to.",
  'If your symptoms get worse while you wait, contact your GP or hospital team, or get help from NHS 111. In an emergency, call 999.',
]

function ListenButton({ id, label, text, canSpeak, speaking, listen }: ListenProps & { id: string; label: string; text: string }) {
  if (!canSpeak) return null
  const on = speaking === id
  return (
    <button type="button" className="listen" aria-pressed={on} onClick={() => listen(id, text)} aria-label={on ? `Stop reading: ${label}` : `Listen: ${label}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {on ? <rect x="6" y="6" width="12" height="12" rx="1" /> : <><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" /></>}
      </svg>
      <span>{on ? 'Stop' : 'Listen'}</span>
    </button>
  )
}

function Tips({ tips, ...lp }: ListenProps & { tips: Tip[] }) {
  return (
    <ul className="tips">
      {tips.map((t, i) => {
        const body = lp.easy ? t.e : t.d
        return (
          <li key={t.t + i}>
            <span className="ic"><Icon name={t.ic} /></span>
            <div>
              <div className="tip-top"><strong>{t.t}</strong><ListenButton id={`tip-${t.t}-${i}`} label={t.t} text={`${t.t}. ${body}`} {...lp} /></div>
              <p className={lp.easy ? 'easy' : undefined}>{body}</p>
              {!lp.easy && <p className="srcline">Source: {t.src.map((id) => SOURCES[id].org).filter((v, j, a) => a.indexOf(v) === j).join('; ')}</p>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function HospitalCard({ h, proc, easy }: { h: Hospital; proc: string | null; easy: boolean }) {
  const leaflets = leafletsFor(h, proc)
  return (
    <section className="card hosp" aria-labelledby="h-hosp">
      <h2 id="h-hosp">{easy ? `Help from ${h.name}` : `From your hospital: ${h.name}`}</h2>
      {h.note && <p>{h.note}</p>}
      {h.contacts.length > 0 && (
        <>
          <h3>{easy ? 'Who to call' : 'Contacts'}</h3>
          <ul className="contacts">
            {h.contacts.map((c) => (
              <li key={c.label}>
                <strong>{c.label}</strong>
                {c.phone && <a href={telHref(c.phone)}>{c.phone}</a>}
                {c.url && <a href={c.url} rel="noopener noreferrer" target="_blank">Website</a>}
                {c.hours && <span className="hours">{c.hours}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {h.prehab.length > 0 && (
        <>
          <h3>{easy ? 'Classes to help you get ready' : 'Prehab and surgery school'}</h3>
          <ul className="svc">
            {h.prehab.map((p) => (
              <li key={p.name}>
                <strong>{p.name}</strong>
                {p.description && <p>{p.description}</p>}
                <p className="links">{p.phone && <a href={telHref(p.phone)}>{p.phone}</a>}{p.url && <a href={p.url} rel="noopener noreferrer" target="_blank">More information</a>}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {leaflets.length > 0 && (
        <>
          <h3>{easy ? 'Leaflets to read' : 'Patient leaflets'}</h3>
          <ul className="src">{leaflets.map((l) => <li key={l.url}><a href={l.url} rel="noopener noreferrer" target="_blank">{l.title}</a></li>)}</ul>
        </>
      )}
    </section>
  )
}
