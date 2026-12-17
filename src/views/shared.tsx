import { useId, useRef, useState } from 'react'
import { CHANNEL_LABEL, KIND_LABEL, MAX_LOG, newLogId, validNhsNumber, type Channel, type Details, type LogEntry, type LogKind } from '../lib/details'
import { asText, mailto, type Message } from '../lib/messages'
import { download, fmtDate } from '../lib/util'

interface DetailsProps { d: Details; remember: boolean; easy: boolean; today: string; onChange: (d: Details) => void; onRemember: (v: boolean) => void; forOther?: boolean; helper?: string; onHelper?: (v: string) => void }
export function DetailsForm({ d, remember, easy, today, onChange, onRemember, forOther, helper = '', onHelper }: DetailsProps) {
  const id = useId()
  const [open, setOpen] = useState(() => !d.name) // open at first if empty; never closes by itself while typing
  const set = (k: keyof Details, v: string) => onChange({ ...d, [k]: v })
  const nhsBad = d.nhsNumber.replace(/\s/g, '').length > 0 && !validNhsNumber(d.nhsNumber)
  const f = (k: keyof Details, label: string, extra: Record<string, unknown> = {}) => (
    <div>
      <label className="f" htmlFor={`${id}-${k}`}>{label}</label>
      <input id={`${id}-${k}`} value={d[k]} onChange={(e) => set(k, e.target.value)} {...extra} />
    </div>
  )
  return (
    <details className="det" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{easy ? 'Your details (so the hospital knows it is you)' : 'Your details for the message'}{d.name ? `: ${d.name}` : ''}</summary>
      <p className="hint">{easy ? 'These go into your message. Your hospital letter has most of them.' : 'These fill in your message so the hospital can find your record. Most are on your hospital letter. Fill in what you have.'}</p>
      {forOther && (
        <div className="helper-box">
          <label className="f" htmlFor={`${id}-helper`}>Your name (you're helping)</label>
          <input id={`${id}-helper`} value={helper} maxLength={80} autoComplete="name" onChange={(e) => onHelper?.(e.target.value)} />
          <p className="hint">The message is written in their words, with a line saying you sent it for them. Their details go below.</p>
        </div>
      )}
      <div className="card-grid">
        {f('name', forOther ? 'Their full name' : 'Full name', { maxLength: 80, autoComplete: forOther ? 'off' : 'name' })}
        {f('dob', 'Date of birth', { type: 'date', max: today, autoComplete: 'bday' })}
        <div>
          <label className="f" htmlFor={`${id}-nhs`}>NHS number</label>
          <input id={`${id}-nhs`} value={d.nhsNumber} maxLength={12} inputMode="numeric" onChange={(e) => set('nhsNumber', e.target.value)} aria-describedby={nhsBad ? `${id}-nhserr` : undefined} aria-invalid={nhsBad || undefined} />
          {nhsBad && <p className="err" id={`${id}-nhserr`}>This doesn't look like a valid NHS number. Check it against your letter or the NHS App.</p>}
        </div>
        {f('hospitalNumber', 'Hospital number', { maxLength: 20 })}
        {f('hospital', 'Hospital', { maxLength: 120 })}
        {f('specialty', easy ? 'Which clinic' : 'Specialty or clinic', { maxLength: 80, placeholder: 'e.g. Orthopaedics' })}
        {f('consultant', 'Consultant (if known)', { maxLength: 80 })}
        {f('phone', 'Your phone number', { maxLength: 30, type: 'tel', autoComplete: 'tel' })}
        {f('email', 'Your email', { maxLength: 120, type: 'email', autoComplete: 'email' })}
      </div>
      <label className="inl"><input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} /> {easy ? 'Remember my details on this device' : 'Remember these details on this device (otherwise they are cleared when you close the page)'}</label>
      {remember && <p className="hint">Only do this on your own device. You can clear everything from the privacy page.</p>}
    </details>
  )
}

interface MsgProps { m: Message; to?: string; toLabel?: string; fileName: string; easy: boolean; onCopied: (msg: string) => void; onSent?: () => void }
export function MessageBox({ m, to, toLabel, fileName, easy, onCopied, onSent }: MsgProps) {
  const ta = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const href = mailto(to ?? '', m)
  async function copy() {
    try { await navigator.clipboard.writeText(asText(m)); onCopied('Message copied. Paste it into the hospital\'s form, email or reply.') }
    catch { ta.current?.focus(); ta.current?.select(); onCopied('Select the text and copy it, then paste it into your reply.') }
  }
  return (
    <div className="msg">
      <p className="f" id={`${id}-s`}>Subject</p>
      <p className="msg-subj" aria-labelledby={`${id}-s`}>{m.subject}</p>
      <label className="f" htmlFor={`${id}-b`}>{easy ? 'Your message' : 'Message'}</label>
      <textarea id={`${id}-b`} ref={ta} readOnly rows={Math.min(22, m.body.split('\n').length + 2)} value={m.body} />
      <div className="actions">
        <button type="button" className="btn" onClick={copy}>Copy message</button>
        {href && <a className="btn secondary" href={href}>{to ? `Email ${toLabel ?? to}` : 'Open in my email app'}</a>}
        <button type="button" className="btn secondary" onClick={() => download(fileName, new Blob([asText(m).replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }))}>Download as text</button>
        {onSent && <button type="button" className="btn ghost" onClick={onSent}>{easy ? 'I sent it' : 'I\'ve sent it: add to my record'}</button>}
      </div>
      {!to && <p className="hint">{easy ? 'Send it the way the hospital asked: their online form, email, or post.' : 'Send it the way the hospital asked you to: its online form or NHS App message, the email address on your letter, or by post.'}</p>}
    </div>
  )
}

interface LogProps { log: LogEntry[]; today: string; easy: boolean; preset?: LogKind; onChange: (l: LogEntry[]) => void; onCopied: (msg: string) => void }
export function ReplyLog({ log, today, easy, preset, onChange, onCopied }: LogProps) {
  const id = useId()
  const [kind, setKind] = useState<LogKind>(preset ?? 'checkin')
  const [how, setHow] = useState<Channel>('text')
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')
  const sorted = [...log].sort((a, b) => b.date.localeCompare(a.date))
  const text = () => ['My record of contact with the hospital about my waiting list', '', ...sorted.map((e) => `${fmtDate(e.date)}: ${KIND_LABEL[e.kind]} (${CHANNEL_LABEL[e.how]})${e.note ? `. ${e.note}` : ''}`)].join('\n')
  return (
    <section className="panel" aria-labelledby={`${id}-h`} id="record">
      <h2 id={`${id}-h`}>{easy ? 'My record of replies' : 'Your record of replies'}</h2>
      <p className="sub">{easy ? 'Write down each time you reply. If you are taken off the list by mistake, this shows you replied.' : 'Note each time you reply or contact the hospital. If you are removed from the list by mistake, this record helps show you still wanted treatment and when you said so.'}</p>
      {sorted.length > 0 ? (
        <ul className="log">
          {sorted.map((e) => (
            <li key={e.id}>
              <span><strong>{fmtDate(e.date)}</strong>: {KIND_LABEL[e.kind]} <span className="hint">({CHANNEL_LABEL[e.how]})</span>{e.note && <><br /><span className="hint">{e.note}</span></>}</span>
              <button type="button" className="rm" onClick={() => onChange(log.filter((x) => x.id !== e.id))} aria-label={`Remove record from ${fmtDate(e.date)}`}>Remove</button>
            </li>
          ))}
        </ul>
      ) : <p className="hint">Nothing recorded yet.</p>}
      <form className="log-add" onSubmit={(ev) => {
        ev.preventDefault()
        if (!date || date > today || log.length >= MAX_LOG) return
        onChange([...log, { id: newLogId(), date, kind, how, note: note.trim().slice(0, 300) }])
        setNote('')
        onCopied('Added to your record.')
      }}>
        <div className="card-grid">
          <div><label className="f" htmlFor={`${id}-d`}>Date</label><input id={`${id}-d`} type="date" max={today} value={date} required onChange={(e) => setDate(e.target.value)} /></div>
          <div><label className="f" htmlFor={`${id}-k`}>What you did</label>
            <select id={`${id}-k`} value={kind} onChange={(e) => setKind(e.target.value as LogKind)}>{(Object.keys(KIND_LABEL) as LogKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></div>
          <div><label className="f" htmlFor={`${id}-c`}>How</label>
            <select id={`${id}-c`} value={how} onChange={(e) => setHow(e.target.value as Channel)}>{(Object.keys(CHANNEL_LABEL) as Channel[]).map((k) => <option key={k} value={k}>{CHANNEL_LABEL[k]}</option>)}</select></div>
          <div><label className="f" htmlFor={`${id}-n`}>Note (optional)</label><input id={`${id}-n`} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. reference number, who I spoke to" /></div>
        </div>
        <div className="actions">
          <button type="submit" className="btn secondary" disabled={log.length >= MAX_LOG}>Add to my record</button>
          {sorted.length > 0 && <button type="button" className="btn ghost" onClick={() => download(`waiting-list-record-${today}.txt`, new Blob([text().replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }))}>Download my record</button>}
        </div>
      </form>
    </section>
  )
}
