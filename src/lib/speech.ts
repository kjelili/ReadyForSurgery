/** Read aloud with the browser's built-in voices (Web Speech API). Works offline on most devices; nothing is sent to us. */

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function'

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return voices.find((v) => v.lang === 'en-GB' && v.localService) ?? voices.find((v) => v.lang === 'en-GB') ?? voices.find((v) => v.lang.startsWith('en'))
}

/** Expands abbreviations that voices often misread. */
export function forSpeech(t: string): string {
  return t.replace(/\bA&E\b/g, 'A and E').replace(/\bGP\b/g, 'G P').replace(/\bNHS\b/g, 'N H S').replace(/\b999\b/g, '9 9 9').replace(/\b111\b/g, '1 1 1')
}

export function speak(text: string, onEnd: () => void): boolean {
  if (!speechSupported()) return false
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(forSpeech(text))
  const v = pickVoice()
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-GB'
  u.rate = 0.95
  u.onend = onEnd
  u.onerror = onEnd
  synth.speak(u)
  return true
}

export function stopSpeaking() { if (speechSupported()) window.speechSynthesis.cancel() }
