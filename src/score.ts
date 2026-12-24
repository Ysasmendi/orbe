import { clamp, mix, smooth } from "./geo.ts"
import { t } from "./i18n.ts"

export type Voice =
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
  | "celloShort"
  | "violinShort"
  | "piano"
  | "trombone"
  | "timpani"
  | "cymbal"
export type Part = Voice | "halo" | "pedal" | "swell" | "impact"
type Phrase = [roots: string, melody: string]
type Passage = [phrase: number, from: number, to: number, lead?: Voice]
type Theme = {
  name: string
  file: string
  texture: "overture" | "ripples" | "ascent" | "glass" | "ostinato" | "reprise"
  prelude?: [Voice, Voice]
  tonic: number
  scale: number[]
  tempo: number
  pattern: string
  accents: number[]
  phrases: Phrase[]
  form: Passage[]
}
const major = [0, 2, 4, 5, 7, 9, 11],
  dorian = [0, 2, 3, 5, 7, 9, 10],
  minor = [0, 2, 3, 5, 7, 8, 10],
  lydian = [0, 2, 4, 6, 7, 9, 11]

// Original score, in scale degrees. A cell is an eighth note, a dot holds the
// preceding pitch, '_' is a rest. A–C extend the scale through the 12th.
// The pattern is relative to each chord. The tune is anchored to the tonic.
export const themes: Theme[] = [
  {
    name: t("La primera luz", "First light"),
    file: "la-primera-luz",
    texture: "overture",
    prelude: ["horn", "cello"],
    tonic: 50,
    scale: minor,
    tempo: 64,
    pattern: "1_5_89_5",
    accents: [0, 3, 6],
    phrases: [
      ["11663377", "5...8... 9.....8. 6...5.3. 1.....__ 3...5..8 A.....9. 7...5.4. 2.....__"],
      ["64113755", "8...A..8 B.....A. 8.5...3. 2..31... 5...A..9 7..9B... 9.....5. ____3.2."],
      ["66771133", "A....... 8...6..8 9...B... 9....7.. 8.....5. 3...5..8 A...C... A.....__"],
    ],
    form: [
      [0, 0.22, 0.46],
      [0, 0.41, 0.62, "cello"],
      [1, 0.53, 0.78, "clarinet"],
      [2, 0.72, 0.95, "horn"],
      [1, 0.26, 0.38, "flute"],
      [2, 0.44, 0.78, "viola"],
      [0, 0.86, 1, "horn"],
      [0, 0.54, 0.08, "cello"],
    ],
  },
  {
    name: t("El río de jade", "The jade river"),
    file: "el-rio-de-jade",
    texture: "ripples",
    tonic: 48,
    scale: major,
    tempo: 51,
    pattern: "15A_58",
    accents: [0, 3],
    phrases: [
      ["11446655", "3..5.8 9...5. 6..8.6 4...__ 3.6..8 A..9.8 9..7.5 2...__"],
      ["62451541", "8..6.. 4.26.. 8...6. 5.79.. A..8.. 7.5.2. 4..6.8 5...__"],
      ["36412511", "5.7.9. A...8. 6..4.. 3.5..3 2..4.. 5.7..9 8..5.3 1....."],
    ],
    form: [
      [0, 0.18, 0.4, "flute"],
      [1, 0.33, 0.5, "clarinet"],
      [2, 0.43, 0.72, "violin"],
      [0, 0.66, 0.85, "flute"],
      [1, 0.19, 0.3],
      [0, 0.28, 0.59, "cello"],
      [2, 0.64, 0.83, "violin"],
      [1, 0.39, 0.09, "flute"],
    ],
  },
  {
    name: t("Tierras altas", "High country"),
    file: "tierras-altas",
    texture: "ascent",
    prelude: ["cello", "horn"],
    tonic: 47,
    scale: dorian,
    tempo: 76,
    pattern: "1_5158_539",
    accents: [0, 3, 6, 8],
    phrases: [
      ["11447711", "1..5..8... 9....8.5.. 6..8..B... A.....8... 7..4..2... 4..7..9... 8.....5.3. 1.......__"],
      ["34417371", "5.....3.5. 6.....8... B..A..8... 5......... 4.....7.9. A..5..3... 2....4..2. 1.......__"],
      ["14711437", "8....5.3.. 4..6..B... 9.....7.4. 5.....8... A..8..5... 6..8..B... C.....A... 9.......__"],
    ],
    form: [
      [0, 0.31, 0.52],
      [1, 0.44, 0.69, "horn"],
      [0, 0.6, 0.81, "viola"],
      [2, 0.75, 0.93, "violin"],
      [1, 0.39, 0.29, "oboe"],
      [0, 0.47, 0.86, "cello"],
      [2, 0.84, 1, "horn"],
      [0, 0.7, 0.08, "horn"],
    ],
  },
  {
    name: t("La piel del hielo", "The skin of the ice"),
    file: "la-piel-del-hielo",
    texture: "glass",
    prelude: ["violin", "flute"],
    tonic: 53,
    scale: lydian,
    tempo: 55,
    pattern: "8_95__A_",
    accents: [0, 4],
    phrases: [
      ["11226651", "3.....5. 9.....8. 9...6.4. 2.....__ 3.....8. A...9.8. 5...4.2. 1......."],
      ["36512251", "7...9... A.....8. 5.7..9.. 8.....__ 6.....4. 2...4.6. 5.....2. 3......."],
      ["66113521", "6...8..A C...A.9. 8.....5. 3.....__ 5...7.9. B...9.7. 6...4.2. 1.....__"],
    ],
    form: [
      [0, 0.16, 0.3],
      [0, 0.29, 0.46, "violin"],
      [1, 0.41, 0.55, "flute"],
      [2, 0.54, 0.71, "cello"],
      [1, 0.23, 0.49],
      [0, 0.48, 0.73, "viola"],
      [2, 0.7, 0.86, "horn"],
      [1, 0.42, 0.07, "violin"],
    ],
  },
  {
    name: t("Los continentes se mueven", "The continents move"),
    file: "los-continentes-se-mueven",
    texture: "ostinato",
    prelude: ["viola", "cello"],
    tonic: 45,
    scale: minor,
    tempo: 82,
    pattern: "15_38515_85_",
    accents: [0, 3, 6, 9],
    phrases: [
      [
        "11776644",
        "1..3..5....8 9.....8..5.. 4..7..9..... B.....9...7. 6..8..A..... 8.....6..3.. 4..6..8..6.. 4........___",
      ],
      [
        "36554677",
        "5.....A....5 6.....8..A.. 9..7..5..... 2.......3.5. 6.....8....6 3.....6..8.. 7..9..B..... 9........___",
      ],
      [
        "64113377",
        "8.....6..3.. 4..6..8..... A.....9..8.. 5........___ 3..5..A..... C.....A....9 B.....9..7.. 2........___",
      ],
    ],
    form: [
      [0, 0.25, 0.5],
      [1, 0.42, 0.64, "cello"],
      [0, 0.54, 0.75, "horn"],
      [2, 0.8, 0.93, "viola"],
      [1, 0.27, 0.39, "clarinet"],
      [0, 0.45, 0.83, "violin"],
      [2, 0.86, 0.98, "horn"],
      [0, 0.63, 0.1, "cello"],
    ],
  },
  {
    name: t("Más allá del horizonte", "Beyond the horizon"),
    file: "mas-alla-del-horizonte",
    texture: "reprise",
    prelude: ["clarinet", "viola"],
    tonic: 50,
    scale: major,
    tempo: 61,
    pattern: "1_598_5_",
    accents: [0, 3, 5],
    phrases: [
      ["44661155", "4...6..8 B.....A. 8...6.3. 1.....__ 3..58... A.....8. 9...7.5. 2.....__"],
      ["16412451", "8...5.3. 6....5.3 4..68... 5.....__ 6...4.2. 1...4..6 5..79... 8......."],
      ["36516451", "5.....7. 8..9A... 9...5..7 8.....__ A...8..6 4...6.8. 9...7.2. 1......."],
      // The first movement returns in D major, this time at the piano.
      ["11663311", "5...8... 9.....8. 6...5.3. 1.....__ 3...5..8 A.....9. 5...3.2. 1.....__"],
    ],
    form: [
      [0, 0.23, 0.36],
      [1, 0.31, 0.47, "clarinet"],
      [2, 0.43, 0.6, "cello"],
      [0, 0.58, 0.77, "violin"],
      [1, 0.28, 0.4, "flute"],
      [2, 0.43, 0.71, "oboe"],
      [0, 0.74, 0.94, "horn"],
      [3, 0.54, 0.06, "piano"],
    ],
  },
]

