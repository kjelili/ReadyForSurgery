/**
 * Builds plain-text messages the patient can send to their hospital or ICB.
 * Pure functions: everything comes from the arguments. Nothing here gives clinical advice.
 */
import { formatNhsNumber, type Details } from './details'

export type CheckinStatus = 'need' | 'changed' | 'unsure' | 'noneed' | 'removed' | 'contact'
export type NoNeedReason = 'elsewhere' | 'better' | 'decided' | 'other'
export type Travel = '50' | '100' | 'any'

export interface Message { subject: string; body: string }
export interface Extras {
  shortNotice: boolean
  unavailable: string
  access: string // interpreter, access or communication needs
  referral: string // yyyy-mm-dd or ''
}

const longDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** The "who I am" block. Only lines with values are included. */
export function idBlock(d: Details, referral = ''): string {
  const rows: [string, string][] = [
    ['Name', clean(d.name)],
    ['Date of birth', d.dob ? longDate(d.dob) : ''],
    ['NHS number', d.nhsNumber ? formatNhsNumber(d.nhsNumber) : ''],
    ['Hospital number', clean(d.hospitalNumber)],
    ['Specialty or clinic', clean(d.specialty)],
    ['Consultant', clean(d.consultant)],
    ['Referred on', referral ? longDate(referral) : ''],
  ]
  return rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')
}

function contactLines(d: Details): string {
  const p = clean(d.phone), e = clean(d.email)
  if (p && e) return `You can contact me on ${p} or at ${e}.`
  if (p) return `You can contact me on ${p}.`
  if (e) return `You can contact me at ${e}.`
  return ''
}
function extrasLines(x: Extras): string[] {
  const out: string[] = []
  if (x.shortNotice) out.push('I can come in at short notice if another patient cancels.')
  if (clean(x.unavailable)) out.push(`Dates I cannot attend: ${clean(x.unavailable)}.`)
  if (clean(x.access)) out.push(`Support I need: ${clean(x.access)}.`)
  return out
}
const signOff = (d: Details) => `Yours sincerely,\n${clean(d.name) || '[your name]'}`
const join = (...parts: (string | string[] | false)[]) => parts.flat().filter((p): p is string => !!p && !!p.trim()).join('\n\n')

const SPECIALTY = (d: Details) => (clean(d.specialty) ? ` (${clean(d.specialty)})` : '')

export function checkinMessage(status: CheckinStatus, d: Details, x: Extras, opts: { reason?: NoNeedReason; changes?: string; newContact?: string } = {}): Message {
  const ids = idBlock(d, x.referral)
  const dear = 'Dear Waiting List Team,'
  switch (status) {
    case 'need':
      return { subject: `Yes, I still need my treatment${SPECIALTY(d)}`, body: join(dear, `I am replying to confirm that I still need my hospital treatment and would like to stay on the waiting list.`, ids, extrasLines(x), contactLines(d), signOff(d)) }
    case 'changed':
      return { subject: `I still need my treatment, and my condition has changed${SPECIALTY(d)}`, body: join(dear, `I am writing to confirm that I still need my treatment and want to stay on the waiting list. I would also like to let you know that my condition has changed while I have been waiting${clean(opts.changes ?? '') ? `: ${clean(opts.changes ?? '')}` : '.'}`, 'Please could a member of the clinical team review whether I should be seen sooner, and let me know what happens next.', ids, extrasLines(x), contactLines(d), signOff(d)) }
    case 'unsure':
      return { subject: `Not sure if I still need my treatment: please could someone talk to me${SPECIALTY(d)}`, body: join(dear, 'I have been asked whether I still need my treatment, but I am not sure. Please keep me on the waiting list for now and ask someone from the team to discuss it with me before any decision is made.', ids, extrasLines(x), contactLines(d), signOff(d)) }
    case 'noneed': {
      const why: Record<NoNeedReason, string> = {
        elsewhere: 'I have already had this treatment elsewhere.',
        better: 'My symptoms have improved and I no longer want this treatment.',
        decided: 'I have decided not to go ahead with this treatment.',
        other: clean(opts.changes ?? '') || 'I no longer need this treatment.',
      }
      return { subject: `I no longer need my treatment${SPECIALTY(d)}`, body: join(dear, `I am writing to let you know that I no longer need to be on the waiting list. ${why[opts.reason ?? 'other']}`, 'Please remove me from the list and let my GP know.', ids, contactLines(d), signOff(d)) }
    }
    case 'removed':
      return { subject: `I still need treatment: please check whether I have been removed from the waiting list${SPECIALTY(d)}`, body: join(dear, 'I have been told, or I think, that I may have been taken off the waiting list. I still need this treatment and did not ask to be removed.', 'Please could you check my place on the list, put me back on it if I was removed, and confirm in writing whether my original referral date still applies.', ids, extrasLines(x), contactLines(d), signOff(d)) }
    case 'contact':
      return { subject: `Change of contact details${SPECIALTY(d)}`, body: join(dear, 'Please update my contact details so that I do not miss any letters, texts or calls about my treatment. I still need my treatment.', `My new details: ${clean(opts.newContact ?? '') || '[new address, phone number or email]'}`, ids, signOff(d)) }
  }
}

