import { angular, clamp, mix, R, smooth, wrap } from "./geo.ts"
import { landscapeSound } from "./score.ts"
import type { Note, Part, SoundLocation, Voice } from "./score.ts"

/** The living score. The relief across the view becomes a melody, longitude
 * chooses the key, light and height choose the mode, the year chooses the
 * orchestra. Phrases last four bars. The harmony is searched for afterwards,
 * so that the chords follow the land and not the other way round. */

// From the brightest to the darkest. Each step lowers a single note.
export const modes = [
  { id: "lydian", scale: [0, 2, 4, 6, 7, 9, 11] },
  { id: "major", scale: [0, 2, 4, 5, 7, 9, 11] },
  { id: "mixolydian", scale: [0, 2, 4, 5, 7, 9, 10] },
  { id: "dorian", scale: [0, 2, 3, 5, 7, 9, 10] },
  { id: "minor", scale: [0, 2, 3, 5, 7, 8, 10] },
]
/** Going around the world visits the twelve keys in the circle of fifths. */
export const keyAt = (lon: number) => {
  const step = Math.round((wrap(lon) + 180) / 30) % 12
  return (2 + 7 * (step + 6)) % 12
}

// Approximate first century of each family in the European orchestra that
// recorded the samples. Before 1550 the plucked and blown voices play alone.
export const arrival: Partial<Record<Part, number>> = {
  trombone: 1450,
  timpani: 1450,
  violin: 1550,
  viola: 1550,
  cello: 1550,
  bass: 1550,
  violinShort: 1550,
  celloShort: 1550,
  pizz: 1550,
  oboe: 1660,
  horn: 1660,
  clarinet: 1700,
  piano: 1700,
}
const present = (year?: number) => year || 2026
export const plays = (part: Part, year?: number) => present(year) >= (arrival[part] ?? -Infinity)
/** Notes per chord: fifths, then triads, sevenths and ninths. */
export const thickness = (year?: number) => {
  const y = present(year)
  return y < 1400 ? 2 : y < 1700 ? 3 : y < 1890 ? 4 : 5
}

export type Tone = { start: number; length: number; degree: number }
export type Technique = "none" | "reflection" | "echo" | "slow" | "climb"
export type Section = "llegada" | "tema" | "desarrollo" | "crecida" | "recuerdo" | "regreso" | "vuelo"
export type Plan = {
  section: Section
  technique: Technique
  chapter: number
  key: number
  mode: number
  tonic: number
  beats: number
  /** Seconds per beat. */
  beat: number
  chords: number[]
  line: Tone[]
  answer: Tone[]
  lead: Voice
  second: Voice
  profile: number[]
  /** The next melody and key share few notes with the previous ones. */
  pivot: boolean
  arriving: boolean
}
export type Bar = { notes: Note[]; seconds: number; plan: Plan; index: number }

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const mod7 = (n: number) => ((n % 7) + 7) % 7

/** Turn a skyline into a singable line. Level ground gives long notes in a
 * narrow range, a mountain range gives many notes over almost two octaves. */
