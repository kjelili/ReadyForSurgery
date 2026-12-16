import { eighteenWeekDate, waitStage, weeksWaited } from '../lib/wait'

interface Props { referral: string; today: string; shortNotice: boolean; easy: boolean; onReferral: (d: string) => void; onShortNotice: (v: boolean) => void }
const fmt = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }

export function YourWait({ referral, today, shortNotice, easy, onReferral, onShortNotice }: Props) {
  const stage = waitStage(referral, today)
  const weeks = referral && stage !== 'future' ? weeksWaited(referral, today) : 0
  return (
    <section className="card" aria-labelledby="h-wait">
      <h2 id="h-wait"><span className="step">5</span> {easy ? 'Your place on the waiting list' : 'Your place on the waiting list (NHS England)'}</h2>
      <p className="sub">{easy ? 'Know your rights, and do not lose your place.' : 'Know your rights while you wait, and make sure you do not lose your place.'}</p>
      <label className="f" htmlFor="refDate">{easy ? 'When were you referred?' : 'Date you were referred (optional)'}</label>
      <input id="refDate" type="date" max={today} value={referral} onChange={(e) => onReferral(e.target.value)} aria-describedby="refHelp" />
      <p id="refHelp" className="hint">The date your GP or another clinician referred you to the hospital. It is often on your first hospital letter. It stays on this device.</p>

      {stage === 'under18' && (
        <div className="wait-box">
          <p className="wait-big"><strong>{weeks} week{weeks === 1 ? '' : 's'}</strong> since referral</p>
          <p>{easy ? `Most people should start treatment within 18 weeks. For you, that is ${fmt(eighteenWeekDate(referral))}.` : `The NHS constitution standard is that most people start treatment within 18 weeks of referral. Your 18-week point is ${fmt(eighteenWeekDate(referral))}. After that, you can ask to move to a hospital that could treat you sooner. Your calendar reminders will tell you.`}</p>
        </div>
      )}
      {stage === 'over18' && (
        <div className="wait-box over">
          <p className="wait-big"><strong>{weeks} weeks</strong> since referral</p>
          <h3>{easy ? 'You can ask to go to a different hospital' : 'You can ask to move to a different hospital'}</h3>
          <p>{easy ? 'You have waited more than 18 weeks. In England you can ask to be treated at another hospital if it can see you sooner.' : 'You have waited more than 18 weeks, so in England you have the right to ask to be treated at another hospital (NHS or independent, at no cost to you) if it could see you sooner.'}</p>
          <p><a className="btn" href="#move">{easy ? 'Get my message ready' : 'Prepare my request to move'}</a></p>
          <ul>
            <li>{easy ? 'Ask your GP or your hospital, or go to the PIDMAS website.' : 'Ask your GP or your hospital, or use the national PIDMAS website if your hospital has invited you to.'} <a href="https://www.pidmas.nhs.uk/" rel="noopener noreferrer" target="_blank">www.pidmas.nhs.uk</a></li>
            <li>{easy ? 'A doctor checks if moving is safe for you.' : 'A clinician checks whether moving is right for you. You choose how far you would travel.'}</li>
            <li>{easy ? 'If no other hospital is found, you keep your place.' : 'If no other hospital is found, you keep your place on your current list.'}</li>
          </ul>
        </div>
      )}
      {stage === 'future' && <p className="notice-soft">That date is in the future. Check the date on your letter.</p>}

      <h3>{easy ? 'Do not lose your place' : 'Keep your place on the list'}</h3>
      <ul className="keep">
        <li>{easy ? 'The hospital may text or write to ask if you still need treatment. Always reply.' : 'Hospitals regularly check that people still need treatment, by letter or text. Reply every time, or you could be taken off the list.'} <a href="#checkin">{easy ? 'Help me reply' : 'Check a message and reply'}</a></li>
        <li>{easy ? 'Tell the hospital and your GP if your address or phone number changes.' : 'Tell the hospital and your GP straight away if your address, phone number or health changes.'}</li>
        <li><strong>{easy ? 'Watch out for scams.' : 'Watch out for scams.'}</strong> {easy ? 'The NHS will never ask for bank details. If unsure, phone the hospital using the number on its website.' : 'Real NHS messages never ask for bank details or payment. If a message looks odd, call the hospital using the number on its official website, not the one in the message.'}</li>
      </ul>
      <label className="sn-check">
        <input type="checkbox" checked={shortNotice} onChange={(e) => onShortNotice(e.target.checked)} />
        <span>{easy ? 'I could come in at short notice if someone cancels.' : 'I could come in at short notice if another patient cancels.'} <span className="hint">{easy ? 'Tell the waiting list office. We add this to your hospital card.' : 'Tell the hospital\'s waiting list office: short-notice patients often get earlier dates. We add this to your hospital card.'}</span></span>
      </label>
    </section>
  )
}
