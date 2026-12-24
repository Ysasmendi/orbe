import { noiseLoop } from "./soundstage.ts"
import type { SoundLocation } from "./score.ts"
import { landscapeSound } from "./score.ts"
import { clamp, smooth } from "./geo.ts"

const TAU = 2 * Math.PI
const between = (a: number, b: number) => a + Math.random() * (b - a)

/** What can be heard in a place, in the order of the mix. */
export function heard(scene: SoundLocation) {
  const s = landscapeSound(scene)
  const land = 1 - s.water
  const warm = 1 - smooth(38, 56, Math.abs(scene.lat))
  const levels = {
    viento: (0.26 + 0.24 * s.peaks + 0.1 * s.dry + 0.06 * s.flight - 0.1 * s.green) * (1 - 0.9 * s.orbit),
    olas: s.surf,
    "mar abierto": s.water * (1 - s.surf),
    río: s.river * (1 - 0.6 * s.peaks),
    lluvia: s.green * land * (1 - smooth(12, 24, Math.abs(scene.lat))) * 0.7,
    grillos: Math.max(s.green, 0.35 * s.dry) * s.night * warm * (1 - s.peaks),
    pájaros: s.green * (1 - s.night) * (1 - s.peaks) * (1 - smooth(60, 600, scene.range)),
    hielo: s.ice * (1 - s.water * 0.4),
    volcán: s.volcano,
  }
  return { ...s, levels }
}
export type Sound = keyof ReturnType<typeof heard>["levels"]
export const audible = (scene: SoundLocation) => {
  const { levels } = heard(scene)
  return (Object.keys(levels) as Sound[]).filter((k) => levels[k] > (k === "viento" ? 0.1 : 0.2))
}

/** Fill a loop with many short events that wrap around its end. */
function grains(ctx: BaseAudioContext, length: number, write: (add: Grain) => void) {
  const rate = ctx.sampleRate
  const n = Math.floor(length * rate)
  const buffer = ctx.createBuffer(1, n, rate)
  const wave = buffer.getChannelData(0)
  write((at, seconds, shape) => {
    const from = Math.floor(at * rate),
      count = Math.floor(seconds * rate)
    for (let i = 0; i < count; i++) wave[(from + i) % n] += shape(i / rate, i / count)
  })
  return buffer
}
type Grain = (at: number, seconds: number, shape: (t: number, u: number) => number) => void

// Running water is mostly the ringing of air bubbles, higher when they are
// small, whose pitch rises a little as they reach the surface.
const brook = (ctx: BaseAudioContext) =>
  grains(ctx, 7.3, (add) => {
    for (let k = 0; k < 780; k++) {
      const hz = 330 * 2 ** (between(0, 1) ** 1.4 * 3)
      const decay = between(9, 18) * (hz / 700) ** 0.6
      const level = 0.16 * between(0.2, 1) ** 2 * (500 / hz) ** 0.35
      const bend = between(0.4, 3)
      add(between(0, 7.3), Math.min(0.32, 5 / decay), (t, u) => {
        return (
          level *
          Math.min(1, t * 500) *
          (1 - u) *
          Math.exp(-decay * t) *
          Math.sin(TAU * hz * t * (1 + bend * t))
        )
      })
    }
  })

const rainfall = (ctx: BaseAudioContext) =>
  grains(ctx, 5.7, (add) => {
    for (let k = 0; k < 1500; k++) {
      const hz = between(900, 5200)
      const level = 0.09 * between(0.15, 1) ** 3
      add(between(0, 5.7), 0.014, (t, u) => level * (1 - u) ** 3 * Math.sin(TAU * hz * t))
    }
  })

// A few insects at different distances. Each keeps its own rhythm.
const insects = (ctx: BaseAudioContext) =>
  grains(ctx, 8, (add) => {
    for (const [hz, period, pulses, level] of [
      [4150, 0.8, 3, 0.05],
      [4480, 1, 4, 0.032],
      [3820, 1.6, 2, 0.026],
      [5100, 0.5, 2, 0.012],
    ]) {
      for (let at = 0; at < 7.99; at += period) {
        for (let p = 0; p < pulses; p++) {
          add(
            at + hz / 9000 + p * 0.042,
            0.028,
            (t, u) => level * Math.sin(Math.PI * u) ** 2 * Math.sin(TAU * hz * t),
          )
        }
      }
    }
  })

type Bed = { gain: AudioParam; pan: AudioParam; filter?: BiquadFilterNode }

/** Wind, water and life around the camera. The beds are loops, whereas waves,
 * gusts, birds, cracks in the ice and thunder are separate events, each with
 * its own moment and position. Everything is synthesized on the device. */
