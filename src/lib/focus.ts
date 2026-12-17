/**
 * "This week": one clear, general next step, based on how long until the operation.
 * General preparation only. It never gives eating, drinking or medicine instructions:
 * it points people back to their hospital's own instructions.
 */
import { GENERAL } from '../data/content'

export interface Focus { title: string; text: string; href: string; link: string }

const daysBetween = (a: string, b: string) => {
  const p = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
  return Math.round((p(b) - p(a)) / 86_400_000)
}
/** ISO week number, so the tip changes every Monday. */
export function isoWeek(iso: string): number {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - y.getTime()) / 86_400_000 + 1) / 7)
}

export function weeklyFocus(today: string, surgery: string, opts: { easy: boolean; forOther: boolean }): Focus {
  const y = opts.forOther
    ? { your: 'their', Your: 'Their', you: 'they', You: 'They', obj: 'them', are: 'are' }
    : { your: 'your', Your: 'Your', you: 'you', You: 'You', obj: 'you', are: 'are' }
  const d = surgery ? daysBetween(today, surgery) : null
  if (d !== null && d < 0) return { title: 'Has the date changed?', text: `The operation date saved here has passed. If it was moved, add the new date so ${y.your} reminders are right.`, href: '#wait/sDate', link: 'Update the date' }
  if (d === 0) return { title: 'Today is the day', text: `Follow the hospital's instructions about eating, drinking and medicines. Take ${y.your} hospital card, ${y.your} medicines in their boxes and something to do while ${y.you} wait.`, href: '#card', link: 'Open the hospital card' }
  if (d === 1) return { title: 'Tomorrow', text: `Read the hospital letter again for the arrival time and the eating, drinking and medicine instructions. Pack ${y.your} bag tonight and check ${y.your} lift is confirmed.`, href: '#letter', link: 'Read a letter' }
  if (d !== null && d <= 7) return { title: 'This week: get ready to go in', text: `Pack ${y.your} bag, confirm ${y.your} lift home and whether someone needs to stay with ${y.obj} afterwards. Check the hospital letter for when to arrive.`, href: '#todo', link: 'See the checklist' }
  if (d !== null && d <= 28) return { title: 'This week: arrange help at home', text: `Line up ${y.your} lift home, time off work and help with shopping, pets or caring. If ${y.you} have questions about medicines, ask the hospital or a pharmacist. Don't change them on ${opts.forOther ? 'their' : 'your'} own.`, href: '#todo', link: 'See the checklist' }
  if (d !== null && d <= 56) return { title: 'This week: build strength', text: `There's still time to make a real difference. Walk a little further each day, and if ${y.you} smoke, contact the free local stop smoking service now.`, href: '#prepare', link: 'Read the advice' }
  const tip = GENERAL[isoWeek(today) % GENERAL.length]
  const body = opts.easy ? tip.e : tip.d
  const first = body.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? body
  return { title: `This week: ${tip.t.charAt(0).toLowerCase()}${tip.t.slice(1)}`, text: first, href: '#prepare', link: 'Read more' }
}