const TRAVEL: Record<Travel, string> = { '50': 'up to 50 miles from home', '100': 'up to 100 miles from home', any: 'anywhere in England' }

export interface MoveOpts { weeks: number; travel: Travel; independent: boolean; transport: string }

export function moveRequest(d: Details, x: Extras, o: MoveOpts): Message {
  const ids = idBlock(d, x.referral)
  const waited = x.referral ? `I was referred on ${longDate(x.referral)} and have now been waiting ${o.weeks} weeks.` : `I have now been waiting more than 18 weeks.`
  return {
    subject: 'Request to move my care to a hospital with a shorter wait (waiting over 18 weeks)',
    body: join(
      'Dear Waiting List Team,',
      `${waited} As I have waited longer than the 18-week maximum waiting time, I would like to ask to be moved to another provider that could treat me sooner, as set out in the NHS Constitution and the NHS Choice Framework.`,
      ids,
      [`I am willing to travel ${TRAVEL[o.travel]}.`, o.independent ? 'I am happy to be treated at an independent (private) hospital that provides NHS care, at no cost to me.' : 'I would prefer to be treated at an NHS hospital.', clean(o.transport) ? `Travel or transport needs: ${clean(o.transport)}.` : ''].filter(Boolean).join(' '),
      extrasLines(x),
      'I understand a clinician will check whether moving is right for me. If no other provider can be found, please keep me on my current waiting list. Please could you let me know within 2 weeks what happens next, or who else I should contact.',
      contactLines(d),
      signOff(d),
    ),
  }
}

export function icbEscalation(d: Details, x: Extras, o: MoveOpts & { askedOn: string; hospitalName: string }): Message {
  const ids = idBlock(d, x.referral)
  const where = clean(o.hospitalName) || clean(d.hospital) || 'the hospital treating me'
  const asked = o.askedOn ? `On ${longDate(o.askedOn)} I asked ${where} to move my care to a provider with a shorter wait, but I have not been offered an alternative or a clear answer.` : `I have asked ${where} to move my care to a provider with a shorter wait, but I have not been offered an alternative or a clear answer.`
  return {
    subject: 'Waiting over 18 weeks: request for help finding a provider with a shorter wait',
    body: join(
      'Dear Patient Experience Team,',
      `I am writing because I have been waiting more than 18 weeks for consultant-led treatment${x.referral ? `, since ${longDate(x.referral)} (${o.weeks} weeks)` : ''}. ${asked}`,
      'I understand that when the maximum waiting time cannot be met, the integrated care board should take reasonable steps to offer a range of suitable alternative providers. Please could you help me with this.',
      ids,
      [`I am willing to travel ${TRAVEL[o.travel]}.`, o.independent ? 'I am happy to be treated at an independent hospital that provides NHS care.' : 'I would prefer an NHS hospital.', clean(o.transport) ? `Travel or transport needs: ${clean(o.transport)}.` : ''].filter(Boolean).join(' '),
      extrasLines(x),
      contactLines(d),
      signOff(d),
    ),
  }
}

/** mailto: link. Returns '' if the encoded link would be too long for mail apps (about 1,900 characters). */
export function mailto(to: string, m: Message): string {
  const addr = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(to) ? to : ''
  const href = `mailto:${addr}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body.replace(/\n/g, '\r\n'))}`
  return href.length <= 1900 ? href : ''
}

export const asText = (m: Message) => `Subject: ${m.subject}\n\n${m.body}\n`

/**
 * For a carer or family member sending the message for the patient: the message stays in the patient's voice,
 * with a short covering line at the top and a note at the end saying who sent it.
 */
export function withHelper(m: Message, d: Details, helper: string): Message {
  const who = clean(d.name) || 'the patient named below'
  const by = clean(helper) || '[your name]'
  const [first, ...rest] = m.body.split('\n\n')
  const cover = `I am ${by}, and I am helping ${who} with this message, with their permission. The message below is written for them.`
  return { subject: m.subject, body: [first, cover, ...rest, `Sent on their behalf by ${by}.`].join('\n\n') }
}
