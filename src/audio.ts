import { Ambience } from "./ambience.ts"
import { arrange, barSeconds, duration, themes } from "./score.ts"
import type { SoundLocation } from "./score.ts"
import { Soundstage } from "./soundstage.ts"
import { clamp } from "./geo.ts"
import { onSoften } from "./soften.ts"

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

/** The transport uses audio time, completely independent of frame rate. The
 * score is scheduled a bar at a time so long flights can change the arrangement. */
export class Orchestra {
  private ctx = new AudioContext({ latencyHint: "playback" })
  private destination = this.ctx.createGain()
  private unsubscribe: () => void
  private stage = new Soundstage(this.ctx, this.destination)
  private ambience?: Ambience
  private loading?: Promise<void>
  private paused = true
  private disposed = false
  private listening = false
  private timer?: number
  private idle?: number
  private start = 0
  private elapsed = 0
  private bar = 0
  private cycle = 0
  private change: (index: number) => void
  private where: () => SoundLocation
  index = 0

  constructor(change: (index: number) => void, where: () => SoundLocation) {
    this.change = change
    this.where = where
    this.destination.connect(mastering(this.ctx))
    // Step back quickly for a voice, and return without a jolt.
    this.unsubscribe = onSoften((level) => {
      const { gain } = this.destination
      gain.setTargetAtTime(level, this.ctx.currentTime, level < gain.value ? 0.16 : 0.7)
    })
  }

  get progress() {
    return this.paused
      ? this.elapsed
      : clamp(this.ctx.currentTime - this.start, 0, duration(themes[this.index]))
  }

  volume(v: number) {
    this.stage.mix.gain.setTargetAtTime(v * 1.32, this.ctx.currentTime, 0.055)
  }

  async play(v: number) {
    window.clearTimeout(this.idle)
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
    this.volume(0)
    this.tick()
  }

  async environment(v: number) {
    this.listening = v > 0
    if (v) {
      window.clearTimeout(this.idle)
      await this.ctx.resume()
      if (this.disposed) return
      this.ambience ??= new Ambience(this.ctx, this.destination)
    }
    this.ambience?.mix.gain.setTargetAtTime(v, this.ctx.currentTime, 0.14)
    this.tick()
  }

  skip(delta: number) {
    this.index = (this.index + delta + themes.length) % themes.length
    this.change(this.index)
    this.seek(0)
  }

  seek(seconds: number) {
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