export function sing(profile: number[], beats: number): Tone[] {
  const steps = beats * 4
  const mean = profile.reduce((a, b) => a + b, 0) / (profile.length || 1)
  const columns = Array.from({ length: steps }, (_, i) => {
    const from = Math.floor((i * profile.length) / steps)
    const part = profile.slice(from, Math.max(from + 1, Math.floor(((i + 1) * profile.length) / steps)))
    // Keep the summits and the bottoms of valleys instead of averaging them.
    return part.reduce((a, b) => (Math.abs(b - mean) > Math.abs(a - mean) ? b : a), part[0] ?? 0)
  })
  const low = Math.min(...columns),
    span = Math.max(...columns) - low
  const ambit = 4 + Math.round(7 * smooth(0, 2.6, span) ** 0.62)
  const floor = ambit >= 7 ? 0 : 1
  const flat = span < 0.004
  const degrees = columns.map((h, i) =>
    // Open water and salt flats: a slow swell of neighbouring notes.
    flat
      ? [4, 4, 5, 4, 2, 2, 3, 4][Math.floor((i * 8) / steps)]
      : floor + Math.round(((h - low) / span) * ambit),
  )
  for (let i = 1; i < steps; i++) {
    degrees[i] = degrees[i - 1] + clamp(degrees[i] - degrees[i - 1], -4, 4)
  }
  // The phrase comes to rest on a note of the tonic chord.
  const rest = [0, 2, 4, 7, 9, 11].reduce((a, b) =>
    Math.abs(b - degrees[steps - 3]) < Math.abs(a - degrees[steps - 3]) ? b : a,
  )
  degrees.fill(rest, steps - 3)
  const line: Tone[] = []
  for (let i = 0; i < steps - 1; i++) {
    const last = line[line.length - 1]
    const degree = degrees[i]
    if (last && last.degree === degree && last.length < beats - 1 && i !== steps - 3) last.length++
    else line.push({ start: i, length: 1, degree })
  }
  // A plain would repeat one note for the whole phrase. Lean on the notes
  // around it instead, as a voice does.
  for (let i = 1; i < line.length - 1; i++) {
    if (line[i].degree === line[i - 1].degree) line[i].degree += line[i + 1].degree < line[i].degree ? -1 : 1
  }
  return line
}

/** Quality of each triad, so diminished chords can be left out. */
const usable = (scale: number[], root: number) => {
  const note = (d: number) => scale[mod7(d)] + 12 * Math.floor(d / 7)
  return note(root + 4) - note(root) === 7
}
const movement: Record<number, number> = { 3: 1.15, 4: 0.5, 1: 0.6, 6: 0.35, 5: 0.6, 2: 0.3, 0: -1.4 }

/** Try every four-chord path and keep the one that suits the melody best. */
export function harmonize(line: Tone[], scale: number[], beats: number, close: boolean, dice: () => number) {
  const roots = [0, 1, 2, 3, 4, 5, 6].filter((d) => usable(scale, d))
  const taste = roots.map(() => dice() * 0.9)
  const fit = [0, 1, 2, 3].map((bar) =>
    roots.map((root, i) => {
      let score = taste[i] + (root === 0 ? 0.3 : 0)
      for (const { start, length, degree } of line) {
        const from = Math.max(start, bar * beats),
          to = Math.min(start + length, (bar + 1) * beats)
        if (to <= from) continue
        const weight = (to - from) * (from === bar * beats ? 1.6 : 1)
        const interval = mod7(degree - root)
        score += weight * ([0, 2, 4].includes(interval) ? 1 : interval === 6 ? 0.1 : -0.45)
      }
      return score
    }),
  )
  let best = -Infinity,
    path: number[] = []
  const n = roots.length
  for (let code = 0; code < n ** 4; code++) {
    const chosen = [0, 1, 2, 3].map((i) => Math.floor(code / n ** i) % n)
    let score = 0
    for (let i = 0; i < 4; i++) {
      score += fit[i][chosen[i]]
      if (i) score += movement[mod7(roots[chosen[i]] - roots[chosen[i - 1]])]
    }
    if (roots[chosen[0]] === 0) score += 1.2
    if (close) score += roots[chosen[3]] === 0 ? 4 : 0
    else if ([3, 4].includes(roots[chosen[3]])) score += 1
    if (score > best) {
      best = score
      path = chosen.map((i) => roots[i])
    }
  }
  return path
}

const consonant = (degree: number, chord: number) => [0, 2, 4].includes(mod7(degree - chord))
/** Notes that carry the weight of a bar move to the chord, one step at most. */
function settle(line: Tone[], chords: number[], beats: number) {
  return line.map((tone) => {
    const chord = chords[Math.min(3, Math.floor(tone.start / beats))]
    const heavy = tone.start % beats === 0 || tone.length > 1
    if (!heavy || consonant(tone.degree, chord)) return tone
    return { ...tone, degree: tone.degree + (consonant(tone.degree + 1, chord) ? 1 : -1) }
  })
}

