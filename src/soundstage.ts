import type { Note, Part, Voice } from "./score.ts"

type Bank = Record<Voice, [number, number, number][]>
const spread: Record<Part, number> = {
  bass: 0.15,
  cello: 0.34,
  viola: 0.07,
  violin: -0.4,
  harp: -0.48,
  flute: -0.2,
  oboe: 0.22,
  clarinet: -0.1,
  horn: 0.26,
  pizz: 0.28,
  bell: 0.52,
  drum: 0,
  piano: -0.12,
  trombone: 0.21,
  timpani: -0.19,
  cymbal: 0.35,
  celloShort: 0.24,
  violinShort: -0.35,
  halo: 0,
  pedal: 0,
  swell: 0,
  impact: 0,
}

// Generate one stereo room response with distinct early reflections. No
// recorded soundtrack, external soundfont or continuously running oscillator.
function hall(ctx: BaseAudioContext) {
  const node = ctx.createConvolver()
  const n = Math.floor(3.95 * ctx.sampleRate)
  const impulse = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let side = 0; side < 2; side++) {
    const wave = impulse.getChannelData(side)
    let last = 0
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate
      last = last * 0.67 + (Math.random() * 2 - 1) * 0.33
      wave[i] = last * Math.min(1, Math.max(0, (t - 0.032) * 24)) * Math.exp(-1.48 * t)
    }
    for (const delay of [0.027, 0.039, 0.058, 0.079, 0.102]) {
      wave[Math.round((delay + 0.004 * side) * ctx.sampleRate)] += 0.93 - delay * 4
    }
  }
  node.buffer = impulse
  return node
}

export function noiseLoop(ctx: BaseAudioContext, length: number) {
  const n = Math.floor(ctx.sampleRate * length)
  const noise = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const a = noise.getChannelData(ch)
    for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1
  }
  return noise
}

export class Soundstage {
  readonly mix: GainNode
  private ctx: BaseAudioContext
  private bank?: Bank
  private samples?: AudioBuffer
  private strings: PeriodicWave
  private low: PeriodicWave
  private noise: AudioBuffer
  private stage: GainNode
  private seats = new Map<Part, StereoPannerNode>()
  private active = new Set<AudioScheduledSourceNode>()

