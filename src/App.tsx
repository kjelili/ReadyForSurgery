import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CONTENT, GENERAL, GENERAL_CHECK, GENERAL_QS, PROCEDURES, SAFETY_EASY, SOURCES, procedureById, type Tip } from './data/content'
import { leafletsFor, loadHospital, telHref, type Hospital } from './lib/hospital'
import { speak, speechSupported, stopSpeaking } from './lib/speech'
import { addDays, eighteenWeekDate, waitReminders, waitStage, weeksWaited } from './lib/wait'
import { YourWait } from './views/YourWait'
import { MyCard } from './views/MyCard'
import { CheckIn } from './views/CheckIn'
import { LetterDecoder } from './views/LetterDecoder'
import { MoveHospital } from './views/MoveHospital'
import { Icon } from './Icon'
import { Explain } from './Explain'
import { weeklyFocus } from './lib/focus'
import { buildIcs, planReminders } from './lib/ics'
import { daysUntil, emptyState, formatDate, loadState, localDate, newId, saveState, type State } from './lib/storage'
import { AccessibilityStatement, Privacy } from './pages'

type Route = 'home' | 'prepare' | 'todo' | 'hospital' | 'more' | 'wait' | 'card' | 'checkin' | 'letter' | 'move' | 'privacy' | 'accessibility'
const ROUTES: Route[] = ['prepare', 'todo', 'hospital', 'more', 'wait', 'card', 'checkin', 'letter', 'move', 'privacy', 'accessibility']
const TITLE: Record<Route, string> = { home: 'Today', prepare: 'Prepare', todo: 'To do', hospital: 'Hospital', more: 'More', wait: 'Your dates', card: 'My hospital card', checkin: 'Still waiting?', letter: 'Read a letter', move: 'Move hospital', privacy: 'Privacy', accessibility: 'Accessibility' }
const TABS: [Route, string, string][] = [['home', 'Today', 'today'], ['prepare', 'Prepare', 'prepare'], ['todo', 'To do', 'todo'], ['hospital', 'Hospital', 'hospital'], ['more', 'More', 'more']]
const UNDER: Partial<Record<Route, Route>> = { wait: 'hospital', card: 'hospital', checkin: 'hospital', letter: 'hospital', move: 'hospital', privacy: 'more', accessibility: 'more' }
function parseHash(): { route: Route; focus: string } {
  const [r, f] = location.hash.slice(1).split('/')
  return { route: (ROUTES as string[]).includes(r) ? (r as Route) : 'home', focus: f ?? '' }
}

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
  const [route, setRoute] = useState<Route>(() => parseHash().route)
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
    const go = (first: boolean) => {
      const { route: n, focus } = parseHash()
      stopSpeaking(); setSpeaking(null)
      setRoute((prev) => { if (n !== prev && !first) window.scrollTo(0, 0); return n })
      requestAnimationFrame(() => {
        const el = focus ? document.getElementById(focus) : first ? null : document.getElementById('main')
        if (el) { if (focus) el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: !focus }) }
      })
    }
    const on = () => go(false)
    if (parseHash().focus) go(true)
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => { document.title = route === 'home' ? 'ReadyForMySurgery – get ready while you wait for your operation' : `${TITLE[route]} – ReadyForMySurgery` }, [route])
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
    } catch { setToast("The PDF couldn't be created. Try again.") } finally { setBusy(false) }
  }
  async function cardPdf() {
    setBusy(true)
    try {
      const { buildCard } = await import('./lib/cardPdf')
      download(`my-hospital-card-${today}.pdf`, buildCard(s, new Date(), hospital).output('blob'))
      setToast('Your hospital card has been downloaded. Print it and take it with you.')
    } catch { setToast("The PDF couldn't be created. Try again.") } finally { setBusy(false) }
  }
  function ics() {
    const text = buildIcs(reminders, new Date(), Math.random().toString(36).slice(2, 10))
    download('surgery-preparation-reminders.ics', new Blob([text], { type: 'text/calendar;charset=utf-8' }))
    setToast('Calendar file downloaded. Open it to add the reminders to your calendar.')
  }
  const sizeBtn = (cls: string) => (
    <button type="button" className={cls} aria-pressed={s.largeText} onClick={() => setS((p) => ({ ...p, largeText: !p.largeText }))}>
      <Icon name="text" size={20} /><span>{s.largeText ? 'Smaller text' : 'Larger text'}</span>
    </button>
  )
  const easyBtn = (cls: string) => (
    <button type="button" className={cls} aria-pressed={s.easyRead} onClick={() => setS((p) => ({ ...p, easyRead: !p.easyRead }))}>
      <Icon name="doc" size={20} /><span>{s.easyRead ? 'Standard wording' : 'Easy read'}</span>
    </button>
  )
  const section = UNDER[route] ?? route

  const safety = (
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
  )

  const remindersPanel = (
    <section className="panel" aria-labelledby="h-plan">
      <h2 id="h-plan">Your operation date and reminders</h2>
      <div className="plan">
        <div>
          <label className="f" htmlFor="sDate">Operation date, if you know it (optional)</label>
          <input id="sDate" type="date" min={today} value={s.surgeryDate} onChange={(e) => setS((p) => ({ ...p, surgeryDate: e.target.value }))} aria-describedby="sDateHelp" />
          <p id="sDateHelp" className="hint">Only kept on this device. It's used to time your reminders.</p>
          {days !== null && days >= 0 && <p className="countdown"><strong>{days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'} to go`}</strong>, {formatDate(s.surgeryDate)}</p>}
        </div>
        <div>
          <h3>Your reminders ({reminders.length})</h3>
          <ul className="rem">
            {reminders.slice(0, 4).map((r) => <li key={r.date + r.title}><span>{new Date(r.date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>{r.title.replace('ReadyForMySurgery: ', '')}</li>)}
            {reminders.length > 4 && <li className="more">and {reminders.length - 4} more</li>}
          </ul>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn" onClick={ics}><Icon name="calendar" size={20} /> Add reminders to my calendar</button>
        <button type="button" className="btn secondary" onClick={pdf} disabled={busy}><Icon name="doc" size={20} /> {busy ? 'Creating PDF…' : 'Download my plan (PDF)'}</button>
      </div>
      <p className="hint">The calendar file works with Google Calendar, Outlook and Apple Calendar.</p>
    </section>
  )

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <aside className="rail" aria-label="ReadyForMySurgery">
        <a className="brand" href="#"><img src="/logo.svg" width="38" height="38" alt="" /><span>ReadyFor<br />MySurgery</span></a>
        <nav aria-label="Main">
          {TABS.map(([r, label, ic]) => <a key={r} href={r === 'home' ? '#' : `#${r}`} aria-current={section === r ? 'page' : undefined}><Icon name={ic} size={22} /><span>{label}</span></a>)}
        </nav>
        <div className="rail-tools">{sizeBtn('chip')}{easyBtn('chip')}</div>
      </aside>

      <div className="frame">
        <header className="appbar">
          {UNDER[route] ? <a className="back" href={`#${UNDER[route]}`} aria-label={`Back to ${TITLE[UNDER[route]!]}`}><Icon name="arrowR" size={22} /></a>
            : <a className="appbar-brand" href="#" aria-label="ReadyForMySurgery home"><img src="/logo.svg" width="30" height="30" alt="" /></a>}
          <span className="appbar-title">{route === 'home' ? 'ReadyForMySurgery' : TITLE[route]}</span>
          {sizeBtn('icon-btn')}
        </header>
        {hospital && (
          <div className="provider">
            {hospital.logo && <img src={hospital.logo} alt="" height={32} />}
            <span>Information for patients of <strong>{hospital.name}</strong></span>
          </div>
        )}

        {route === 'privacy' ? <Privacy /> : route === 'accessibility' ? <AccessibilityStatement />
          : route === 'checkin' ? <CheckIn s={s} today={today} hospital={hospital} set={setS} toast={setToast} />
          : route === 'letter' ? <LetterDecoder s={s} today={today} set={setS} toast={setToast} />
          : route === 'move' ? <MoveHospital s={s} today={today} hospital={hospital} set={setS} toast={setToast} />
          : route === 'wait' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">Your dates</h1>
              <YourWait referral={s.referralDate} today={today} shortNotice={s.shortNotice} easy={s.easyRead}
                onReferral={(d) => setS((p) => ({ ...p, referralDate: d }))} onShortNotice={(v) => setS((p) => ({ ...p, shortNotice: v }))} />
              {remindersPanel}
            </main>
          ) : route === 'card' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">My hospital card</h1>
              <MyCard card={s.card} easy={s.easyRead} busy={busy} onChange={(card) => setS((p) => ({ ...p, card }))} onPdf={cardPdf} />
            </main>
          ) : route === 'prepare' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">{s.forOther ? 'Help them get ready' : s.easyRead ? 'Get ready for your operation' : 'Get ready while you wait'}</h1>
              {s.forOther && <HelperNote />}
              <p className="lead">{s.easyRead ? 'People who get ready have fewer problems and get better faster.' : 'People who prepare for surgery tend to have fewer complications and recover faster.'}</p>
              <section className="panel" aria-labelledby="h-proc">
                <h2 id="h-proc">{s.forOther ? 'Which operation are they waiting for?' : 'Which operation are you waiting for?'}</h2>
                <p className="sub">Not listed? Choose "Other planned surgery". The general advice applies to almost everyone.</p>
                <div className="procs" role="group" aria-labelledby="h-proc">
                  {offered.map((p) => (
                    <button key={p.id} type="button" aria-pressed={s.proc === p.id} onClick={() => pick(p.id)}>
                      <strong>{p.n}</strong><span>{p.s}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section className="panel" aria-labelledby="h-guide" ref={guideRef}>
                <h2 id="h-guide">What to do while you wait</h2>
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
                  {proc ? <Tips tips={proc.tips} {...listenProps} /> : <p className="sub">Choose your operation above.</p>}
                </div>
              </section>
              {hospital && <HospitalCard h={hospital} proc={s.proc} easy={s.easyRead} />}
              <section className="panel" aria-labelledby="h-src">
                <h2 id="h-src">Where this advice comes from</h2>
                <ul className="src">
                  {Object.values(SOURCES).map((x) => <li key={x.url}><a href={x.url} rel="noopener noreferrer" target="_blank">{x.name}</a> – {x.org}</li>)}
                </ul>
              </section>
            </main>
          ) : route === 'todo' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">To do</h1>
              {s.forOther && <HelperNote />}
              <section className="panel" aria-labelledby="h-check">
                <div className="todo-head">
                  <h2 id="h-check">My checklist</h2>
                  <Donut done={doneCount} total={checks.length} />
                </div>
                <div className="meter"><span>{doneCount} of {checks.length} done</span><div className="bar" role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={checks.length} aria-valuenow={doneCount}><span style={{ width: `${checks.length ? (doneCount / checks.length) * 100 : 0}%` }} /></div></div>
                {!proc && <p className="hint">Choose your operation on the <a href="#prepare">Prepare</a> page to add items for it.</p>}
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
              <section className="panel" aria-labelledby="h-qs">
                <h2 id="h-qs">Questions to ask your surgeon</h2>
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
            </main>
          ) : route === 'hospital' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">Hospital</h1>
              <p className="lead">{s.easyRead ? 'Help with letters, messages and your place on the list.' : 'Help with your letters, waiting-list messages and your rights while you wait.'}</p>
              <ul className="hub">
                <HubLink href="#wait" icon="clock" title="Your dates" text={s.referralDate ? `Referred ${formatDate(s.referralDate)}${s.surgeryDate ? `. Operation ${formatDate(s.surgeryDate)}` : ''}` : 'Add your referral and operation dates'} />
                <HubLink href="#letter" icon="letter" title="Read a letter" text="Turn a hospital letter into calendar appointments" />
                <HubLink href="#checkin" icon="chat" title="Still waiting?" text="Reply to a 'do you still need treatment?' message" />
                <HubLink href="#move" icon="move" title="Move hospital" text={waitStage(s.referralDate, today) === 'over18' ? 'You have waited over 18 weeks: you can ask to move' : 'Ask to be treated sooner after 18 weeks'} flag={waitStage(s.referralDate, today) === 'over18'} />
                <HubLink href="#card" icon="idcard" title="My hospital card" text="Medicines, allergies and support needs to print" />
              </ul>
            </main>
          ) : route === 'more' ? (
            <main id="main" className="wrap" tabIndex={-1}>
              <h1 className="page-h">More</h1>
              <section className="panel" aria-labelledby="h-who">
                <h2 id="h-who">Who is the operation for?</h2>
                <WhoFor value={s.forOther} onChange={(v) => setS((p) => ({ ...p, forOther: v }))} />
              </section>
              <section className="panel" aria-labelledby="h-view">
                <h2 id="h-view">Reading</h2>
                <div className="actions">{sizeBtn('chip')}{easyBtn('chip')}</div>
                {canSpeak && <p className="hint">Press <strong>Listen</strong> next to any advice to hear it read aloud.</p>}
              </section>
              {remindersPanel}
              <section className="panel" aria-labelledby="h-about">
                <h2 id="h-about">About ReadyForMySurgery</h2>
                <p>An independent information tool. It is not a medical device, doesn't give personal medical advice, and is not affiliated with or endorsed by the NHS.</p>
                <p className="sub">Content version {CONTENT.version}, last reviewed {formatDate(CONTENT.reviewed)}{CONTENT.reviewer ? `, clinically reviewed by ${CONTENT.reviewer}` : ''}. <a href="#privacy">Privacy notice</a>. <a href="#accessibility">Accessibility statement</a>.</p>
                <button type="button" className="btn ghost-danger" onClick={() => dlg.current?.showModal()}>Clear everything</button>
              </section>
            </main>
          ) : (
            <Today s={s} today={today} proc={proc?.n ?? null} checks={checks} doneCount={doneCount} onToggle={(id) => toggle('done', id)} safety={safety} />
          )}

        <footer className="foot">
          <p className="contact-line">For more support with this app, contact us. Phone: <a href="tel:+447936954484">+44 7936 954484</a>. Email: <a href="mailto:contact@kjelili.com">contact@kjelili.com</a>. This contact can't give medical advice: for health concerns, contact your GP or <a href="https://111.nhs.uk/" rel="noopener noreferrer" target="_blank">NHS 111</a>, or call 999 in an emergency.</p>
          <p>General information, not medical advice. Not affiliated with the NHS. <a href="#privacy">Privacy</a>. <a href="#accessibility">Accessibility</a>.</p>
        </footer>
      </div>

      <nav className="tabbar" aria-label="Main">
        {TABS.map(([r, label, ic]) => <a key={r} href={r === 'home' ? '#' : `#${r}`} aria-current={section === r ? 'page' : undefined}><Icon name={ic} size={24} /><span>{label}</span></a>)}
      </nav>

      {!s.onboarded && <Welcome s={s} setS={setS} />}
      <dialog ref={dlg} aria-labelledby="dlg-h" className="dlg">
        <h2 id="dlg-h">Clear everything?</h2>
        <p>This removes your ticks, your own items, your operation, your dates, your hospital card, your details for messages and your record of replies from this device.</p>
        <div className="actions">
          <button type="button" className="btn danger" onClick={() => { setS({ ...emptyState(), onboarded: true }); setTab('gen'); dlg.current?.close(); setToast('Everything has been cleared.') }}>Clear everything</button>
          <button type="button" className="btn secondary" onClick={() => dlg.current?.close()}>Cancel</button>
        </div>
      </dialog>
      <div className="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  )
}

function HubLink({ href, icon, title, text, flag }: { href: string; icon: string; title: string; text: string; flag?: boolean }) {
  return (
    <li><a href={href} className={flag ? 'flag' : undefined}><span className="hub-ic"><Icon name={icon} size={24} /></span><span className="hub-t"><strong>{title}</strong><span>{text}</span></span><Icon name="arrowR" size={20} /></a></li>
  )
}

function Donut({ done, total }: { done: number; total: number }) {
  const p = total ? done / total : 0
  return (
    <span className="donut" style={{ ['--p' as string]: `${p * 100}%` }} aria-hidden="true"><span>{Math.round(p * 100)}%</span></span>
  )
}

/** The wait as a line: referral, the 18-week mark, today and the operation. */
function Journey({ referral, surgery, today, easy }: { referral: string; surgery: string; today: string; easy: boolean }) {
  const toDays = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86_400_000)
  const start = referral || today
  const end = surgery && surgery > today ? surgery : addDays(today, Math.max(56, referral ? Math.min(140, toDays(referral, today)) : 56))
  const span = Math.max(1, toDays(start, end))
  const at = (d: string) => `${Math.min(100, Math.max(0, (toDays(start, d) / span) * 100))}%`
  const wk18 = referral ? eighteenWeekDate(referral) : ''
  const short = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const daysLeft = surgery ? toDays(today, surgery) : null
  return (
    <div className="journey" aria-hidden="true">
      <div className="j-track">
        <span className="j-done" style={{ width: at(today) }} />
        {referral && <span className="j-pt j-start" style={{ left: '0%' }}><i /><b>Referred</b><em>{short(referral)}</em></span>}
        {wk18 && wk18 > start && wk18 < end && <span className="j-pt j-18" style={{ left: at(wk18) }}><i /><b>{easy ? '18 weeks' : '18-week mark'}</b><em>{short(wk18)}</em></span>}
        <span className="j-pt j-today" style={{ left: at(today) }}><i /><b>Today</b></span>
        <span className={`j-pt j-end${surgery ? '' : ' unknown'}`} style={{ left: '100%' }}><i /><b>{surgery ? 'Operation' : 'Operation date not known'}</b>{surgery && <em>{short(surgery)}{daysLeft !== null && daysLeft >= 0 ? `, ${daysLeft} days` : ''}</em>}</span>
      </div>
    </div>
  )
}

