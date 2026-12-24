import { lang as language } from "../i18n.ts"

/** The browser reads the film aloud. Nothing is downloaded by Orbe. Some
 * browsers offer voices that run on the servers of their maker, so prefer
 * one installed on the device. */
export type Spoken = "idle" | "speaking" | "done" | "failed"

export function pickVoice<T extends { lang: string; localService: boolean; name: string }>(
  voices: T[],
  wanted = language,
) {
  const home = { es: "es-es", en: "en-gb" }[wanted]
  const score = ({ lang, localService, name }: T) => {
    const code = lang.toLowerCase().replace("_", "-")
    if (code.split("-")[0] !== wanted) return -1
    return (
      (localService ? 40 : 0) +
      (code === home ? 20 : code === wanted ? 12 : 8) +
      (/natural|premium|enhanced|mejorada|neural/i.test(name) ? 10 : 0) -
      // Novelty voices on Apple devices cover many languages at once.
      (/eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i.test(name) ? 15 : 0)
    )
  }
  let best: T | undefined
  for (const v of voices) if (score(v) >= 0 && (!best || score(v) > score(best))) best = v
  return best
}

export function announce(speaking: boolean) {
  window.dispatchEvent(new CustomEvent("orbe:voz", { detail: { hablando: speaking } }))
}

export class Narrator {
  state: Spoken = "idle"
  /** Nobody can hear a voice that never starts. Give up after two. */
  failures = 0
  private token = 0
  private watch?: ReturnType<typeof setTimeout>
  // Chromium forgets the callbacks of a sentence that nobody holds.
  private current?: SpeechSynthesisUtterance

  static get available() {
    return typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined"
  }
  get voice() {
    return Narrator.available ? pickVoice(speechSynthesis.getVoices()) : undefined
  }

  say(text: string, seconds: number, rate = 1) {
    this.stop()
    if (!Narrator.available) {
      this.state = "failed"
      return
    }
    const token = this.token
    const utterance = (this.current = new SpeechSynthesisUtterance(text))
    const { voice } = this
    utterance.lang = voice?.lang ?? { es: "es-ES", en: "en-GB" }[language]
    if (voice) utterance.voice = voice
    utterance.rate = rate
    const finish = (state: Spoken) => {
      if (token !== this.token) return
      clearTimeout(this.watch)
      this.failures = state === "failed" ? this.failures + 1 : 0
      this.state = state
      announce(false)
    }
    utterance.onstart = () => {
      if (token !== this.token) return
      clearTimeout(this.watch)
      this.watch = setTimeout(() => finish("done"), (seconds * 2.6 + 4) * 1000)
    }
    utterance.onend = () => finish("done")
    utterance.onerror = () => finish("failed")
    this.state = "speaking"
    announce(true)
    this.watch = setTimeout(() => finish("failed"), 3500)
    speechSynthesis.speak(utterance)
  }

  stop() {
    this.token++
    clearTimeout(this.watch)
    if (this.current) this.current.onstart = this.current.onend = this.current.onerror = null
    this.current = undefined
    if (this.state === "speaking") {
      speechSynthesis.cancel()
      announce(false)
    }
    this.state = "idle"
  }
}
