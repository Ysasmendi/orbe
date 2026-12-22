/** Original chamber score. Each bar is scheduled on the audio clock, independent
 * of render speed. All voices use local CC0 samples, loaded only on first play. */
type Voice =
  | "cello"
  | "viola"
  | "violin"
  | "bass"
  | "flute"
  | "oboe"
  | "horn"
  | "clarinet"
  | "bell"
  | "harp"
  | "pizz"
  | "drum"
type Bank = Record<Voice, [number, number, number][]>
type Theme = {
  name: string
  root: number
  scale: number[]
  tempo: number
  cycles: number[][]
  leads: Voice[]
  pulse: number[]
  melody: number[][]
  meter: number
}
const major = [0, 2, 4, 5, 7, 9, 11],
  dorian = [0, 2, 3, 5, 7, 9, 10],
  minor = [0, 2, 3, 5, 7, 8, 10]
export const themes: Theme[] = [
  {
    name: "La primera luz",
    root: 38,
    scale: dorian,
    tempo: 66,
    meter: 4,
    cycles: [
      [0, 6, 3, 0, 2, 6, 4, 0],
      [2, 3, 6, 0, 2, 3, 4, 4],
      [0, 2, 3, 6, 2, 6, 4, 0],
    ],
    leads: ["clarinet", "flute", "horn", "oboe"],
    pulse: [0, 4, 7, 8, 9, 7, 4, 7],
    melody: [[4, 5, 4, 2], [4, 2], [2, 4, 7], [4], [], [2, 1, 0], [4, 3, 2], [0]],
  },
  {
    name: "El río de jade",
    root: 41,
    scale: major,
    tempo: 56,
    meter: 3,
    cycles: [
      [0, 4, 5, 3, 0, 1, 4, 0],
      [5, 4, 3, 0, 2, 3, 1, 4],
      [0, 3, 4, 2, 5, 3, 4, 0],
    ],
    leads: ["flute", "oboe", "clarinet"],
    pulse: [0, 4, 9, 7, 4, 7],
    melody: [[2, 4, 7], [4, 2], [0, 2, 4], [2], [], [2, 7, 4], [2, 1, 0], [0]],
  },
  {
    name: "Tierras altas",
    root: 35,
    scale: minor,
    tempo: 73,
    meter: 4,
    cycles: [
      [0, 5, 2, 6, 0, 3, 5, 6],
      [3, 5, 2, 6, 3, 5, 6, 4],
      [0, 6, 5, 2, 3, 0, 4, 0],
    ],
    leads: ["horn", "cello", "clarinet", "flute"],
    pulse: [0, 4, 7, 9, 7, 4, 7, 9],
    melody: [[0, 2, 4], [7, 4, 2], [4], [2, 0], [4, 7], [4, 2, 1], [0, 4], [2, 0]],
  },
  {
    name: "Más allá del horizonte",
    root: 36,
    scale: major,
    tempo: 58,
    meter: 4,
    cycles: [
      [3, 0, 5, 4, 3, 0, 1, 4],
      [5, 3, 0, 4, 2, 3, 1, 4],
      [0, 2, 3, 0, 5, 1, 4, 0],
    ],
    leads: ["oboe", "flute", "clarinet", "horn"],
    pulse: [0, 7, 4, 9, 7, 4, 8, 9],
    melody: [[4, 2], [0], [], [2, 4, 7], [7, 4, 2], [2], [4, 2, 1], [0]],
  },
]
const spread: Record<Voice, number> = {
  bass: 0.15,
  cello: 0.26,
  viola: 0.08,
  violin: -0.3,
  harp: -0.42,
  flute: -0.19,
  oboe: 0.2,
  clarinet: -0.08,
  horn: 0.27,
  pizz: 0.29,
  bell: 0.48,
  drum: 0,
}
const notes = (s: Theme, scaleDegree: number) =>
  s.root + 12 * Math.floor(scaleDegree / 7) + s.scale[((scaleDegree % 7) + 7) % 7]
const nearest = (pitch: number, center: number) => pitch + 12 * Math.round((center - pitch) / 12)

function hall(ctx: AudioContext) {
  const node = ctx.createConvolver()
  const n = Math.floor(3.75 * ctx.sampleRate)
  const impulse = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const wave = impulse.getChannelData(side)
    let last = 0
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate
      last = last * 0.58 + (Math.random() * 2 - 1) * 0.42
      wave[i] = last * Math.min(1, Math.max(0, (t - 0.023) * 36)) * Math.exp(-1.68 * t)
    }
  }
  node.buffer = impulse
  return node
}