function Today({ s, today, proc, checks, doneCount, onToggle, safety }: { s: State; today: string; proc: string | null; checks: { id: string; t: string; w: string }[]; doneCount: number; onToggle: (id: string) => void; safety: ReactNode }) {
  const easy = s.easyRead
  const stage = waitStage(s.referralDate, today)
  const weeks = stage === 'under18' || stage === 'over18' ? weeksWaited(s.referralDate, today) : null
  const days = s.surgeryDate ? daysUntil(s.surgeryDate) : null
  const order = ['Now', 'Before', 'Week before', 'Day before', 'Mine']
  const next = checks.filter((c) => !s.done[c.id]).sort((a, b) => order.indexOf(a.w) - order.indexOf(b.w)).slice(0, 3)
  const your = s.forOther ? 'their' : 'your'
  const headline = days !== null && days >= 0 ? (days === 0 ? `${s.forOther ? 'Their' : 'Your'} operation is today` : `${days} day${days === 1 ? '' : 's'} to ${your} operation`)
    : weeks !== null ? `Week ${weeks + 1} of ${your} wait` : s.forOther ? 'Help them get ready' : easy ? 'Get ready for your operation' : 'Get ready while you wait'
  const focus = weeklyFocus(today, s.surgeryDate, { easy, forOther: s.forOther })
  const sub = days !== null && days >= 0 ? `${proc ? `${proc}, ` : ''}${formatDate(s.surgeryDate)}` : weeks !== null ? `Referred ${formatDate(s.referralDate)}${proc ? `. ${proc}` : ''}` : (easy ? 'Add your dates to see your wait.' : 'Add your referral date to see your wait at a glance.')
  return (
    <main id="main" className="wrap today" tabIndex={-1}>
      <section className="hero-card" aria-labelledby="h-today">
        <h1 id="h-today">{headline}</h1>
        <p className="hero-sub">{sub}</p>
        {(s.referralDate || s.surgeryDate) ? <Journey referral={stage === 'future' ? '' : s.referralDate} surgery={s.surgeryDate} today={today} easy={easy} />
          : <a className="btn on-brand" href="#wait/refDate">Add my dates<Icon name="arrowR" size={20} /></a>}
        {stage === 'over18' && <a className="hero-flag" href="#move">You've waited over 18 weeks. You can ask to be treated sooner somewhere else.</a>}
      </section>

      <section className="focus" aria-labelledby="h-focus">
        <span className="focus-ic" aria-hidden="true"><Icon name="today" size={26} /></span>
        <div>
          <h2 id="h-focus">{focus.title}</h2>
          <p><Explain text={focus.text} /></p>
          <a href={focus.href}>{focus.link}</a>
        </div>
      </section>

      <div className="today-grid">
        <section className="panel" aria-labelledby="h-next">
          <div className="todo-head"><h2 id="h-next">Up next</h2><Donut done={doneCount} total={checks.length} /></div>
          {next.length === 0 ? <p className="empty">Everything on your checklist is done.</p> : (
            <ul className="list">
              {next.map((c) => (
                <li key={c.id}>
                  <input type="checkbox" id={`nx-${c.id}`} checked={false} onChange={() => onToggle(c.id)} />
                  <label htmlFor={`nx-${c.id}`}>{c.t} <span className="when">{c.w}</span></label>
                </li>
              ))}
            </ul>
          )}
          <a className="more-link" href="#todo">{doneCount} of {checks.length} done. See your full checklist</a>
        </section>

        <section className="panel" aria-labelledby="h-quick">
          <h2 id="h-quick">Quick help</h2>
          <ul className="hub compact">
            {!proc && <HubLink href="#prepare" icon="prepare" title="Choose your operation" text="Get advice for the operation you're waiting for" />}
            <HubLink href="#letter" icon="letter" title="Read a letter" text="Add appointments to your calendar" />
            <HubLink href="#checkin" icon="chat" title="Still waiting?" text="Reply to the hospital and keep your place" />
            <HubLink href="#card" icon="idcard" title="My hospital card" text="Your medicines and needs, ready to print" />
          </ul>
        </section>
      </div>

      {safety}
    </main>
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
              <p className={lp.easy ? 'easy' : undefined}><Explain text={body} /></p>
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
    <section className="panel hosp" aria-labelledby="h-hosp">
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

function HelperNote() {
  return <p className="helper-note"><Icon name="prepare" size={20} /><span>You're helping someone else. Where the advice says "you", it means the person having the operation.</span></p>
}

function WhoFor({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <fieldset className="who">
      <legend className="vh">Who is the operation for?</legend>
      <label className="who-opt"><input type="radio" name="who" checked={!value} onChange={() => onChange(false)} /><span><strong>Me</strong>I'm the one having the operation</span></label>
      <label className="who-opt"><input type="radio" name="who" checked={value} onChange={() => onChange(true)} /><span><strong>Someone I'm helping</strong>A family member, friend or person I care for</span></label>
    </fieldset>
  )
}

function Welcome({ s, setS }: { s: State; setS: (fn: (p: State) => State) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const [step, setStep] = useState(0)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  useEffect(() => { head.current?.focus() }, [step])
  const finish = () => { ref.current?.close(); setS((p) => ({ ...p, onboarded: true })) }
  const steps = [
    { h: 'Get ready for your operation', body: (
      <ul className="w-list">
        <li><Icon name="prepare" size={22} /><span>Simple, trusted steps to get fitter and ready while you wait</span></li>
        <li><Icon name="letter" size={22} /><span>Help with hospital letters and "do you still need treatment?" messages</span></li>
        <li><Icon name="calendar" size={22} /><span>Reminders on your own calendar, and a plan you can print</span></li>
      </ul>
    ) },
    { h: 'Private and safe', body: (
      <ul className="w-list">
        <li><Icon name="done" size={22} /><span>Everything stays on this device. There's no account and nothing is sent to us.</span></li>
        <li><Icon name="alert" size={22} /><span>This is general information. Always follow your own hospital's instructions.</span></li>
        <li><Icon name="hospital" size={22} /><span>It's free and independent. It isn't run by the NHS.</span></li>
      </ul>
    ) },
    { h: 'A couple of choices', body: (
      <>
        <p className="w-q">Who is the operation for?</p>
        <WhoFor value={s.forOther} onChange={(v) => setS((p) => ({ ...p, forOther: v }))} />
        <p className="w-q">Reading</p>
        <div className="actions">
          <button type="button" className="chip" aria-pressed={s.largeText} onClick={() => setS((p) => ({ ...p, largeText: !p.largeText }))}><Icon name="text" size={20} /><span>Larger text</span></button>
          <button type="button" className="chip" aria-pressed={s.easyRead} onClick={() => setS((p) => ({ ...p, easyRead: !p.easyRead }))}><Icon name="doc" size={20} /><span>Easy read</span></button>
        </div>
        <p className="hint">You can change these at any time under More.</p>
      </>
    ) },
  ]
  const st = steps[step]
  return (
    <dialog ref={ref} className="welcome" aria-labelledby="w-h" onCancel={(e) => { e.preventDefault(); finish() }}>
      <div className="w-top"><img src="/logo.svg" width="44" height="44" alt="" /><button type="button" className="w-skip" onClick={finish}>Skip</button></div>
      <p className="w-dots"><span className="vh">Step {step + 1} of {steps.length}</span>{steps.map((_, i) => <span key={i} className={i === step ? 'on' : ''} aria-hidden="true" />)}</p>
      <h2 id="w-h" ref={head} tabIndex={-1}>{st.h}</h2>
      <div className="w-body">{st.body}</div>
      <div className="w-nav">
        {step > 0 ? <button type="button" className="btn secondary" onClick={() => setStep(step - 1)}>Back</button> : <span />}
        {step < steps.length - 1 ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>Next<Icon name="arrowR" size={20} /></button>
          : <button type="button" className="btn" onClick={finish}>Start<Icon name="arrowR" size={20} /></button>}
      </div>
    </dialog>
  )
}
