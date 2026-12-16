/**
 * Warning-sign checker for texts and emails that claim to be from the NHS.
 * It looks for common scam signs only. It can never prove a message is genuine, and says so.
 */
export type Level = 'red' | 'amber' | 'info'
export interface Sign { level: Level; title: string; detail: string }
export interface ScamResult { signs: Sign[]; links: string[]; verdict: 'warning' | 'check' | 'none' }

const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|cutt\.ly|rb\.gy|shorturl\.at|tiny\.cc|rebrand\.ly|buff\.ly)$/i
const COMMON_TLDS = new Set(['uk', 'com', 'net', 'org', 'info', 'co', 'io', 'ly', 'me', 'app', 'link', 'site', 'online', 'xyz', 'top', 'click', 'live', 'health', 'care', 'biz', 'us', 'cc', 'gd', 'ru', 'cn', 'icu', 'shop', 'support', 'help', 'services', 'digital', 'cloud', 'page', 'web', 'eu', 'at', 'to', 'tk', 'ml', 'ga', 'cf', 'gq', 'vip', 'win', 'work', 'pro', 'net', 'mobi', 'ws'])
const URL_RE = /\b((?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})(\/[^\s<>"')]*)?/gi

export function hostOf(link: string): string {
  try { return new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`).hostname.toLowerCase() } catch { return '' }
}
const isNhs = (h: string) => h === 'nhs.uk' || h.endsWith('.nhs.uk') || h === 'nhs.net' || h.endsWith('.nhs.net')

export function checkMessage(raw: string): ScamResult {
  const text = raw.slice(0, 5000)
  const signs: Sign[] = []
  const add = (level: Level, title: string, detail: string) => { if (!signs.some((s) => s.title === title)) signs.push({ level, title, detail }) }

  if (/\b(pay|payment|paid|fee|charge|card details|card number|bank|sort code|account number|refund|invoice)\b|£\s?\d/i.test(text))
    add('red', 'Asks for money or bank details', 'NHS treatment is free, and the NHS never asks for payment or bank details to keep your place on a waiting list.')
  if (/\b(password|pin|passcode|one[- ]time|verification code|security code|login code|6[- ]digit code)\b/i.test(text))
    add('red', 'Asks for a password or code', 'Never share a password or a code that is sent to you, even if the person says they are from the NHS.')
  if (/\b(09\d{2}|0871|0872|0873|070)\s?\d/.test(text))
    add('red', 'Premium-rate phone number', 'Numbers starting 09, 0871 to 0873 or 070 can cost a lot. Hospitals use ordinary 01, 02 or 03 numbers.')

  const links: string[] = []
  const noEmails = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
  URL_RE.lastIndex = 0
  for (let m; (m = URL_RE.exec(noEmails));) {
    const host = hostOf(m[1])
    const tld = host.split('.').pop() ?? ''
    const looksLikeLink = /^https?:\/\//i.test(m[1]) || host.startsWith('www.') || COMMON_TLDS.has(tld)
    if (!host || !looksLikeLink || links.includes(host)) continue
    links.push(host)
    if (isNhs(host)) add('info', `Link goes to ${host}`, 'This is an NHS web address. Scammers sometimes copy these closely, so check every letter.')
    else if (SHORTENERS.test(host)) add('amber', `Shortened link (${host})`, 'Shortened links hide where they really go. Go to your hospital website yourself instead of tapping it.')
    else if (/nhs/i.test(host)) add('red', `Look-alike web address (${host})`, `This address contains "nhs" but is not an nhs.uk website. That is a common scam trick.`)
    else add('amber', `Link is not an NHS address (${host})`, 'Some hospitals use booking companies, so this can be genuine. Check your hospital\'s own website, or call it, before you tap the link.')
  }

  if (/\b(within (?:\d+|one|two|24|48) hours?|immediately|urgent(?:ly)?|final (?:notice|warning|reminder)|act now|today only|account (?:will be )?(?:suspended|locked)|expires? (?:today|soon))\b/i.test(text))
    add('amber', 'Pressure to act fast', 'Scams try to rush you. Genuine waiting list checks usually give you weeks to reply, and a letter if you do not.')
  if (/\b(you will be removed|lose your place|removed from (?:the|our) (?:waiting )?list|struck off)\b/i.test(text) && /\b(today|now|hours?|immediately)\b/i.test(text))
    add('amber', 'Threat about losing your place', 'Being told you will be removed within hours is a warning sign. If you are worried, call the hospital using the number on its own website.')
  if (/\b(date of birth|dob|mother'?s maiden|national insurance|passport|driving licen[cs]e|home address)\b/i.test(text))
    add('amber', 'Asks for personal details', 'Only give personal details on a page you reached from your hospital\'s own website, or on the phone after you have called the hospital yourself.')
  if (/\b(dear (?:customer|user|patient)|valued (?:customer|patient))\b/i.test(text))
    add('amber', 'Not addressed to you by name', 'Real hospital letters usually use your name. A general greeting can be a sign of a mass scam.')

  const verdict = signs.some((s) => s.level === 'red') ? 'warning' : signs.some((s) => s.level === 'amber') ? 'check' : 'none'
  return { signs, links, verdict }
}
