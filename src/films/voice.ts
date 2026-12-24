import { lang } from "../i18n.ts"
import type { Language } from "../i18n.ts"

export function recording(id: string, language: Language = lang) {
  return "./films/voice/" + language + "/" + id + ".mp3"
}

export function announce(speaking: boolean) {
  window.dispatchEvent(new CustomEvent("orbe:voz", { detail: { hablando: speaking } }))
}

/** A single recording for the entire film. It includes the silences between
 * shots. No download until the visitor actually starts listening. */
export class Narrator {
  private audio?: HTMLAudioElement
  private speaking = false
  private requested = false
  private stalled?: ReturnType<typeof setTimeout>
  private generation = 0
  private onFailure: () => void

  constructor(onFailure: () => void) {
    this.onFailure = onFailure
  }

  static get available() {
    return typeof Audio !== "undefined"
  }

  private clearWatch() {
    clearTimeout(this.stalled)
    this.stalled = undefined
  }

  private fail = () => {
    this.close()
    this.onFailure()
  }

  private waiting = () => {
    if (!this.requested) return
    this.speak(false)
    // An unreachable file should leave a watchable, subtitled film.
    this.stalled ??= setTimeout(this.fail, 12000)
  }

  private ready = () => {
    const audio = this.audio
    if (audio && !audio.paused && !audio.seeking && audio.readyState >= 3) this.clearWatch()
  }

  private prepare(id: string) {
    const audio = new Audio()
    audio.preload = "none"
    audio.addEventListener("error", this.fail)
    audio.addEventListener("playing", this.ready)
    audio.addEventListener("seeked", this.ready)
    audio.addEventListener("waiting", this.waiting)
    audio.src = recording(id)
    this.audio = audio
    return audio
  }

  /** Play inside the click handler, including on iOS. A seek or pause can
   * invalidate a pending play promise before the first byte has arrived. */
  play(id: string, time: number) {
    const generation = ++this.generation
    try {
      const audio = this.audio ?? this.prepare(id)
      this.requested = true
      this.waiting()
      audio.currentTime = time
      void audio
        .play()
        .then(this.ready)
        .catch(() => {
          if (generation === this.generation) this.fail()
        })
    } catch {
      this.fail()
    }
  }

  /** Buffering freezes both picture and subtitles at the same instant.
   * End padding in the MP3 may differ by a few milliseconds. */
  time(previous: number, duration: number) {
    const audio = this.audio
    if (!audio || audio.seeking || audio.readyState === 0) return previous
    return audio.ended ? duration : Math.min(duration, audio.currentTime)
  }

  speak(inCue: boolean) {
    const audio = this.audio
    const speaking = !!audio && inCue && !audio.paused && !audio.seeking && audio.readyState >= 3
    if (speaking !== this.speaking) {
      this.speaking = speaking
      announce(speaking)
    }
  }

  pause() {
    ++this.generation
    this.requested = false
    this.clearWatch()
    this.audio?.pause()
    this.speak(false)
  }

  close() {
    this.pause()
    const audio = this.audio
    if (!audio) return
    this.audio = undefined
    audio.removeEventListener("error", this.fail)
    audio.removeEventListener("playing", this.ready)
    audio.removeEventListener("seeked", this.ready)
    audio.removeEventListener("waiting", this.waiting)
    audio.removeAttribute("src")
    audio.load()
  }
}