export type SoundLocation = {
  range: number
  lat: number
  height: number
  moving: boolean
  hour?: number
  surface?: "water" | "land" | "snow"
  lon?: number
  bearing?: number
  /** Year on the historical map, if there is one. */
  year?: number
  /** Heights in km from the left to the right of the view. */
  profile?: number[]
  /** Share of sea around the centre, and which side it is on (-1 to 1). */
  sea?: number
  shore?: number
  offshore?: boolean
  river?: number
  bank?: number
  green?: number
  dry?: number
  volcano?: number
}
export const atRest: SoundLocation = { range: 22000, lat: 24, height: 0, moving: false }
export function landscapeSound(place: SoundLocation) {
  const { range, lat, height, moving, hour = 15, surface, offshore } = place
  const orbit = smooth(900, 9200, range)
  const near = 1 - orbit
  const wet = surface
    ? Number(surface === "water")
    : offshore === undefined
      ? 1 - smooth(0, 0.05, height)
      : Number(offshore)
  const water = wet * near
  const peaks = smooth(0.35, 3, height) * near
  const ice = (surface === "snow" ? 1 : smooth(54, 75, Math.abs(lat))) * near
  const night = smooth(4.5, 7.5, Math.abs(hour - 12))
  const flight = Number(moving)
  const land = near * (1 - wet)
  const green = (place.green ?? 0) * land * (1 - ice)
  const dry = (place.dry ?? 0) * land * (1 - ice)
  // The sea is loudest where it breaks: half water and half land.
  const share = place.sea ?? wet
  const surf = Math.min(1, 4 * share * (1 - share)) * (1 - smooth(120, 900, range))
  const river = (place.river ?? 0) * land * (1 - smooth(60, 420, range))
  const volcano = (place.volcano ?? 0) * (1 - smooth(120, 900, range))
  const tropics = Math.abs(lat) < 23.5
  const name =
    orbit > 0.58
      ? t("Órbita", "Orbit")
      : ice > 0.7
        ? t("Hielos", "Ice")
        : volcano > 0.5
          ? t("Volcán", "Volcano")
          : peaks > 0.3
            ? t("Montaña", "Mountains")
            : surf > 0.55
              ? t("Costa", "Coast")
              : water > 0.5
                ? t("Agua", "Water")
                : river > 0.62
                  ? t("Río", "River")
                  : dry > 0.6
                    ? t("Tierra árida", "Dry land")
                    : green > 0.6
                      ? tropics
                        ? t("Selva y campo tropical", "Tropical forest and fields")
                        : t("Bosque y campo", "Woods and fields")
                      : tropics
                        ? t("Trópicos", "Tropics")
                        : t("Tierra", "Land")
  return { orbit, water, peaks, ice, flight, night, green, dry, surf, river, volcano, name }
}

