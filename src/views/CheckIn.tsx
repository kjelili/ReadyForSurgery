import { useState } from 'react'
import { newLogId, type Details, type LogEntry } from '../lib/details'
import type { Hospital } from '../lib/hospital'
import { checkinMessage, type CheckinStatus, type NoNeedReason } from '../lib/messages'
import { withHelper, type Message } from '../lib/messages'
import { checkMessage } from '../lib/scam'
import type { State } from '../lib/storage'
import { DetailsForm, MessageBox, ReplyLog } from './shared'

interface Props { s: State; today: string; hospital: Hospital | null; set: (fn: (s: State) => State) => void; toast: (m: string) => void }

const OPTIONS: { v: CheckinStatus; t: string; e: string; hint?: string }[] = [
  { v: 'need', t: 'Yes, I still need my treatment', e: 'Yes, I still need it' },
  { v: 'changed', t: 'Yes, and my condition has changed or got worse', e: 'Yes, and I feel worse', hint: 'The team can check whether you should be seen sooner.' },
  { v: 'unsure', t: "I'm not sure: I'd like to talk to someone first", e: 'I am not sure' },
  { v: 'noneed', t: 'No, I no longer need it', e: 'No, I do not need it now' },
  { v: 'removed', t: "I think I've been taken off the list, but I still need treatment", e: 'I was taken off the list but I still need it' },
  { v: 'contact', t: 'My address, phone number or email has changed', e: 'My address or phone changed' },
]