export class Ambience {
  private ctx: BaseAudioContext
  readonly mix: GainNode
  private noise: AudioBuffer
  private wind: Bed
  private hiss: Bed
  private whistle: Bed
  private swell: Bed
  private rumble: Bed
  private brook?: Bed
  private rain?: Bed[]
  private insects?: Bed
  private next = { gust: 0, wave: 0, bird: 0, crack: 0, thunder: 0 }

  constructor(ctx: BaseAudioContext, destination: AudioNode) {
    this.ctx = ctx
    this.mix = ctx.createGain()
    this.mix.gain.value = 0
    this.mix.connect(destination)
    this.noise = noiseLoop(ctx, 8.19)
    this.wind = this.bed(this.noise, 0.81, ["bandpass", 215, 0.64])
    this.hiss = this.bed(this.noise, 1, ["bandpass", 830, 1.1])
    this.whistle = this.bed(this.noise, 0.93, ["bandpass", 520, 19])
    this.swell = this.bed(this.noise, 0.7, ["lowpass", 310, 0.5])
    this.rumble = this.bed(this.noise, 0.6, ["lowpass", 74, 0.9])
    this.next.thunder = ctx.currentTime + between(30, 70)
  }

  private bed(buffer: AudioBuffer, speed: number, shape?: [BiquadFilterType, number, number]): Bed {
    const { ctx } = this
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.playbackRate.value = speed
    const fader = ctx.createGain()
    fader.gain.value = 0
    const pan = ctx.createStereoPanner()
    let filter: BiquadFilterNode | undefined
    if (shape) {
      filter = ctx.createBiquadFilter()
      ;[filter.type, filter.frequency.value, filter.Q.value] = shape
      source.connect(filter).connect(fader)
    } else source.connect(fader)
    fader.connect(pan).connect(this.mix)
    source.start(0, Math.random() * buffer.duration)
    return { gain: fader.gain, pan: pan.pan, filter }
  }

  /** A single sound made of filtered noise, or of a gliding tone. */
  private event(
    at: number,
    level: [number, number][],
    pan: number,
    source: { noise: [BiquadFilterType, number, number][] } | { tone: [number, number][] },
  ) {
    const { ctx } = this
    const end = at + level[level.length - 1][0]
    const fader = ctx.createGain()
    fader.gain.setValueAtTime(0, at)
    for (const [t, v] of level) fader.gain.linearRampToValueAtTime(v, at + t)
    const place = ctx.createStereoPanner()
    place.pan.value = clamp(pan, -1, 1)
    fader.connect(place).connect(this.mix)
    let voice: AudioScheduledSourceNode
    if ("tone" in source) {
      const osc = ctx.createOscillator()
      source.tone.forEach(([t, hz], i) => {
        if (i) osc.frequency.exponentialRampToValueAtTime(hz, at + t)
        else osc.frequency.setValueAtTime(hz, at)
      })
      osc.connect(fader)
      osc.start(at)
      voice = osc
    } else {
      const player = ctx.createBufferSource()
      player.buffer = this.noise
      player.loop = true
      const filter = ctx.createBiquadFilter()
      source.noise.forEach(([type, hz, t], i) => {
        if (i) filter.frequency.exponentialRampToValueAtTime(hz, at + t)
        else {
          filter.type = type
          filter.frequency.setValueAtTime(hz, at)
        }
      })
      filter.Q.value = 0.6
      player.connect(filter).connect(fader)
      player.start(at, Math.random() * 8)
      voice = player
    }
    voice.stop(end + 0.05)
    voice.onended = () => {
      voice.disconnect()
      fader.disconnect()
      place.disconnect()
    }
  }