type Mood = Omit<ReturnType<typeof landscapeSound>, "name">
const comfort: Partial<Record<Voice, [number, number]>> = {
  flute: [65, 88],
  oboe: [62, 80],
  clarinet: [57, 79],
  horn: [45, 65],
  violin: [59, 88],
  viola: [52, 76],
  cello: [40, 68],
  piano: [52, 90],
  harp: [52, 81],
}
const curve: Record<Section, number> = {
  llegada: -0.21,
  tema: -0.03,
  desarrollo: 0.08,
  crecida: 0.33,
  recuerdo: -0.24,
  regreso: 0.13,
  vuelo: 0.12,
}
const order: Section[] = ["tema", "desarrollo", "crecida", "recuerdo", "regreso"]

export class Journey {
  private mood?: Mood
  private plan?: Plan
  private bar = 0
  private step = -1
  private turn = 0
  private chapter = 0
  private anchor?: { lon: number; lat: number; range: number }
  private memory?: Tone[]
  private motif?: Tone[]
  private energy = 0.3
  private voicing: number[] = [48, 57, 64, 71]
  private wasFlying = false

  /** Smooth every change of landscape over a few seconds. */
  listen(scene: SoundLocation, seconds: number) {
    const next = landscapeSound(scene) as Mood & { name?: string }
    delete next.name
    if (!this.mood) this.mood = next
    const k = 1 - Math.exp(-seconds / 3.2)
    for (const key of Object.keys(next) as (keyof Mood)[]) {
      this.mood[key] = mix(this.mood[key], next[key], k)
    }
    return this.mood
  }

  private hasMoved(scene: SoundLocation) {
    const place = { lon: scene.lon ?? 0, lat: scene.lat }
    if (!this.anchor) return true
    const wide = Math.max(scene.range, this.anchor.range)
    const zoom = scene.range / this.anchor.range
    return angular(place, this.anchor) * R > 0.4 * wide || zoom > 2.6 || zoom < 1 / 2.6
  }