export class Orchestra {
  private ctx = new AudioContext({ latencyHint: "playback" })
  private main = this.ctx.createGain()
  private stage = this.ctx.createGain()
  private bank?: Bank
  private samples?: AudioBuffer
  private loading?: Promise<void>
  private panners = new Map<Voice, StereoPannerNode>()
  private voices = new Set<AudioBufferSourceNode>()
  private paused = true
  private disposed = false
  private timer?: number
  private nextTime = 0
  private bar = 0
  private change: (index: number) => void
  private variation = 0
  private lead: Voice = "clarinet"
  index = 0

  constructor(change: (index: number) => void) {
    this.change = change
    const ctx = this.ctx
    const dry = ctx.createGain(),
      wet = ctx.createGain()
    dry.gain.value = 0.78
    wet.gain.value = 0.66
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.knee.value = 14
    compressor.ratio.value = 3
    compressor.release.value = 0.4
    const air = ctx.createBiquadFilter()
    air.type = "lowpass"
    air.frequency.value = 7200
    air.Q.value = 0.4
    this.stage.connect(dry).connect(air)
    this.stage.connect(hall(ctx)).connect(wet).connect(air)
    air.connect(compressor).connect(this.main).connect(ctx.destination)
    for (const key of Object.keys(spread) as Voice[]) {
      const pan = ctx.createStereoPanner()
      pan.pan.value = spread[key]
      pan.connect(this.stage)
      this.panners.set(key, pan)
    }
  }

  private async preload() {
    const responses = await Promise.all([fetch("./music/samples.json"), fetch("./music/orchestra.mp3")])
    if (!responses.every((r) => r.ok)) throw new Error("Audio no disponible")
    this.bank = await responses[0].json()
    this.samples = await this.ctx.decodeAudioData(await responses[1].arrayBuffer())
  }

  volume(v: number) {
    this.main.gain.setTargetAtTime(v * 1.35, this.ctx.currentTime, 0.075)
  }

  async play(v: number) {
    this.paused = false
    await this.ctx.resume()
    if (this.disposed) return
    this.main.gain.value = v * 1.35
    this.loading ??= this.preload().catch((e) => {
      this.loading = undefined
      throw e
    })
    await this.loading
    if (this.paused || this.disposed) return
    this.schedule()
    window.clearInterval(this.timer)
    this.timer = window.setInterval(this.schedule, 350)
  }

  pause() {
    this.paused = true
    window.clearInterval(this.timer)
    void this.ctx.suspend()
  }

  skip(delta: number) {
    const now = this.ctx.currentTime
    this.stage.gain.cancelScheduledValues(now)
    this.stage.gain.setTargetAtTime(0.001, now, 0.08)
    for (const source of this.voices) source.stop(now + 0.36)
    this.stage.gain.setTargetAtTime(1, now + 0.4, 0.12)
    this.nextTime = now + 0.46
    this.index = (this.index + delta + themes.length) % themes.length
    this.bar = 0
    this.change(this.index)
    this.schedule()
  }

  private note(
    voice: Voice,
    pitch: number,
    when: number,
    duration: number,
    level: number,
    attack = 0.13,
    release = 0.28,
  ) {
    const bank = this.bank!,
      ctx = this.ctx
    const [root, start, available] = bank[voice].reduce((a, b) =>
      Math.abs(a[0] - pitch) <= Math.abs(b[0] - pitch) ? a : b,
    )
    const source = ctx.createBufferSource()
    const envelope = ctx.createGain()
    source.buffer = this.samples!
    const rate = 2 ** ((pitch - root + (voice === "harp" ? 0.08 : 0)) / 12)
    source.playbackRate.value = rate
    const t = when + Math.random() * 0.031
    const len = Math.min(duration, (available - 0.03) / rate)
    const rise = Math.min(attack, len * 0.34)
    const fall = Math.min(release, len * 0.44)
    const peak = level * (0.93 + 0.13 * Math.random())
    const g = envelope.gain
    g.setValueAtTime(0, t)
    g.linearRampToValueAtTime(peak * 0.9, t + rise)
    g.linearRampToValueAtTime(peak, t + len * 0.5)
    g.linearRampToValueAtTime(peak * 0.82, t + len - fall)
    g.linearRampToValueAtTime(0, t + len)
    source.connect(envelope).connect(this.panners.get(voice)!)
    source.start(t, start)
    source.stop(t + len)
    this.voices.add(source)
    source.onended = () => {
      source.disconnect()
      envelope.disconnect()
      this.voices.delete(source)
    }
  }