  constructor(ctx: BaseAudioContext, destination: AudioNode) {
    this.ctx = ctx
    this.stage = ctx.createGain()
    this.mix = ctx.createGain()
    this.mix.gain.value = 0
    const dry = ctx.createGain(),
      wet = ctx.createGain()
    dry.gain.value = 0.98
    wet.gain.value = 0.54
    const reverb = hall(ctx)
    const high = ctx.createBiquadFilter()
    high.type = "highpass"
    high.frequency.value = 145
    high.Q.value = 0.52
    const air = ctx.createBiquadFilter()
    air.type = "lowpass"
    air.frequency.value = 8700
    air.Q.value = 0.52
    this.stage.connect(dry).connect(air)
    this.stage.connect(high).connect(reverb).connect(wet).connect(air)
    air.connect(this.mix).connect(destination)
    const echo = ctx.createDelay(1)
    echo.delayTime.value = 0.427
    const feedback = ctx.createGain()
    feedback.gain.value = 0.24
    const reflection = ctx.createStereoPanner()
    reflection.pan.value = 0.57
    echo.connect(feedback).connect(reflection).connect(this.stage)
    feedback.connect(echo)
    for (const key of Object.keys(spread) as Part[]) {
      const pan = ctx.createStereoPanner()
      pan.pan.value = spread[key]
      pan.connect(this.stage)
      if (key === "harp" || key === "bell") pan.connect(echo)
      this.seats.set(key, pan)
    }
    function timbre(harmonics: number[]) {
      return ctx.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics))
    }
    this.strings = timbre([0, 1, 0.46, 0.24, 0.14, 0.12, 0.08, 0.04, 0.034, 0.021, 0.01])
    this.low = timbre([0, 1, 0.52, 0.33, 0.13, 0.06, 0.02, 0.01])
    this.noise = noiseLoop(ctx, 5)
  }

  async load() {
    const responses = await Promise.all(
      ["samples.json", "orchestra.mp3"].map((file) => fetch("./music/" + file, { cache: "no-cache" })),
    )
    if (!responses.every((r) => r.ok)) throw new Error("Audio no disponible")
    const bank: Bank = await responses[0].json()
    // Decode at the recordings' native sample rate. Otherwise decodeAudioData
    // expands the whole bank to the output device rate, sometimes 96 kHz.
    const decoder = new OfflineAudioContext(1, 1, 32000)
    const samples = await decoder.decodeAudioData(await responses[1].arrayBuffer())
    const end = bank.cymbal[0]
    if (samples.duration + 0.03 < end[1] + end[2]) throw new Error("Banco de sonido incompleto")
    this.bank = bank
    this.samples = samples
  }

  bar(notes: Note[], at: number) {
    for (const note of notes) this.note(note, at)
  }

  private note(n: Note, at: number, desk = 0) {
    const { ctx } = this
    const { part, pitch, attack, release } = n
    // Let solo lines come forward in the quiet passages. In a crescendo,
    // split long bowed notes between desks with different recorded takes,
    // positions, intonation and attack. Keep pizzicati and short notes tight.
    const section =
      (part === "violin" || part === "viola" || part === "cello") &&
      n.seconds >= 1.65 &&
      n.level >= 0.195 &&
      attack >= 0.16
    if (section && !desk) {
      this.note(n, at + 0.022, -1)
      this.note(n, at + 0.046, 1)
    }
    const hammer = part === "impact"
    const swell = part === "swell"
    const synth = part === "halo" || part === "pedal" || hammer
    const origin = at + n.time + (synth || swell || part === "drum" ? 0 : Math.random() * 0.019)
    const t = Math.max(origin, ctx.currentTime)
    const offset = t - origin
    let seconds = n.seconds
    const voices: AudioScheduledSourceNode[] = []
    const envelope = ctx.createGain()
    const out = this.seats.get(part)!
    if (synth) {
      const hz = 440 * 2 ** ((pitch - 69) / 12)
      for (const side of part === "halo" ? [-1, 1] : [0]) {
        const osc = ctx.createOscillator()
        osc.setPeriodicWave(part === "halo" ? this.strings : this.low)
        osc.frequency.value = hz
        if (hammer) {
          osc.frequency.setValueAtTime(hz * (offset > 0.1 ? 1 : 2.86), t)
          osc.frequency.exponentialRampToValueAtTime(hz, t + 0.16)
          osc.frequency.exponentialRampToValueAtTime(hz * 0.89, t + 1.6)
        } else if (side) {
          osc.detune.setValueAtTime(side * 3, t)
          osc.detune.linearRampToValueAtTime(side * 8, t + seconds * 0.67)
        }
        if (side) {
          const pan = ctx.createStereoPanner()
          pan.pan.value = 0.79 * side
          osc.connect(pan).connect(envelope)
        } else osc.connect(envelope)
        voices.push(osc)
      }
    } else {
      const source = ctx.createBufferSource()
      if (swell) {
        source.buffer = this.noise
        const filter = ctx.createBiquadFilter()
        filter.type = "bandpass"
        filter.frequency.setValueAtTime(190, t)
        filter.frequency.exponentialRampToValueAtTime(2600, t + attack)
        filter.frequency.exponentialRampToValueAtTime(320, t + seconds)
        filter.Q.value = 0.83
        source.connect(filter).connect(envelope)
      } else {
        const samples = this.bank![part]
        const closest = samples.reduce((a, b) => (Math.abs(a[0] - pitch) <= Math.abs(b[0] - pitch) ? a : b))
        const alternate = samples[samples.indexOf(closest) + desk]
        const [root, start, available] =
          alternate && Math.abs(alternate[0] - pitch) <= 4 ? alternate : closest
        const tune = desk
          ? desk * (0.036 + Math.random() * 0.031)
          : part === "harp"
            ? 0.08
            : part === "bell"
              ? -0.1
              : 0
        const rate = 2 ** ((pitch - root + tune) / 12)
        seconds = Math.min(seconds, (available - 0.036) / rate)
        if (seconds - offset <= 0.07) return
        source.buffer = this.samples!
        source.playbackRate.value = rate
        source.connect(envelope)
        source.start(t, start + offset * rate)
      }
      voices.push(source)
    }
    const length = seconds - offset
    if (length <= 0.07) return
    if (desk) {
      const position = ctx.createStereoPanner()
      position.pan.value = spread[part] + 0.39 * desk
      envelope.connect(position).connect(this.stage)
    } else envelope.connect(out)
    const weight = desk ? 0.36 : section ? 0.81 : 1
    const peak = weight * n.level * (0.96 + 0.07 * Math.random())
    const g = envelope.gain
    const rise = Math.min(offset > 0.04 ? 0.06 : attack * (1 + desk * 0.15), length * (swell ? 0.83 : 0.44))
    const fall = Math.min(release, (length - rise) * 0.78)
    const end = t + length
    g.setValueAtTime(0, t)
    g.linearRampToValueAtTime(peak * (hammer ? Math.exp(-offset * 1.9) : 1), t + rise)
    if (hammer) g.exponentialRampToValueAtTime(0.0001, end)
    else {
      if (!swell) g.linearRampToValueAtTime(peak * 0.91, end - fall)
      g.linearRampToValueAtTime(0, end)
    }
    for (const source of voices) {
      if (synth || swell) source.start(t)
      source.stop(end)
      this.active.add(source)
      source.onended = () => {
        source.disconnect()
        this.active.delete(source)
        if (source === voices[voices.length - 1]) envelope.disconnect()
      }
    }
  }

  stop() {
    const now = this.ctx.currentTime
    this.stage.gain.cancelScheduledValues(now)
    this.stage.gain.setTargetAtTime(0, now, 0.029)
    for (const v of this.active) v.stop(now + 0.16)
    this.stage.gain.setTargetAtTime(1, now + 0.17, 0.041)
  }
}