  private compose(scene: SoundLocation, mood: Mood): Plan {
    const flying = scene.moving
    const moved = this.hasMoved(scene)
    const landed = this.wasFlying && !flying
    const arriving = !this.plan || (!flying && (landed || moved))
    if (arriving) {
      // Remember the place we come from. It answers later in the new key.
      if (this.plan && moved) {
        this.memory = this.motif
        this.chapter++
      }
      this.step = -1
      this.turn = 0
      this.anchor = { lon: scene.lon ?? 0, lat: scene.lat, range: scene.range }
    }
    this.wasFlying = flying
    let section: Section = "llegada"
    if (flying) section = "vuelo"
    else if (!arriving) {
      this.step++
      if (this.step === order.length) {
        this.step = 0
        this.turn++
      }
      section = order[this.step]
    }
    const lon = scene.lon ?? 0
    const cell = Math.round(scene.lat * 2) * 1009 + Math.round(lon * 2) * 9176
    const dice = random(cell + this.turn * 7919 + order.indexOf(section) * 104729)

    // A border between two keys must not make the harmony flicker.
    const old = this.plan
    let key = keyAt(lon)
    if (old && !arriving && !flying) key = old.key
    const shade =
      1.6 +
      mood.orbit +
      1.2 * mood.peaks +
      0.6 * mood.dry +
      2.3 * mood.night * (1 - 0.4 * mood.ice) -
      1.5 * mood.ice -
      0.5 * mood.water -
      0.3 * mood.green
    let mode = clamp(Math.round(shade), 0, 4)
    if (old && !arriving && Math.abs(shade - old.mode) < 0.75) mode = old.mode
    const { scale } = modes[mode]
    const tonic = 43 + ((key - 43 + 120) % 12)

    let beats = mood.water + mood.river * 0.6 > 0.5 ? 3 : mood.peaks > 0.42 ? 5 : 4
    if (old && !arriving && !flying) beats = old.beats
    if (flying) beats = 4
    const tempo =
      60 + 9 * mood.peaks + 15 * mood.flight + 4 * mood.water - 5 * mood.ice - 6 * mood.night - 4 * mood.orbit
    const profile = scene.profile?.length ? scene.profile : [scene.height]
    const theme = sing(profile, beats)
    if (!flying) this.motif = theme

    let line = theme,
      answer: Tone[] = [],
      technique: Technique = "none"
    if (section === "desarrollo") {
      if (mood.water + mood.river > 0.5) {
        // A reflection in the water: every rise becomes a fall.
        technique = "reflection"
        const top = Math.max(...theme.map((t) => t.degree)) + Math.min(...theme.map((t) => t.degree))
        line = theme.map((t) => ({ ...t, degree: top - t.degree }))
      } else if (mood.peaks > 0.3) technique = "echo"
      else if (mood.ice > 0.5) {
        technique = "slow"
        line = theme
          .filter((t) => t.start < beats * 2)
          .map((t) => ({ ...t, start: t.start * 2, length: Math.min(t.length, beats * 2 - t.start) * 2 }))
      } else {
        technique = "climb"
        line = theme.map((t) => ({ ...t, degree: t.degree + 2 }))
      }
    }
    if (section === "llegada") line = theme.filter((t) => t.start < beats * 2)
    if (section === "recuerdo") {
      const past = (this.memory ?? theme).filter((t) => t.start < 8)
      // The old melody may have been written in another metre.
      line = past.map((t) => ({ ...t, start: t.start + beats, length: Math.min(t.length, 3) }))
      line = line.filter((t) => t.start + t.length <= beats * 4)
    }
    const chords = harmonize(line, scale, beats, section === "regreso" || section === "llegada", dice)
    line = settle(line, chords, beats)
    if (technique === "echo" || section === "crecida") {
      const delay = technique === "echo" ? 2 : 0
      answer = line
        .filter((t) => t.start + delay + t.length <= beats * 4)
        .map((t) => ({ ...t, start: t.start + delay }))
      if (delay) answer = settle(answer, chords, beats)
    }

    const cast: [Voice, number][] = [
      ["violin", 0.5 + mood.orbit + 0.6 * mood.ice + 0.7 * mood.flight],
      ["horn", 0.3 + 1.5 * mood.peaks + 0.5 * mood.orbit + 0.6 * mood.flight],
      ["cello", 0.5 + 0.7 * mood.dry + 0.6 * mood.night + 0.5 * mood.peaks],
      ["viola", 0.3 + 0.9 * mood.dry],
      ["flute", 0.3 + 1.1 * mood.water + 0.8 * mood.ice + 0.5 * mood.river],
      ["clarinet", 0.4 + 0.7 * mood.green + 0.7 * mood.river + 0.4 * mood.water],
      ["oboe", 0.3 + 1 * mood.green + 0.6 * mood.surf],
      ["piano", 0.1 + 0.9 * mood.night + 0.7 * mood.ice],
      ["harp", 0.05],
    ]
    const available = cast
      .filter(([voice]) => plays(voice, scene.year))
      .map(([voice, weight]) => [voice, weight + dice() * 0.7 - (voice === old?.lead ? 0.75 : 0)] as const)
      .sort((a, b) => b[1] - a[1])
    const lead = section === "regreso" && old?.section === "recuerdo" ? old.second : available[0][0]
    const second = available.find(([voice]) => voice !== lead)?.[0] ?? lead
    const notes = (k: number, m: number) => modes[m].scale.map((n) => (n + k) % 12)
    const shared = old && notes(old.key, old.mode).filter((n) => notes(key, mode).includes(n)).length
    return {
      section,
      technique,
      chapter: this.chapter,
      key,
      mode,
      tonic,
      beats,
      beat: 60 / clamp(tempo, 50, 88),
      chords,
      line,
      answer,
      lead,
      second,
      profile,
      pivot: shared !== undefined && shared < 6,
      arriving,
    }
  }