export const barSeconds = (s: Theme) => (s.pattern.length * 30) / s.tempo
export const duration = (s: Theme) => barSeconds(s) * s.form.length * 8
export const recording = (s: Theme) => s.file + ".mp3"

export type Note = {
  part: Part
  pitch: number
  time: number
  seconds: number
  level: number
  attack: number
  release: number
}

export function arrange(s: Theme, bar: number, where: SoundLocation, cycle = 0) {
  const passage = Math.floor(bar / 8),
    j = bar % 8
  const [phrase, lo, hi, lead] = s.form[passage]
  const [harmony, tune] = s.phrases[phrase]
  const root = passage === s.form.length - 1 && j >= 6 ? 1 : Number(harmony[j])
  const eighth = 30 / s.tempo
  const length = barSeconds(s)
  const { orbit, water, peaks, ice, flight, night } = landscapeSound(where)
  const lift = 0.09 * flight + 0.04 * peaks - 0.06 * orbit - 0.115 * night
  const tail = passage === s.form.length - 1
  const energy = clamp(mix(lo, hi, j / 7) + (tail ? 0 : lift), 0.08, 1)
  const rise = 0.22 + energy * 0.91
  const { texture } = s
  const waterMusic = texture === "ripples"
  const glass = texture === "glass"
  const climb = texture === "ascent"
  const pulse = texture === "ostinato"
  const reprise = texture === "reprise"
  const quiet = passage === 0 || passage === 4 || tail
  // Give each soloist room in the spectrum. Long strings bloom late in
  // the chamber pieces, receding to a single desk in the middle eight.
  const bloom = smooth(0.35, 0.93, energy)
  const strings = waterMusic
    ? 0.22 + 0.42 * bloom
    : glass
      ? quiet
        ? 0.11
        : 0.33 + 0.42 * bloom
      : pulse
        ? 0.3 + 0.27 * bloom
        : climb
          ? 0.46 + 0.37 * bloom
          : reprise
            ? quiet
              ? 0.25
              : 0.54 + 0.35 * bloom
            : 1
  const bed = rise * strings
  const part: Note[] = []
  const degree = (d: number) => s.tonic + s.scale[(d - 1) % 7] + 12 * Math.floor((d - 1) / 7)
  const key = (d: number, center: number) => {
    const n = degree(root + d - 1)
    return n + 12 * Math.round((center - n) / 12)
  }
  const tone = (
    voice: Part,
    pitch: number,
    time: number,
    seconds: number,
    level: number,
    attack = 0.24,
    release = 0.55,
  ) => {
    part.push({ part: voice, pitch, time, seconds, level, attack, release })
  }
  const tonic = key(1, 34)
  const last = tail && j === 7
  // A quiet two-bar call and response foreshadows the first solo. Leave
  // two whole bars of space each time for the resonances to die away.
  if (!passage && s.prelude && j % 4 < 2) {
    const voice = s.prelude[Math.floor(j / 4)]
    const octave = ["violin", "flute", "clarinet"].includes(voice) ? 12 : 0
    const line = tune.split(" ")[j]
    const first = parseInt(line[0], 16)
    const next = line.slice(1).search(/[1-9A-C]/) + 1
    const entry = j % 4 === 0 ? 0.42 : 0.015
    const level = (voice === "horn" || octave ? 0.119 : 0.23) * (0.92 + energy * 0.4)
    if (first)
      tone(
        voice,
        degree(first) + octave,
        entry,
        (next || line.length) * eighth - entry + 0.46,
        level,
        0.58,
        0.58,
      )
    if (next)
      tone(
        voice,
        degree(parseInt(line[next], 16)) + octave,
        next * eighth,
        (line.length - next) * eighth + 0.27,
        level * 0.92,
        0.32,
        0.42,
      )
  }
  // The exposition sits over a held pedal. Long, overlapping envelopes keep
  // the harmonics moving between the shorter breaths of the sampled players.
  const bass = passage === 0 && j < 4 && root !== 5 ? s.tonic - (s.tonic > 49 ? 24 : 12) : tonic
  if (!last && !(glass && quiet && j % 4 >= 2)) {
    tone("pedal", bass, 0, length + 0.88, 0.07 * (pulse ? rise : bed), 0.72, 1.15)
    tone(
      "halo",
      key(5, 62),
      0.1,
      length + 1.38,
      (0.056 + 0.031 * orbit + 0.026 * ice + 0.016 * night) * (glass ? rise * 0.78 : bed),
      1.2,
      1.42,
    )
    if (energy > 0.3 || j % 2 === 0)
      tone("halo", key(j % 4 === 0 ? 9 : 3, 70), 0.26, length + 1.45, 0.04 * bed, 0.98, 1.54)
  }
  if ((!bar || energy > 0.28) && !(glass && quiet)) {
    tone("bass", bass, 0, length + 0.37, 0.32 * (pulse || climb ? rise : bed), 0.49, 0.79)
    tone("cello", key(1, 46), 0.04, length + 0.48, 0.35 * bed, 0.45, 0.95)
  }
  if (!last && !(glass && quiet)) {
    tone("viola", key(5, 55), 0.09, length + 0.61, 0.266 * bed, 0.86, 0.84)
    tone("violin", key(3, 68), 0.15, length + 0.63, 0.24 * bed, 0.86, 1.03)
  }
  if (energy > 0.62 && !waterMusic && !glass) {
    tone("cello", key(5, 51), 0.21, length + 0.38, 0.22 * energy * strings, 0.49, 0.76)
    tone("violin", key(1, 76), 0.35, length + 0.32, 0.16 * energy * strings, 0.73, 0.77)
    tone("horn", key(5, 52), 0.14, length + 0.4, (0.105 + 0.078 * peaks) * energy, 0.66, 0.87)
    if (energy > 0.81) tone("horn", key(1, 56), 0.23, length + 0.25, 0.13 * energy, 0.68, 0.94)
  }
  // A fugitive high answer over the water. In the highlands the same line
  // migrates to the horns and wide string octaves, always at phrase boundaries.
  if (lead && (lead === "piano" || (!last && (!tail || j < 6)))) {
    const melody = tune.split(" ")[j]
    const voice =
      peaks > 0.65 && (lead === "viola" || lead === "clarinet")
        ? "horn"
        : water > 0.57 && lead === "oboe"
          ? "flute"
          : lead
    const octave = ["cello", "horn", "viola"].includes(voice) ? 0 : 12
    for (let i = 0; i < melody.length; i++) {
      const n = parseInt(melody[i], 16)
      if (!n) continue
      let end = i + 1
      while (melody[end] === ".") end++
      const pitch = degree(n) + octave
      const seconds = (end - i) * eighth + 0.18
      const time = i * eighth + 0.03
      const level =
        voice === "horn" ? 0.226 : voice === "violin" || voice === "viola" || voice === "cello" ? 0.43 : 0.185
      if (voice === "piano") {
        tone("piano", pitch, time, Math.min(4.4, seconds + 1.7), 0.23 + 0.38 * energy, 0.007, 0.61)
        continue
      }
      tone(voice, pitch, time, seconds, level * rise, voice === "horn" ? 0.31 : 0.18, 0.36)
      if (energy > 0.76 && !waterMusic && !glass) {
        tone(
          octave === 0 ? "violin" : "cello",
          pitch + (octave === 0 ? 12 : -12),
          time + 0.036,
          seconds + 0.17,
          0.25 * energy,
          0.26,
          0.52,
        )
      } else if (water + ice > 0.52 && end - i >= 3) {
        tone("halo", degree(n) + 12, time + 0.28, seconds + 0.83, 0.032, 0.5, 1.04)
      }
    }
  }

  // Let the motif recede between waves. New turns only change ornamentation,
  // never the underlying voice leading or the bar length.
  const variant = (cycle + passage + Math.floor(j / 4)) % 3
  const rootPitch = key(1, 51)
  const chord = (d: number) => rootPitch + degree(root + d - 1) - degree(root)
  if (glass) {
    // Let the ice answer a high, felted note with a much more distant
    // glint. Leave space for the decay instead of marking every downbeat.
    if (j % 4 === 0 || (j % 4 === 2 && !tail)) {
      const pitch = key(j % 4 === 0 ? 1 : 5, 76)
      tone("piano", pitch, 0.04, 4.12, 0.29 + 0.13 * ice, 0.014, 1.1)
      tone("bell", pitch + 12, 0.12, 3.64, 0.06 + 0.055 * ice, 0.028, 0.95)
      tone("piano", key(3, 83), eighth * (3 + variant * 0.5), 3.31, 0.21, 0.012, 0.96)
    }
    if ((!quiet || !j) && !last) tone("piano", key(1, 48), 0.02, 4.3, 0.36 + 0.28 * rise, 0.021, 0.85)
    if (j === 7 && (passage === 1 || passage === 5)) {
      tone("cymbal", 55, length - 1.6, 4.6, 0.086, 1.3, 2.4)
    }
    if (quiet && j % 4 >= 2 && !lead) return part
  }
  if (reprise && !last) {
    // The left hand supports the woodwinds at first and then carries
    // the cadence alone, an octave below the returning four-bar theme.
    const level = tail ? 0.18 + 0.29 * energy : 0.26 + 0.21 * rise
    tone("piano", key(1, 45), 0, length + 0.38, level, 0.009, 0.74)
    tone("piano", key(5, 55), eighth, length, level * 0.68, 0.009, 0.67)
    if (quiet && !tail) {
      tone("piano", chord(10), 3 * eighth, 2.45, level * 0.84, 0.009, 0.66)
      tone("piano", chord(j % 2 ? 8 : 12), 5 * eighth, 2.7, level, 0.009, 0.67)
    }
  }
  if (climb || pulse) {
    // The mountains group five beats as 3+3+2+2 eighths. The continental
    // theme moves in four triplets against a slower, half-time brass line.
    if (!tail && energy > 0.56 && (j % 2 === 0 || energy > 0.88)) {
      tone(
        "trombone",
        key(1, 41),
        0.07,
        length * (pulse ? 0.79 : 0.9),
        (pulse ? 0.19 : 0.12) * rise,
        0.46,
        0.7,
      )
      if (pulse && energy > 0.86) tone("trombone", key(5, 51), 0.11, length * 0.62, 0.105, 0.28, 0.57)
    }
    if (j === 7 && (passage === 2 || passage === 5)) {
      tone("cymbal", 60, length - 1.18, 4.4, 0.175, 0.91, 2.7)
    }
  }
  for (let i = 0; i < s.pattern.length; i++) {
    const accent = s.accents.includes(i)
    const value = parseInt(s.pattern[i], 16)
    const t = i * eighth
    if (waterMusic) {
      // Two rippling sixteenth notes at a time, travelling back and forth
      // between the hands. On land the harp leaves gaps for the flute.
      if (last || (tail && j > 4)) continue
      const figure = (variant + j) % 2 ? "158AC8A81585" : "15A858C8A585"
      const resonant = 0.36 + 0.19 * water + 0.17 * rise
      for (let half = 0; half < 2; half++) {
        const k = i * 2 + half
        if (half && (energy + 0.24 * water < 0.46 || (j % 2 && i > 3))) continue
        if (quiet && i > 3 && j % 2) continue
        const weight = k === 0 ? 1.32 : accent && !half ? 1 : half ? 0.47 : 0.72
        tone(
          "harp",
          chord(parseInt(figure[k], 16)),
          t + half * eighth * 0.5,
          2.53 - 0.84 * half,
          resonant * weight,
          0.006,
          0.54,
        )
      }
      if (i === 0 || (i === 3 && !quiet))
        tone("pizz", key(i === 0 ? 1 : 5, 44), t, 1.4, 0.44 * rise + 0.16, 0.008, 0.5)
      if (i === 2 && j % 2 === 0 && !tail)
        tone("piano", key(3, 79), t + 0.03, 2.4, 0.16 + 0.17 * water, 0.014, 0.56)
      continue
    }
    if ((pulse || climb) && !tail && passage !== 4) {
      const driving = energy + 0.12 * flight
      const play = accent || (value && (driving > 0.51 || (j + i) % 3 === 0))
      if (play && (pulse || driving > 0.36)) {
        const bassNote = key(i === 0 || i === 6 || (i === 3 && climb) ? 1 : 5, 44)
        const pressure = (accent ? 0.66 : 0.39) * (0.44 + 0.66 * rise)
        tone("celloShort", bassNote, t, 0.66, pressure, 0.011, 0.24)
        if (driving > 0.49 && (value || accent)) {
          const upper = value ? chord(value) : bassNote + 12
          tone(
            "violinShort",
            upper < 56 ? upper + 12 : upper,
            t + 0.013,
            0.58,
            pressure * (climb ? 0.7 : 0.46),
            0.014,
            0.23,
          )
        }
        if (accent && (i === 0 || (j % 2 === 1 && (i === 6 || driving > 0.88)))) {
          tone("timpani", bassNote, t, 1.83, (pulse ? 0.67 : 0.47) * rise, 0.005, 0.81)
          if (i === 0 && driving > 0.57) tone("drum", 30, t, 1.12, 0.68 * rise, 0.004, 0.71)
        }
      }
      if (pulse && i % 3 === 2 && driving > 0.71) tone("pizz", key(5, 51), t, 0.81, 0.35, 0.005, 0.29)
      continue
    }
    if (glass || (reprise && quiet) || (pulse && tail)) continue
    if (
      value &&
      !last &&
      ((i === 0 && (j % 2 === 0 || energy > 0.29)) ||
        (energy + 0.13 * water > 0.43 && (accent || (i + j + variant) % 3 === 0)) ||
        energy + 0.11 * water > 0.74 ||
        (bar === 0 && i >= 4))
    ) {
      let pitch = chord(value)
      if (i && variant === 1 && i % 3 === 0) pitch += 12
      tone(
        "harp",
        pitch,
        t,
        Math.min(length + 0.23 - t * 0.37, 3.8),
        (i === 0 ? 0.36 : accent ? 0.28 : 0.19) * (0.54 + 0.36 * rise + 0.25 * water),
        0.008,
        0.52,
      )
    }
    if (!tail && energy + 0.12 * flight > 0.54 && (accent || (energy > 0.78 && i % 2 === 1))) {
      const n = key(i === 0 || i % 3 === 0 ? 1 : 5, accent ? 46 : 52)
      tone("pizz", n, t, 1.17, (accent ? 0.33 : 0.17) * rise, 0.007, 0.28)
      if (accent) tone("cello", n, t, eighth * 1.41, 0.4 * energy, 0.064, 0.18)
    }
    if (!tail && accent && (i === 0 || (energy > 0.78 && j % 2 === 1)) && energy + 0.08 * flight > 0.6) {
      tone("drum", i === 0 ? 31 : 37, t, 0.98, (i === 0 ? 0.58 : 0.32) * energy, 0.003, 0.54)
    }
  }
  if (texture === "overture" && (j === 0 || ((ice > 0.57 || night > 0.7) && j === 4)) && !tail) {
    tone("bell", key(5, 79), eighth * 1.07, 3.15, 0.095 + 0.06 * ice, 0.012, 0.81)
    if (night > 0.5) tone("harp", key(9, 72), eighth * 3.15, 2.8, 0.16 * night, 0.02, 0.98)
  }
  if (!waterMusic && !glass && !reprise && (!bar || (!tail && energy > 0.66 && j % 4 === 0))) {
    tone("impact", bass, 0, 3.1, 0.105 + 0.11 * energy, 0.006, 2.77)
  }
  if ((texture === "overture" || reprise) && j === 7 && !tail && s.form[passage + 1][1] > 0.5) {
    tone("swell", 60, length * 0.23, length * 0.77 + 0.83, 0.215 * energy, length * 0.77, 0.81)
  }
  if (tail && j === 6 && !glass) {
    tone("pedal", tonic, 0, length * 1.56, 0.055, 0.65, 2.62)
    tone("harp", key(1, 54), 0, 3.9, 0.26, 0.018, 1.12)
  }
  return part
}