  private score(s: Theme, t: number) {
    const phrase = Math.floor(this.bar / 8)
    const j = this.bar % 8
    if (!j) {
      this.variation = phrase === 0 ? 0 : Math.floor(Math.random() * s.cycles.length)
      this.lead = s.leads[phrase % s.leads.length]
    }
    const root = s.cycles[this.variation][j]
    const note = (degree: number, center: number) => nearest(notes(s, degree + root), center)
    const beat = 60 / s.tempo
    const length = s.meter * beat
    const dynamics = [0.76, 0.86, 0.97, 1, 0.62, 0.9, 1, 0.73][phrase]
    const swell = Math.min(0.91, beat * 0.95)
    const air = phrase === 4
    const heavy = phrase === 2 || phrase === 3 || phrase === 6

    if (!air || j % 2 === 0) this.note("bass", note(0, 34), t, length + 0.36, 0.28 * dynamics, 0.55, 0.72)
    this.note("cello", note(0, 48), t + 0.02, length + 0.45, 0.33 * dynamics, 0.39, 0.78)
    if (!air) this.note("viola", note(4, 58), t + 0.1, length + 0.38, 0.25 * dynamics, swell, 0.72)
    if (phrase !== 0 || j >= 2)
      this.note("violin", note(2, 69), t + 0.16, length + 0.42, 0.16 * dynamics, 0.85, 0.77)
    if (heavy) {
      this.note("horn", note(0, 54), t + 0.24, length * 0.91, 0.15, 0.68, 0.82)
      this.note("pizz", note(4, 50), t + length * 0.5, 1.44, 0.19, 0.015, 0.25)
      if (j % 2 === 0) this.note("drum", 36, t, 0.95, 0.27, 0.005, 0.35)
    }

    // Broken chords vary across the eight phrases while the melody returns.
    const base = note(0, 51)
    for (let i = 0; i < s.pulse.length; i++) {
      if (i !== 0 && ((air && i % 3 !== 0) || Math.random() < (heavy ? 0.33 : 0.15))) continue
      const step = s.pulse[(i + (phrase === 3 ? 2 : 0)) % s.pulse.length]
      const pitch = base + notes(s, step + root) - notes(s, root)
      this.note(
        "harp",
        pitch,
        t + beat * i * 0.5,
        Math.min(3.6, length + 0.27 - beat * i * 0.25),
        (i === 0 ? 0.37 : i % 2 === 0 ? 0.24 : 0.17) * dynamics,
        0.012,
        0.55,
      )
    }
    if (j === 0 || (j === 4 && Math.random() < 0.57))
      this.note("bell", note(4, 81), t + beat * 0.55, 3.8, 0.072, 0.022, 0.7)
    if ((phrase !== 0 || j > 0) && (!air || j > 4) && j !== 7) {
      const motif = s.melody[j]
      const center = this.lead === "flute" ? 74 : this.lead === "horn" || this.lead === "cello" ? 58 : 67
      const begin = t + (j % 2 === 0 ? 0.15 : 0) * beat
      const base = note(0, center - 5)
      const unit = length / (motif.length + 1)
      for (let i = 0; i < motif.length; i++) {
        const d = motif[i]
        const pitch = base + notes(s, d + root) - notes(s, root)
        const span = i === motif.length - 1 ? unit * 1.65 : unit * 1.1
        this.note(
          this.lead,
          pitch,
          begin + i * unit,
          span,
          0.28 * dynamics,
          this.lead === "horn" ? 0.32 : 0.14,
          0.32,
        )
      }
    }
    return length
  }

  private schedule = () => {
    if (this.paused || !this.samples || this.disposed) return
    const now = this.ctx.currentTime
    if (this.nextTime < now) this.nextTime = now + 0.055
    while (this.nextTime < now + 1.5) {
      if (this.bar >= 64) {
        this.index = (this.index + 1) % themes.length
        this.change(this.index)
        this.bar = 0
      }
      this.nextTime += this.score(themes[this.index], this.nextTime)
      this.bar++
    }
  }

  destroy() {
    this.disposed = true
    window.clearInterval(this.timer)
    void this.ctx.close()
    this.voices.clear()
  }
}