  next(scene: SoundLocation): Bar {
    const mood = this.listen(scene, this.plan ? this.plan.beats * this.plan.beat : 0)
    // Leaving or arriving does not wait for the end of a phrase.
    const interrupted =
      this.plan &&
      this.bar % 2 === 0 &&
      (scene.moving !== this.wasFlying || (!scene.moving && this.hasMoved(scene)))
    if (!this.plan || this.bar === 4 || interrupted) {
      this.plan = this.compose(scene, mood)
      this.bar = 0
    }
    const index = this.bar++
    return {
      notes: this.score(this.plan, index, mood, scene),
      seconds: this.plan.beats * this.plan.beat,
      plan: this.plan,
      index,
    }
  }

  private score(plan: Plan, bar: number, mood: Mood, scene: SoundLocation) {
    const { beats, beat, tonic, section } = plan
    const { scale } = modes[plan.mode]
    const length = beats * beat
    const root = plan.chords[bar]
    const { year } = scene
    const thick = thickness(year)
    const target =
      0.42 +
      curve[section] +
      0.2 * mood.peaks +
      0.17 * mood.flight -
      0.1 * mood.night -
      0.05 * mood.orbit -
      0.07 * mood.dry +
      (section === "crecida" ? 0.05 * bar : 0)
    this.energy = clamp(mix(this.energy, target, 0.45), 0.12, 1)
    const { energy } = this
    const swell = 0.35 + 0.8 * energy
    const notes: Note[] = []
    const pitch = (d: number) => tonic + scale[mod7(d)] + 12 * Math.floor(d / 7)
    const near = (d: number, centre: number) => {
      const n = pitch(d)
      return n + 12 * Math.round((centre - n) / 12)
    }
    const tone = (
      part: Part,
      at: number,
      time: number,
      seconds: number,
      level: number,
      attack = 0.24,
      release = 0.55,
    ) => {
      if (level < 0.012 || !plays(part, year)) return
      notes.push({ part, pitch: at, time, seconds, level: level * 1.16, attack, release })
    }

    // One bar on a note that both keys share, before the new land sounds.
    if (plan.pivot && bar === 0) {
      const common = this.voicing.reduce(
        (best, n) => {
          const d = Math.min(...scale.map((s) => Math.abs(((((n - tonic - s) % 12) + 18) % 12) - 6)))
          return d < best.d ? { n, d } : best
        },
        { n: near(4, 67), d: 9 },
      )
      const held = common.d ? near(4, 67) : common.n
      const hinge = 57 + ((held - 57 + 120) % 12)
      tone("halo", hinge, 0, length + 1.3, 0.1, 0.9, 1.4)
      tone("viola", hinge, 0.06, length + 0.9, 0.2, 0.9, 1)
      tone("harp", hinge + 12, 0.04, 3.4, 0.2, 0.01, 1)
      tone("swell", 60, 0.1, length + 0.7, 0.05 + 0.1 * energy, length * 0.85, 0.7)
      return notes
    }

    // Four voices that move as little as possible between chords.
    const steps =
      thick === 2 ? [0, 4] : thick === 3 ? [0, 2, 4] : thick === 4 ? [0, 2, 4, 6] : [0, 2, 4, 6, 8]
    const rich = steps.filter(
      (s) => s < 6 || (s === 6 ? energy > 0.36 : mood.orbit + mood.water + mood.night > 0.5),
    )
    // Sevenths and ninths give way when the melody leans a semitone away.
    const sung = plan.line
      .filter((t) => t.start < (bar + 1) * beats && t.start + t.length > bar * beats)
      .filter((t) => t.length > 1 || t.start === bar * beats)
      .map((t) => pitch(t.degree))
    const grates = (a: number, b: number) => [1, 11].includes((((a - b) % 12) + 12) % 12)
    const colours = rich.filter(
      (s) => s < 5 || !(s === 8 ? [pitch(root), ...sung] : sung).some((n) => grates(pitch(root + s), n)),
    )
    const centres = [47, 56, 64, 71]
    const taken = new Set<number>()
    this.voicing = this.voicing.map((previous, i) => {
      const options = (i === 0 ? [0, 4].filter((s) => colours.includes(s)) : colours).flatMap((s) => {
        const n = near(root + s, centres[i])
        return [n - 12, n, n + 12].map((p) => ({ p, s }))
      })
      let best = options[0],
        cost = Infinity
      for (const o of options) {
        const doubled = taken.has(o.s) ? (o.s === 2 ? 7 : 3) : 0
        const c = Math.abs(o.p - previous) + 0.45 * Math.abs(o.p - centres[i]) + doubled
        if (c < cost) {
          cost = c
          best = o
        }
      }
      taken.add(best.s)
      return best.p
    })
    const [tenor, alto, soprano, crown] = this.voicing
    const sparse = section === "llegada" || section === "recuerdo"
    const bed = swell * (sparse ? 0.5 : 0.78) * (1 - 0.35 * mood.ice) * (1 - 0.25 * mood.dry)
    const low = near(root, 34)
    tone(
      "pedal",
      mood.dry > 0.55 && sparse ? near(0, 34) : low,
      0,
      length + 0.9,
      0.075 * bed + 0.02,
      0.7,
      1.15,
    )
    tone(
      "halo",
      soprano,
      0.1,
      length + 1.35,
      (0.05 + 0.016 * mood.orbit + 0.008 * mood.ice) * swell,
      1.1,
      1.4,
    )
    tone("halo", crown, 0.24, length + 1.4, (0.028 + 0.01 * mood.orbit) * swell, 1, 1.5)
    tone("bass", low, 0, length + 0.35, 0.3 * bed, 0.45, 0.8)
    tone("cello", tenor, 0.04, length + 0.45, 0.3 * bed, 0.5, 0.95)
    tone("viola", alto, 0.09, length + 0.6, 0.25 * bed, 0.8, 0.85)
    if (!sparse || mood.orbit > 0.5) tone("violin", soprano, 0.15, length + 0.6, 0.21 * bed, 0.85, 1)
    if (energy > 0.6) {
      tone("violin", crown, 0.3, length + 0.3, 0.13 * energy, 0.7, 0.8)
      tone("horn", near(root + 4, 53), 0.14, length + 0.35, 0.13 * energy * (0.6 + mood.peaks), 0.6, 0.9)
    }
    if (energy > 0.7) tone("trombone", near(root, 41), 0.08, length * 0.9, 0.14 * energy, 0.45, 0.7)

    // The melody keeps its outline. Each voice only moves it by octaves.
    const play = (line: Tone[], voice: Voice, weight: number, transpose = 0) => {
      const [bottom, top] = comfort[voice]!
      const all = line.map((t) => pitch(t.degree))
      const middle = (Math.min(...all) + Math.max(...all)) / 2
      const shift = 12 * Math.round(((bottom + top) / 2 - middle) / 12) + transpose
      line.forEach((t, i) => {
        if (Math.floor(t.start / beats) !== bar) return
        let n = pitch(t.degree) + shift
        while (n < bottom) n += 12
        while (n > top) n -= 12
        const time = (t.start % beats) * beat + 0.02
        const bowed = voice === "violin" || voice === "viola" || voice === "cello"
        const plucked = voice === "piano" || voice === "harp"
        const level = weight * (bowed ? 0.4 : plucked ? 0.36 : voice === "horn" ? 0.23 : 0.2) * swell
        const seconds = t.length * beat + (plucked ? 1.8 : 0.16)
        if (plucked) tone(voice, n, time, Math.min(4.3, seconds), level, 0.008, 0.6)
        else tone(voice, n, time, seconds, level, voice === "horn" ? 0.25 : 0.15, 0.34)
        // Fill the widest climbs with a passing note in the later turns.
        const next = line[i + 1]
        if (this.turn && next && next.start === t.start + t.length && t.length === 1 && energy > 0.45) {
          const gap = next.degree - t.degree
          if (Math.abs(gap) === 2) {
            const passing = pitch(t.degree + gap / 2) + n - pitch(t.degree)
            if (passing >= bottom && passing <= top)
              tone(voice, passing, time + beat / 2, beat / 2 + 0.12, level * 0.7, plucked ? 0.008 : 0.09, 0.2)
          }
        }
      })
    }
    const distant = section === "recuerdo" ? 0.72 : section === "llegada" ? 0.85 : 1
    if (plan.line.length) play(plan.line, section === "recuerdo" ? plan.second : plan.lead, distant)
    if (plan.answer.length) play(plan.answer, plan.second, plan.technique === "echo" ? 0.5 : 0.62)

    this.figures(plan, bar, mood, { tone, near, energy, swell, root, sparse, year })
    if (bar === 0 && plan.arriving) {
      const grand = 0.4 + 0.6 * mood.peaks
      tone("bell", near(root + 4, 84), 0.05, 3.3, 0.09, 0.015, 0.9)
      ;[0, 4, 7, 9].forEach((d, i) =>
        tone("harp", near(root + d, 54 + 5 * i), 0.03 + i * 0.09, 3.6, 0.2, 0.008, 0.8),
      )
      tone("impact", near(root, 34), 0, 3, 0.09 * grand, 0.006, 2.7)
      tone("timpani", near(root, 46), 0, 1.9, 0.3 * mood.peaks, 0.005, 0.8)
    }
    if (section === "crecida" && bar === 3) tone("cymbal", 60, length - 1.1, 4.3, 0.13 * energy, 0.9, 2.6)
    return notes
  }