  update(scene: SoundLocation) {
    const { ctx, next } = this
    const t = ctx.currentTime
    const { levels, orbit, peaks, dry, water, green, night } = heard(scene)
    const set = (bed: Bed | undefined, level: number, pan = 0, slow = 1.5) => {
      bed?.gain.setTargetAtTime(level, t, slow)
      bed?.pan.setTargetAtTime(pan, t, 1.2)
    }
    const shore = scene.shore ?? 0
    const { viento } = levels
    // Gusts wander at random: no two are alike and none keeps time.
    if (t >= next.gust) {
      const force = between(0.55, 1.25)
      const slow = between(1.1, 2.6)
      set(this.wind, viento * force, between(-0.25, 0.25), slow)
      this.wind.filter!.frequency.setTargetAtTime(150 + 150 * force + 90 * peaks, t, slow)
      set(this.hiss, viento * (0.1 + 0.16 * dry + 0.06 * levels.hielo) * force ** 2, between(-0.6, 0.6), slow)
      this.hiss.filter!.frequency.setTargetAtTime(700 + 900 * dry + 1500 * levels.hielo, t, slow)
      set(this.whistle, 0.8 * peaks * (1 - orbit) * Math.max(0, force - 0.7), between(-0.5, 0.5), slow)
      this.whistle.filter!.frequency.setTargetAtTime(between(380, 760), t, slow)
      next.gust = t + between(1.6, 4.2)
    }
    set(this.swell, 0.3 * levels["mar abierto"] + 0.16 * levels.olas, shore * 0.4)
    set(this.rumble, 0.9 * levels.volcán * between(0.7, 1), 0, 0.9)
    // Loops of grains take a moment to prepare: only where they are heard.
    if (levels.río > 0.05) this.brook ??= this.bed(brook(ctx), 1)
    if (levels.lluvia > 0.05) {
      const drops = this.rain ? undefined : rainfall(ctx)
      if (drops) this.rain = [this.bed(drops, 1), this.bed(drops, 0.94)]
    }
    if (levels.grillos > 0.05) this.insects ??= this.bed(insects(ctx), 1)
    set(this.brook, 0.62 * levels.río, 0.7 * (scene.bank ?? 0))
    this.rain?.forEach((side, i) => set(side, 0.36 * levels.lluvia, i ? 0.75 : -0.75, 4))
    set(this.insects, 0.55 * levels.grillos, 0.2, 2.5)

    // Each wave swells, breaks and drains away on the side of the sea.
    if (t >= next.wave) {
      const surf = levels.olas
      if (surf > 0.08) {
        const size = surf * between(0.55, 1.1)
        const rise = between(1.3, 2.2)
        const side = shore * 0.75 + between(-0.25, 0.25)
        this.event(
          t,
          [
            [rise, 0.3 * size],
            [rise + 0.5, 0.2 * size],
            [rise + 4, 0],
          ],
          side,
          {
            noise: [
              ["lowpass", 260, 0],
              ["lowpass", 1500, rise],
              ["lowpass", 330, rise + 3.6],
            ],
          },
        )
        this.event(
          t + rise - 0.2,
          [
            [0.35, 0.075 * size],
            [1.2, 0.045 * size],
            [4.4, 0],
          ],
          side + between(-0.15, 0.15),
          {
            noise: [
              ["highpass", 1700, 0],
              ["highpass", 3900, 4],
            ],
          },
        )
      }
      next.wave = t + between(4.4, 8.5)
    }
    // Two or three soft whistles, never the call of one real species.
    if (t >= next.bird) {
      if (levels.pájaros > 0.15 && Math.random() < 0.75) {
        const hz = between(2300, 3900)
        const side = between(-0.9, 0.9)
        const force = 0.02 * levels.pájaros * between(0.35, 1)
        let at = t + between(0, 0.6)
        for (let i = Math.floor(between(2, 5)); i > 0; i--) {
          const long = between(0.07, 0.17)
          const lift = between(0.82, 1.24)
          this.event(
            at,
            [
              [long * 0.3, force],
              [long, 0],
            ],
            side,
            {
              tone: [
                [0, hz],
                [long * 0.6, hz * lift],
                [long, hz * between(0.9, 1.05)],
              ],
            },
          )
          at += long + between(0.05, 0.16)
        }
      }
      next.bird = t + between(1.4, 6)
    }
    // Floating ice bends sound: the high part of a crack arrives first.
    if (t >= next.crack) {
      if (levels.hielo > 0.3 && peaks < 0.6) {
        const force = 0.055 * levels.hielo * between(0.3, 1)
        this.event(
          t,
          [
            [0.004, force],
            [0.09, force * 0.4],
            [0.75, 0],
          ],
          between(-0.9, 0.9),
          {
            tone: [
              [0, between(2600, 4200)],
              [0.1, 620],
              [0.75, between(150, 230)],
            ],
          },
        )
      }
      next.crack = t + between(6, 21)
    }
    if (t >= next.thunder) {
      if (orbit < 0.22 && water < 0.64 && dry < 0.6 && levels.hielo < 0.5) {
        const force = between(0.3, 0.55) * (0.6 + 0.4 * Math.max(green, night))
        this.event(
          t,
          [
            [0.4, force],
            [1.3, force * 0.55],
            [1.9, force * 0.85],
            [4, force * 0.3],
            [8.5, 0],
          ],
          between(-0.6, 0.6),
          {
            noise: [
              ["lowpass", 240, 0],
              ["lowpass", 62, 8],
            ],
          },
        )
      }
      next.thunder = t + between(65, 200)
    }
  }
}
