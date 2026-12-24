import { Ambience } from "./ambience.ts"
import { arrange, barSeconds, duration, themes } from "./score.ts"
import type { SoundLocation } from "./score.ts"
import { Soundstage } from "./soundstage.ts"
import { clamp } from "./geo.ts"
import { onSoften } from "./soften.ts"
import { Journey } from "./journey.ts"
import type { Bar } from "./journey.ts"
import { loadPlaces } from "./places.ts"

export function mastering(ctx: BaseAudioContext) {
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -16
  compressor.knee.value = 12
  compressor.ratio.value = 3
  compressor.attack.value = 0.008
  compressor.release.value = 0.38
  const master = ctx.createGain()
  master.gain.value = 0.94
  compressor.connect(master).connect(ctx.destination)
  return compressor
}

/** Index of the score that composes itself along the way. */
export const LIVING = -1

/** The transport uses audio time, completely independent of frame rate. The
 * score is scheduled a bar at a time so long flights can change the arrangement. */
export class Orchestra {
  private ctx = new AudioContext({ latencyHint: "playback" })
  private destination = this.ctx.createGain()
  private output = mastering(this.ctx)
  private unsubscribe: () => void
  private stage = new Soundstage(this.ctx, this.destination)
  private ambience?: Ambience
  private loading?: Promise<void>
  private paused = true
  private disposed = false
  private listening = false
  private wind = 0
  private loudness = 0
  private journey = new Journey()
  /** Bars of the living score that are sounding or about to. */
  private written: { bar: Bar; at: number }[] = []
  private after = 0
  private timer?: number
  private idle?: number
  private start = 0
  private elapsed = 0
  private bar = 0
  private cycle = 0
  private change: (index: number) => void
  private where: () => SoundLocation
  index = LIVING

  constructor(change: (index: number) => void, where: () => SoundLocation) {
    this.change = change
    this.where = where
    this.destination.connect(this.output)
    // Step back quickly for a voice, and return without a jolt.
    this.unsubscribe = onSoften((level) => {
      const { gain } = this.destination
      gain.setTargetAtTime(level, this.ctx.currentTime, level < gain.value ? 0.16 : 0.7)
    })
  }

  get progress() {
    if (this.index === LIVING) return 0
    return this.paused
      ? this.elapsed
      : clamp(this.ctx.currentTime - this.start, 0, duration(themes[this.index]))
  }

  /** Bar of the living score that sounds now, and the beats played so far. */
  get reading() {
    if (this.paused || this.index !== LIVING) return
    const now = this.ctx.currentTime
    const current = this.written.filter(({ at }) => at <= now).at(-1)
    if (!current) return
    const { bar, at } = current
    return { ...bar, beats: (bar.index + Math.min(1, (now - at) / bar.seconds)) * bar.plan.beats }
  }

  volume(v: number) {
    this.loudness = v
    this.stage.mix.gain.setTargetAtTime(v * 1.32, this.ctx.currentTime, 0.055)
    this.breeze()
  }

  // One volume for everything. The ambience has its own level within it.
  private breeze() {
    this.ambience?.mix.gain.setTargetAtTime(this.wind * this.loudness * 1.79, this.ctx.currentTime, 0.14)
  }

  async play(v: number) {
    window.clearTimeout(this.idle)
    void loadPlaces()
    await this.ctx.resume()
    if (this.disposed) return
    this.loading ??= this.stage.load().catch((e) => {
      this.loading = undefined
      this.tick()
      throw e
    })
    await this.loading
    if (this.disposed) return
    this.volume(v)
    this.paused = false
    this.seek(this.elapsed)
  }

  pause() {
    this.elapsed = this.progress
    this.paused = true
    this.stage.stop()
    this.stage.mix.gain.setTargetAtTime(0, this.ctx.currentTime, 0.055)
    this.tick()
  }

  /** The ambience can also be heard on its own, with the music paused. */
  async environment(v: number, volume = this.loudness) {
    this.listening = v > 0
    this.wind = v
    this.loudness = volume
    if (v) {
      void loadPlaces()
      window.clearTimeout(this.idle)
      await this.ctx.resume()
      if (this.disposed) return
      this.ambience ??= new Ambience(this.ctx, this.destination)
    }
    this.breeze()
    this.tick()
  }

  /** Copy of what is playing, for a recording. */
  tap() {
    const stream = this.ctx.createMediaStreamDestination()
    this.output.connect(stream)
    return { stream: stream.stream, close: () => this.output.disconnect(stream) }
  }

  choose(index: number) {
    this.index = index
    this.change(index)
    this.seek(0)
  }

  /** The living score comes before the six pieces, in a circle. */
  skip(delta: number) {
    const n = themes.length + 1
    this.choose(((this.index + 1 + delta + n) % n) - 1)
  }

  seek(seconds: number) {
    if (this.index === LIVING) {
      this.elapsed = 0
      this.written = []
      if (this.paused) return
      this.stage.stop()
      this.after = this.ctx.currentTime + 0.22
      this.tick()
      return
    }
    const s = themes[this.index]
    this.elapsed = clamp(seconds, 0, duration(s) - 0.1)
    if (this.paused) return
    this.stage.stop()
    this.start = this.ctx.currentTime + 0.19 - this.elapsed
    this.bar = Math.floor(this.elapsed / barSeconds(s))
    this.tick()
  }

  private tick() {
    window.clearInterval(this.timer)
    window.clearTimeout(this.idle)
    if (this.disposed) return
    if (this.paused && !this.listening) {
      this.idle = window.setTimeout(() => void this.ctx.suspend(), 820)
      return
    }
    this.schedule()
    this.timer = window.setInterval(this.schedule, 350)
  }

  private schedule = () => {
    if (this.disposed) return
    const scene = this.where()
    if (this.listening) this.ambience?.update(scene)
    if (this.paused) return
    const now = this.ctx.currentTime
    if (this.index === LIVING) {
      // A background tab may wake up late. Go on from now, without a rush.
      if (this.after < now) this.after = now + 0.08
      while (this.after < now + 1.45) {
        const bar = this.journey.next(scene)
        this.stage.bar(bar.notes, this.after)
        this.written.push({ bar, at: this.after })
        this.after += bar.seconds
      }
      if (this.written.length > 6) this.written.splice(0, this.written.length - 6)
      return
    }
    let s = themes[this.index]
    if (now - this.start >= duration(s)) {
      this.start = Math.max(now - 1, this.start + duration(s))
      this.index = (this.index + 1) % themes.length
      if (!this.index) this.cycle++
      this.change(this.index)
      s = themes[this.index]
      this.bar = 0
    }
    const length = barSeconds(s)
    this.bar = Math.max(this.bar, Math.floor((now - this.start) / length))
    while (this.start + this.bar * length < now + 1.45 && this.bar < s.form.length * 8) {
      this.stage.bar(arrange(s, this.bar, scene, this.cycle), this.start + this.bar * length)
      this.bar++
    }
  }

  destroy() {
    this.disposed = true
    this.unsubscribe()
    window.clearInterval(this.timer)
    window.clearTimeout(this.idle)
    void this.ctx.close()
  }
}