export function CheckIn({ s, today, hospital, set, toast }: Props) {
  const easy = s.easyRead
  const [status, setStatus] = useState<CheckinStatus | ''>('')
  const [reason, setReason] = useState<NoNeedReason>('elsewhere')
  const [changes, setChanges] = useState('')
  const [newContact, setNewContact] = useState('')
  const [sure, setSure] = useState(false)
  const [pasted, setPasted] = useState('')
  const scan = pasted.trim() ? checkMessage(pasted) : null
  const extras = { shortNotice: s.shortNotice, unavailable: s.card.unavailable, access: [s.card.access, s.card.language ? `${s.card.language} interpreter` : ''].filter(Boolean).join('; '), referral: s.referralDate }
  const helped = (m: Message) => (s.forOther ? withHelper(m, s.details, s.helperName) : m)
  const msg = status && (status !== 'noneed' || sure) ? helped(checkinMessage(status, s.details, extras, { reason, changes, newContact })) : null
  const setDetails = (details: Details) => set((p) => ({ ...p, details }))
  const addLog = (e: Omit<LogEntry, 'id'>) => set((p) => ({ ...p, log: [...p.log, { ...e, id: newLogId() }] }))

  return (
    <main id="main" className="wrap" tabIndex={-1}>
      <section className="panel" aria-labelledby="h-ci">
        <h1 id="h-ci" className="h1">{easy ? 'Has the hospital asked if you still need treatment?' : 'Has the hospital asked whether you still need treatment?'}</h1>
        <p>{easy ? 'Hospitals check their waiting lists. They send a text or letter. If you do not reply, you could lose your place. This page helps you reply safely.' : 'Hospitals regularly check their waiting lists by text, letter or phone. If you don\'t reply you could be taken off the list. This page helps you check the message is real, reply clearly, and keep a record that you did.'}</p>
      </section>

      <section className="panel" aria-labelledby="h-scam">
        <h2 id="h-scam"><span className="step">1</span> {easy ? 'Check the message is real' : 'Check the message first'}</h2>
        <p className="sub">{easy ? 'Paste the text or email here. We look for signs of a scam. Nothing is sent anywhere.' : 'Fake NHS texts are common. Paste the text or email here and we\'ll look for common scam signs. It\'s checked on this device and never sent anywhere.'}</p>
        <label className="f" htmlFor="pasted">The message you received</label>
        <textarea id="pasted" rows={4} maxLength={5000} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste the text message or email here" />
        {scan && (
          <div className="scan" aria-live="polite">
            <p className={`verdict v-${scan.verdict}`}>
              {scan.verdict === 'warning' ? 'Warning signs found. Do not tap any link, reply or call a number in this message.' : scan.verdict === 'check' ? 'Check before you reply.' : 'No common warning signs found.'}
            </p>
            {scan.signs.length > 0 && <ul className="signs">{scan.signs.map((g) => <li key={g.title} className={`sg-${g.level}`}><strong>{g.title}.</strong> {g.detail}</li>)}</ul>}
            <p className="hint"><strong>Don't just ignore it:</strong> if it might be real, you could lose your place on the list by not replying. This check can't prove a message is genuine. If you're unsure, call the hospital using the number on its own website or on a letter you already have, not a number in the message. You can report scam texts by forwarding them to 7726 (free).</p>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="h-reply">
        <h2 id="h-reply"><span className="step">2</span> {easy ? 'What do you want to tell them?' : 'Your answer'}</h2>
        <p className="sub">{easy ? 'If the message has a link or form from the hospital, use that. You can also send this message.' : 'If the hospital gave you a link, form or phone number, use it. If it asked for a written reply, or you want to tell them more, use the message below.'}</p>
        <fieldset className="opts">
          <legend className="vh">Your answer</legend>
          {OPTIONS.map((o) => (
            <label key={o.v} className="opt">
              <input type="radio" name="ci" value={o.v} checked={status === o.v} onChange={() => { setStatus(o.v); setSure(false) }} />
              <span>{easy ? o.e : o.t}{o.hint && <span className="hint"> {o.hint}</span>}</span>
            </label>
          ))}
        </fieldset>

        {status === 'changed' && (
          <>
            <p className="notice-warn"><strong>{easy ? 'If you feel very unwell now:' : 'If you feel much worse now:'}</strong> {easy ? 'call your GP or 111. In an emergency, call 999. Do not wait for the hospital to reply.' : "don't wait for a reply to this message. Contact your GP or NHS 111 (call 111), and call 999 in an emergency."}</p>
            <label className="f" htmlFor="chg">{easy ? 'What has changed? (in your own words)' : 'What has changed? (optional, in your own words)'}</label>
            <textarea id="chg" rows={3} maxLength={500} value={changes} onChange={(e) => setChanges(e.target.value)} placeholder="For example: the pain now wakes me at night and I can no longer walk to the shops" />
          </>
        )}
        {status === 'noneed' && (
          <>
            <label className="f" htmlFor="why">{easy ? 'Why?' : 'Reason'}</label>
            <select id="why" value={reason} onChange={(e) => setReason(e.target.value as NoNeedReason)}>
              <option value="elsewhere">I've already had the treatment elsewhere</option>
              <option value="better">My symptoms have improved and I don't want it now</option>
              <option value="decided">I've decided not to go ahead</option>
              <option value="other">Another reason</option>
            </select>
            {reason === 'other' && <><label className="f" htmlFor="why2">Your reason</label><input id="why2" value={changes} maxLength={300} onChange={(e) => setChanges(e.target.value)} /></>}
            <p className="notice-warn">{easy ? 'Only say this if you are sure. If you need treatment later, you may need to see your GP again and wait again.' : "Only send this if you're sure. If you need treatment later you'll usually need a new referral from your GP, and your wait starts again. If you're unsure, choose \"I'm not sure\" instead."}</p>
            <label className="inl"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> {easy ? 'I am sure' : "I'm sure I no longer need this treatment"}</label>
          </>
        )}
        {status === 'contact' && (
          <>
            <label className="f" htmlFor="nc">{easy ? 'Your new details' : 'Your new address, phone number or email'}</label>
            <textarea id="nc" rows={2} maxLength={300} value={newContact} onChange={(e) => setNewContact(e.target.value)} />
            <p className="hint">Tell your GP practice too, so your records match.</p>
          </>
        )}

        {status && <DetailsForm d={s.details} remember={s.rememberDetails} easy={easy} today={today} onChange={setDetails} onRemember={(v) => set((p) => ({ ...p, rememberDetails: v }))} forOther={s.forOther} helper={s.helperName} onHelper={(v) => set((p) => ({ ...p, helperName: v }))} />}
        {status && !s.referralDate && <p className="hint">Tip: add your referral date on the <a href="#wait/refDate">Your dates</a> page and it will be included.</p>}
        {msg && (
          <MessageBox m={msg} to={hospital?.waitingListEmail} toLabel="the waiting list office" fileName={`reply-to-hospital-${today}.txt`} easy={easy} onCopied={toast}
            onSent={() => { addLog({ date: today, kind: status === 'noneed' || status === 'contact' ? 'other' : 'checkin', how: hospital?.waitingListEmail ? 'email' : 'online', note: msg.subject }); toast('Added to your record below.') }} />
        )}
      </section>

      <ReplyLog log={s.log} today={today} easy={easy} preset="checkin" onChange={(log) => set((p) => ({ ...p, log }))} onCopied={toast} />
    </main>
  )
}
