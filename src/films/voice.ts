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
  private source?: string
  private loading?: AbortController
  private position = 0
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

  // A slow connection can take longer than the stall timeout to receive
  // a complete film. Keep waiting while new bytes are actually arriving.
  private async receive(response: Response, signal: AbortSignal) {
    if (!response.body) return response.blob()
    const reader = response.body.getReader()
    const chunks: BlobPart[] = []
    for (;;) {
      const { done, value } = await reader.read()
      if (done || signal.aborted) break
      chunks.push(value)
      if (this.requested) {
        this.clearWatch()
        this.waiting()
      }
    }
    return new Blob(chunks, { type: "audio/mpeg" })
  }

  /** The public host can answer Range with the entire MP3 and HTTP 200.
   * Chrome then reports a seekable range of zero even after buffering the
   * complete file. A local URL makes that same recording seekable offline
   * and on the first visit, with only one request per film. */
  private async download(id: string, audio: HTMLAudioElement, signal: AbortSignal) {
    try {
      const response = await fetch(recording(id), { signal })
      if (response.status !== 200) throw new Error("Incomplete recording")
      const data = await this.receive(response, signal)
      if (signal.aborted || this.audio !== audio) return
      this.loading = undefined
      if (data.size === 0) throw new Error("Empty recording")
      this.source = URL.createObjectURL(data)
      audio.src = this.source
      if (this.requested) this.start(audio)
    } catch {
      if (!signal.aborted && this.audio === audio) this.fail()
    }
  }

  private prepare(id: string) {
    const audio = new Audio()
    audio.preload = "none"
    audio.addEventListener("error", this.fail)
    audio.addEventListener("playing", this.ready)
    audio.addEventListener("seeked", this.ready)
    audio.addEventListener("waiting", this.waiting)
    this.audio = audio
    this.loading = new AbortController()
    // Request playback during the gesture, before the asynchronous fetch.
    // Attaching the real source cancels this pending play in some browsers.
    void audio.play().catch(() => {})
    void this.download(id, audio, this.loading.signal)
  }

  private start(audio: HTMLAudioElement) {
    const generation = this.generation
    audio.currentTime = this.position
    void audio
      .play()
      .then(this.ready)
      .catch((error: unknown) => {
        if (generation !== this.generation) return
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          // Keep the loaded file so Retry can play synchronously on iOS.
          this.pause()
          this.onFailure()
        } else this.fail()
      })
  }

  play(id: string, time: number) {
    ++this.generation
    this.position = time
    this.requested = true
    this.waiting()
    try {
      // While loading, a new seek only updates the requested position.
      if (!this.audio) this.prepare(id)
      else if (this.source) this.start(this.audio)
    } catch {
      this.fail()
    }
  }

  /** Buffering freezes both picture and subtitles at the same instant.
   * End padding in the MP3 may differ by a few milliseconds. */
  time(previous: number, duration: number) {
    const audio = this.audio
    if (!audio || !this.source || audio.seeking || audio.readyState === 0) return previous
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
    this.loading?.abort()
    this.loading = undefined
    this.audio = undefined
    audio.removeEventListener("error", this.fail)
    audio.removeEventListener("playing", this.ready)
    audio.removeEventListener("seeked", this.ready)
    audio.removeEventListener("waiting", this.waiting)
    audio.removeAttribute("src")
    audio.load()
    if (this.source) URL.revokeObjectURL(this.source)
    this.source = undefined
  }
}