  /** Accompaniments fade in and out with the landscape and may overlap. */
  private figures(
    plan: Plan,
    bar: number,
    mood: Mood,
    {
      tone,
      near,
      energy,
      swell,
      root,
      sparse,
      year,
    }: {
      tone: (
        part: Part,
        pitch: number,
        time: number,
        seconds: number,
        level: number,
        attack?: number,
        release?: number,
      ) => void
      near: (degree: number, centre: number) => number
      energy: number
      swell: number
      root: number
      sparse: boolean
      year?: number
    },
  ) {
    const { beats, beat } = plan
    const calm = sparse ? 0.55 : 1
    const still = 1 - 0.7 * mood.flight
    // Water: a wave of the harp that rises and falls once per bar.
    const ripple = Math.min(1, mood.water * 0.9 + mood.river * 0.75) * calm
    if (ripple > 0.1) {
      const wave = [0, 4, 7, 9, 11, 9, 7, 4, 2, 4, 7, 4]
      const count = beats * 2
      for (let i = 0; i < count; i++) {
        if (sparse && i % 2) continue
        const d = wave[(i * (bar % 2 ? 1 : 2)) % wave.length]
        tone(
          "harp",
          near(root, 50) + near(root + d, 60 + d) - near(root, 60),
          i * (beat / 2),
          2.4,
          ripple * (i ? 0.22 : 0.33),
          0.006,
          0.55,
        )
      }
    }
    // Ice: single high notes, with room for them to disappear.
    if (mood.ice > 0.12 && (bar % 2 === 0 || !sparse)) {
      const keys: Part = plays("piano", year) ? "piano" : "harp"
      const high = keys === "piano" ? 83 : 76
      tone(keys, near(root + 4, high - 5), 0.04, 4.1, 0.27 * mood.ice, 0.014, 1.1)
      tone("bell", near(root, 86), beat * 0.5, 3.4, 0.085 * mood.ice, 0.02, 0.9)
      tone(keys, near(root + 2, high), beat * (beats - 1.5), 3.2, 0.18 * mood.ice, 0.012, 1)
    }
    // Fields and forests: a plucked bass under a light broken chord.
    const walk = Math.max(mood.green, 0.45 * (1 - mood.water - mood.ice - mood.orbit - mood.dry)) * still
    if (walk > 0.12 && energy > 0.22) {
      for (let i = 0; i < beats; i++) {
        if (sparse && i % 2) continue
        const bass = i % 2 === 0
        tone(
          "pizz",
          near(root + (i % 4 === 0 ? 0 : 4), 46),
          i * beat,
          1.1,
          walk * (bass ? 0.3 : 0.16) * swell,
          0.007,
          0.28,
        )
        if (!sparse || i === 2) {
          tone(
            "harp",
            near(root + [0, 4, 2, 4, 7][i], 65),
            (i + 0.5) * beat,
            2.3,
            walk * 0.2 * swell,
            0.008,
            0.5,
          )
        }
      }
    }
    // Dry land: hardly anything moves. Two low knocks and a lot of air.
    if (mood.dry > 0.2 && bar % 2 === 0) {
      const part: Part = plays("pizz", year) ? "pizz" : "harp"
      tone(part, near(0, 46), 0, 2, 0.36 * mood.dry * swell, 0.008, 0.6)
      tone(part, near(4, 50), beat * 1.5, 2, 0.2 * mood.dry * swell, 0.008, 0.6)
      tone("drum", 34, 0, 1.1, 0.2 * mood.dry * swell, 0.005, 0.7)
    }
    // Orbit: slow bells above a chord that seems not to end.
    if (mood.orbit > 0.2 && bar % 2 === 1) {
      tone("bell", near(root + 4, 83), beat * 1.5, 3.4, 0.06 * mood.orbit, 0.03, 1)
      tone("harp", near(root, 74), beat * 2.5, 3, 0.15 * mood.orbit, 0.015, 0.9)
    }
    // Mountains and flight: short strings, in 3+3+2+2 where the bar has five.
    const drive =
      Math.max(mood.flight * 0.85, mood.peaks * 0.9) * smooth(0.28, 0.62, energy) * (sparse ? 0.3 : 1)
    if (drive > 0.1) {
      const accents = beats === 5 ? [0, 3, 6, 8] : beats === 3 ? [0, 3] : [0, 3, 6]
      const bowed = plays("celloShort", year)
      for (let i = 0; i < beats * 2; i++) {
        const accent = accents.includes(i)
        if (!accent && (energy < 0.42 || (i + bar) % 3 === 0)) continue
        const t = i * (beat / 2)
        const force = drive * swell * (accent ? 0.5 : 0.27)
        const n = near(root + (i % 4 === 0 ? 0 : 4), 46)
        if (bowed) {
          tone("celloShort", n, t, 0.6, force, 0.011, 0.22)
          if (energy > 0.46) {
            tone(
              "violinShort",
              near(root + [0, 4, 7, 4][i % 4], 66),
              t + 0.012,
              0.55,
              force * 0.55,
              0.014,
              0.22,
            )
          }
        } else tone("harp", n + 12, t, 1.2, force * 0.7, 0.006, 0.3)
        if (i === 0) {
          tone("timpani", near(root, 47), t, 1.8, 0.42 * drive * swell, 0.005, 0.8)
          if (energy > 0.5 || !bowed) tone("drum", 31, t, 1.1, 0.45 * drive * swell, 0.004, 0.7)
        }
      }
    }
  }
}

/** Solo voices that history adds one by one, for the reader's caption. */
export const voiceOrder: Voice[] = ["oboe", "horn", "clarinet", "piano"]
