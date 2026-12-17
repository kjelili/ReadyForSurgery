import { useState } from 'react'
import { newLogId, type LogEntry } from '../lib/details'
import type { Hospital } from '../lib/hospital'
import { buildIcs } from '../lib/ics'
import { icbEscalation, moveRequest, type Travel } from '../lib/messages'
import { withHelper } from '../lib/messages'
import type { State } from '../lib/storage'
import { addDays, eighteenWeekDate, waitStage, weeksWaited } from '../lib/wait'
import { DetailsForm, MessageBox, ReplyLog } from './shared'
import { Explain } from '../Explain'
import { download, fmtDate } from '../lib/util'

interface Props { s: State; today: string; hospital: Hospital | null; set: (fn: (s: State) => State) => void; toast: (m: string) => void }

export function MoveHospital({ s, today, hospital, set, toast }: Props) {
  const easy = s.easyRead
  const [who, setWho] = useState<'hospital' | 'icb'>('hospital')
  const stage = waitStage(s.referralDate, today)
  const weeks = stage === 'under18' || stage === 'over18' ? weeksWaited(s.referralDate, today) : 0
  const lastAsk = [...s.log].filter((e) => e.kind === 'move').sort((a, b) => b.date.localeCompare(a.date))[0]
  const chaseDate = lastAsk ? addDays(lastAsk.date, 14) : ''
  const mv = s.move
  const setMove = (patch: Partial<State['move']>) => set((p) => ({ ...p, move: { ...p.move, ...patch } }))
  const extras = { shortNotice: s.shortNotice, unavailable: s.card.unavailable, access: [s.card.access, s.card.language ? `${s.card.language} interpreter` : ''].filter(Boolean).join('; '), referral: s.referralDate }
  const opts = { weeks, travel: mv.travel, independent: mv.independent, transport: mv.transport }
  const base = who === 'hospital' ? moveRequest(s.details, extras, opts) : icbEscalation(s.details, extras, { ...opts, askedOn: lastAsk?.date ?? '', hospitalName: hospital?.name ?? '' })
  const msg = s.forOther ? withHelper(base, s.details, s.helperName) : base
  const addLog = (e: Omit<LogEntry, 'id'>) => set((p) => ({ ...p, log: [...p.log, { ...e, id: newLogId() }] }))
  const canAsk = stage === 'over18'

  function chaseIcs() {
    const at = chaseDate > today ? chaseDate : addDays(today, 1)
    const file = buildIcs([{ date: at, title: 'ReadyForMySurgery: chase your request to move hospital', body: `You asked to move hospital on ${fmtDate(lastAsk?.date ?? today)}. If you have not had an answer, contact the hospital again, or your integrated care board (ICB). ReadyForMySurgery has a message ready on its "Move hospital" page.` }], new Date(), Math.random().toString(36).slice(2, 10))
    download('chase-move-request.ics', new Blob([file], { type: 'text/calendar;charset=utf-8' }))
    toast('Reminder downloaded. Open it to add it to your calendar.')
  }

  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <section className="panel" aria-labelledby="h-mv">
        <h1 id="h-mv" className="h1">{easy ? 'Waited more than 18 weeks? You can ask to move hospital' : 'Waited more than 18 weeks? Ask to be treated sooner somewhere else'}</h1>
        <p>{easy ? 'In England, if you have waited more than 18 weeks, you can ask to be treated at another hospital that can see you sooner. It is free.' : 'In England, if you\'ve waited more than 18 weeks for non-urgent, consultant-led treatment, you have the legal right to ask to move to another provider that could treat you sooner. That can be an NHS hospital or an independent hospital that treats NHS patients, at no cost to you.'}</p>

        <div className={`wait-box${canAsk ? ' over' : ''}`}>
          {stage === 'none' && <p>{easy ? 'First, tell us when you were referred.' : 'Add the date you were referred to check whether you can ask.'} <a href="#wait/refDate">{easy ? 'Add my referral date' : 'Add your referral date'}</a> <span className="hint">(It's often on your first hospital letter. The <a href="#letter">letter reader</a> can find it.)</span></p>}
          {stage === 'future' && <p>Your referral date is in the future. <a href="#wait/refDate">Check your referral date</a>.</p>}
          {stage === 'under18' && <p><strong>{weeks} week{weeks === 1 ? '' : 's'} since referral.</strong> {easy ? `You can ask from ${fmtDate(eighteenWeekDate(s.referralDate))}.` : `You can ask to move from ${fmtDate(eighteenWeekDate(s.referralDate))}. You can still prepare your message now.`}</p>}
          {canAsk && <p className="wait-big"><strong>{weeks} weeks</strong> since referral: {easy ? 'you can ask to move.' : 'you can ask to move now.'}</p>}
        </div>

        <h2 className="h3">{easy ? 'Good to know' : 'Before you ask'}</h2>
        <ul className="keep">
          <li>{easy ? 'A doctor checks if moving is right for you.' : 'A clinician checks whether moving is right for you, for example if your care needs a particular team.'}</li>
          <li>{easy ? 'If you move, all your care moves: tests, operation and check-ups.' : 'If you move, your whole course of care moves: appointments, tests, the operation and follow-up.'}</li>
          <li>{easy ? 'If no other hospital is found, you keep your place.' : 'If no other provider can treat you sooner, you keep your place on your current list.'}</li>
          <li>{easy ? 'The right does not count if you chose to wait, or a doctor says waiting is better for you.' : 'The right doesn\'t apply if you chose to wait longer, if waiting is clinically better for you, or for some services (such as maternity and some mental health care).'} <a href="https://www.nhs.uk/nhs-services/hospitals/guide-to-nhs-waiting-times-in-england/" rel="noopener noreferrer" target="_blank">NHS guide to waiting times</a></li>
          <li>{easy ? 'If the hospital sent you a text about moving (PIDMAS), use the link in it.' : 'If your hospital has invited you to move (often by text, through the national PIDMAS scheme), follow that invitation: '}<a href="https://www.pidmas.nhs.uk/" rel="noopener noreferrer" target="_blank">www.pidmas.nhs.uk</a> or call the NHS helpline on <a href="tel:03454506166">0345 450 6166</a>.</li>
          <li>{easy ? 'You can compare waiting times on My Planned Care.' : 'You can compare waiting times at different hospitals on '}<a href="https://www.myplannedcare.nhs.uk/" rel="noopener noreferrer" target="_blank">My Planned Care</a>.</li>
        </ul>
      </section>

      <section className="panel" aria-labelledby="h-pref">
        <h2 id="h-pref"><span className="step">1</span> {easy ? 'What would suit you?' : 'Your preferences'}</h2>
        <fieldset className="opts">
          <legend className="f">{easy ? 'How far could you travel?' : 'How far would you travel for treatment?'}</legend>
          {([['50', 'Up to 50 miles'], ['100', 'Up to 100 miles'], ['any', 'Anywhere in England']] as [Travel, string][]).map(([v, t]) => (
            <label key={v} className="opt"><input type="radio" name="travel" checked={mv.travel === v} onChange={() => setMove({ travel: v })} /> <span>{t}</span></label>
          ))}
        </fieldset>
        <label className="inl"><input type="checkbox" checked={mv.independent} onChange={(e) => setMove({ independent: e.target.checked })} /> {easy ? 'A private hospital that does NHS work is fine (free for me)' : 'I\'m happy to go to an independent hospital that treats NHS patients (free for me)'}</label>
        <label className="f" htmlFor="trans">{easy ? 'Any help you need to travel?' : 'Travel or transport needs (optional)'}</label>
        <input id="trans" value={mv.transport} maxLength={200} onChange={(e) => setMove({ transport: e.target.value })} placeholder="For example: I don't drive and rely on public transport" />
        <p className="hint">If you get certain benefits or have a low income, you may be able to claim back travel costs through the <a href="https://www.nhs.uk/nhs-services/help-with-health-costs/healthcare-travel-costs-scheme-htcs/" rel="noopener noreferrer" target="_blank">Healthcare Travel Costs Scheme</a>.</p>
      </section>

      <section className="panel" aria-labelledby="h-msg">
        <h2 id="h-msg"><span className="step">2</span> {easy ? 'Your message' : 'Your request'}</h2>
        <div className="tabs" role="group" aria-label="Who to send it to">
          <button type="button" aria-pressed={who === 'hospital'} onClick={() => setWho('hospital')}>{easy ? 'To the hospital' : 'First: ask the hospital'}</button>
          <button type="button" aria-pressed={who === 'icb'} onClick={() => setWho('icb')}>{easy ? 'No answer? To the ICB' : 'No answer? Ask your ICB'}</button>
        </div>
        {who === 'hospital'
          ? <p className="sub"><Explain text={easy ? 'Send this to the waiting list office or PALS at your hospital.' : 'Send this to your hospital\'s waiting list office, or its Patient Advice and Liaison Service (PALS). You can also ask your GP to help.'} /></p>
          : <p className="sub"><Explain text={easy ? 'The ICB plans NHS care in your area. It should help find another hospital.' : 'Your integrated care board (ICB) plans NHS services in your area and should help find another provider if the hospital can\'t.'} /> {hospital?.icb ? <>Yours is <strong>{hospital.icb.name}</strong>{hospital.icb.url && <> (<a href={hospital.icb.url} rel="noopener noreferrer" target="_blank">contact details</a>)</>}.</> : <a href="https://www.nhs.uk/nhs-services/find-your-local-integrated-care-board/" rel="noopener noreferrer" target="_blank">Find your ICB</a>}</p>}
        {!canAsk && <p className="notice-warn">{stage === 'under18' ? (easy ? 'You have not waited 18 weeks yet. You can send this after that date.' : 'You haven\'t reached 18 weeks yet. Keep this ready to send after that date.') : (easy ? 'Add your referral date first so the message is right.' : 'Add your referral date first so the message says how long you\'ve waited.')}</p>}
        <DetailsForm d={s.details} remember={s.rememberDetails} easy={easy} today={today} onChange={(details) => set((p) => ({ ...p, details }))} onRemember={(v) => set((p) => ({ ...p, rememberDetails: v }))} forOther={s.forOther} helper={s.helperName} onHelper={(v) => set((p) => ({ ...p, helperName: v }))} />
        <MessageBox m={msg} to={who === 'hospital' ? hospital?.waitingListEmail : hospital?.icb?.email} toLabel={who === 'hospital' ? 'the waiting list office' : hospital?.icb?.name} fileName={who === 'hospital' ? `request-to-move-hospital-${today}.txt` : `request-to-icb-${today}.txt`} easy={easy} onCopied={toast}
          onSent={() => { addLog({ date: today, kind: who === 'hospital' ? 'move' : 'icb', how: 'email', note: msg.subject }); toast('Added to your record. We\'ll suggest when to chase it.') }} />
        {lastAsk && (
          <div className="notice-soft">
            <p>{easy ? `You asked on ${fmtDate(lastAsk.date)}.` : `You asked to move on ${fmtDate(lastAsk.date)}.`} {chaseDate > today ? (easy ? `If no answer by ${fmtDate(chaseDate)}, ask again or contact the ICB.` : `If you haven't heard by ${fmtDate(chaseDate)}, contact the hospital again or ask your ICB.`) : (easy ? 'It has been 2 weeks. If no answer, contact the ICB.' : 'It\'s been 2 weeks. If you haven\'t had an answer, ask your ICB using the second message.')}</p>
            <button type="button" className="btn secondary" onClick={chaseIcs}>Remind me to chase it</button>
          </div>
        )}
      </section>

      <ReplyLog log={s.log} today={today} easy={easy} preset="move" onChange={(log) => set((p) => ({ ...p, log }))} onCopied={toast} />
    </main>
  )
}
