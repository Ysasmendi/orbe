import { noiseLoop } from "./soundstage.ts"
import type { SoundLocation } from "./score.ts"
import { landscapeSound } from "./score.ts"

/** One looping stereo bed through independently modulated bands. Slow
 * envelopes follow the camera, so coastlines have no on/off edge. */
export class Ambience {
  private ctx: BaseAudioContext
  readonly mix: GainNode
  private wind: AudioParam
  private gust: AudioParam
  private waves: AudioParam
  private foam: AudioParam
  private rumble: AudioParam
  private storm = 0

  constructor(ctx: BaseAudioContext, destination: AudioNode) {
    this.ctx = ctx
    this.mix = ctx.createGain()
    this.mix.gain.value = 0
    this.mix.connect(destination)
    const noise = noiseLoop(ctx, 8.19)
    const band = (hz: number, q: number, rate: number, depth: number, offset: number) => {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      source.playbackRate.value = 0.87 + offset * 0.13
      const filter = ctx.createBiquadFilter()
      filter.type = "bandpass"
      filter.frequency.value = hz
      filter.Q.value = q
      const pulse = ctx.createGain()
      pulse.gain.value = 1 - depth
      const fader = ctx.createGain()
      fader.gain.value = 0
      source.connect(filter).connect(pulse).connect(fader).connect(this.mix)
      if (rate) {
        const sway = ctx.createOscillator()
        const amount = ctx.createGain()
        sway.frequency.value = rate
        amount.gain.value = depth
        sway.connect(amount).connect(pulse.gain)
        sway.start()
      }
      source.start(0, offset)
      return fader.gain
    }
    this.wind = band(215, 0.64, 0.082, 0.23, 1.32)
    this.gust = band(830, 1.26, 0.051, 0.39, 3.54)
    this.waves = band(368, 0.59, 0.117, 0.4, 2.4)
    this.foam = band(2640, 0.89, 0.113, 0.43, 4.6)
    this.rumble = band(65, 1.21, 0.66, 0.23, 5.51)
    this.storm = ctx.currentTime + 30 + Math.random() * 40
  }

  update(scene: SoundLocation) {
    const t = this.ctx.currentTime
    const { orbit, water, peaks, flight, ice } = landscapeSound(scene)
    const reach = 1 - 0.9 * orbit
    this.wind.setTargetAtTime((0.26 + 0.2 * peaks + 0.08 * flight - 0.1 * water) * reach, t, 1.4)
    this.gust.setTargetAtTime((0.047 + 0.079 * peaks + 0.047 * ice + 0.04 * flight) * reach, t, 1.8)
    this.waves.setTargetAtTime(0.32 * water, t, 1.46)
    this.foam.setTargetAtTime(0.058 * water, t, 1.6)
    if (t >= this.storm && orbit < 0.22 && water < 0.64) {
      const gain = 0.52 + 0.26 * Math.random()
      const a = this.rumble
      a.setValueAtTime(0, t)
      a.linearRampToValueAtTime(gain, t + 0.42)
      a.linearRampToValueAtTime(gain * 0.6, t + 1.35)
      a.linearRampToValueAtTime(gain * 0.86, t + 1.96)
      a.exponentialRampToValueAtTime(0.0001, t + 8.9)
      this.storm = t + 65 + Math.random() * 135
    }
  }
}
