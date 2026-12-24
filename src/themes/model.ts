import type { Tint } from "../globe/painted.ts"
import { tintOf } from "../globe/painted.ts"
import { english, t } from "../i18n.ts"

export const modes = [
  "reinos",
  "imperios",
  "gobierno",
  "fe",
  "casas",
  "riqueza",
  "poblacion",
  "terreno",
] as const
export type Mode = (typeof modes)[number]
export const isMode = (name: string): name is Mode => (modes as readonly string[]).includes(name)

/** Every date with a map. Zero is today. */
export const years = [
  -500, -400, -323, -300, -200, -100, -1, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1279,
  1300, 1400, 1492, 1500, 1530, 1600, 1650, 1700, 1715, 1783, 1800, 1815, 1871, 1900, 1914, 1919, 1938, 1945,
  1960, 1975, 1989, 1991, 2000, 2012, 2019, 0,
]
/** The dates for which there is something solid to show. */
const reach: Record<Mode, (year: number) => boolean> = {
  reinos: () => true,
  imperios: (y) => y >= 1530 || !y,
  gobierno: (y) => y >= 1800 || !y,
  fe: (y) => y <= 1815,
  casas: () => true,
  riqueza: (y) => y >= 1815 || !y,
  poblacion: (y) => y >= 1815 || !y,
  terreno: (y) => !y,
}
export const yearsOf = (mode: Mode) => years.filter(reach[mode])
/** The date closest to the one asked for. */
export function closest(mode: Mode, year: number) {
  const civil = (y: number) => y || new Date().getFullYear()
  return yearsOf(mode).reduce((a, b) =>
    Math.abs(civil(b) - civil(year)) < Math.abs(civil(a) - civil(year)) ? b : a,
  )
}

export type Faith = keyof typeof faiths
export type Rule = keyof typeof rules
/** What is known of a territory at one date. See tools/themes.py. */
export type Realm = {
  /** The faith of the court or, today, of most people, with its share and year. */
  f?: Faith | [Faith, number | null, number | null]
  /** The faith is that of the power that ruled it. */
  i?: 1
  /** The ruling house, in Spanish and in English. */
  h?: [string, string]
  /** English Wikipedia. */
  w?: string
  /** The map keeps an older name. */
  old?: 1
  /** The power it belongs to: colony, vassal or protectorate, mandate, occupied. */
  o?: [string, "c" | "v" | "m" | "o"]
  g?: Rule
  /** Electoral democracy, from 0 to 1. */
  e?: number
  /** Head of state. */
  r?: string
  /** Product per person in dollars of 2011, and its year. */
  y?: [number, number]
  /** Thousands of people, people per km² and the year. */
  p?: [number, number, number]
}
export type Table = Record<string, Realm>
export type Power = { es: string; en: string; tint: string; names: string[] }
export type Index = {
  years: Record<string, [number, number]>
  powers: Record<string, Power>
  terrain: { world: number[]; countries: Record<string, number[]> }
}

type Kind = { name: string; tint: string }
/** Related faiths have related colours, and differ in lightness too. */
export const faiths = {
  antigua: {
    name: t("Dioses antiguos y religiones locales", "Ancient gods and local religions"),
    tint: "#d3c5a1",
  },
  zoro: { name: t("Zoroastrismo", "Zoroastrianism"), tint: "#e8a987" },
  tengri: { name: t("Cielo de las estepas", "Sky of the steppes"), tint: "#a9cbd9" },
  cristiana: { name: t("Cristianismo, sin separar ramas", "Christianity, all branches"), tint: "#c9d3ee" },
  catolica: { name: t("Catolicismo", "Catholicism"), tint: "#ead58f" },
  ortodoxa: { name: t("Cristianismo ortodoxo", "Orthodox Christianity"), tint: "#b7a3d6" },
  protestante: { name: t("Protestantismo", "Protestantism"), tint: "#8fb0de" },
  miafisita: {
    name: t("Iglesias orientales antiguas", "Oriental Orthodox churches"),
    tint: "#8d86b8",
  },
  arriana: { name: t("Cristianismo arriano", "Arian Christianity"), tint: "#d9b3c9" },
  suni: { name: t("Islam suní", "Sunni Islam"), tint: "#92c79b" },
  chii: { name: t("Islam chií", "Shia Islam"), tint: "#5f9f8b" },
  ibadi: { name: t("Islam ibadí", "Ibadi Islam"), tint: "#c5dd9e" },
  islam: { name: t("Islam, sin separar ramas", "Islam, all branches"), tint: "#b5dcc0" },
  judia: { name: t("Judaísmo", "Judaism"), tint: "#7fb8cf" },
  hindu: { name: t("Hinduismo", "Hinduism"), tint: "#eea66e" },
  budista: { name: t("Budismo", "Buddhism"), tint: "#e7c25f" },
  sij: { name: t("Sijismo", "Sikhism"), tint: "#c98d5b" },
  china: {
    name: t("Cielo, antepasados y Confucio", "Heaven, ancestors and Confucius"),
    tint: "#dd8d86",
  },
  sinto: { name: t("Sintoísmo y budismo de Japón", "Shinto and Buddhism of Japan"), tint: "#efb6bd" },
  maniquea: { name: t("Maniqueísmo", "Manichaeism"), tint: "#b98fa8" },
  ninguna: { name: t("La mayoría no declara religión", "Most declare no religion"), tint: "#b4b8bf" },
} satisfies Record<string, Kind>
export const rules = {
  mon: {
    name: t("Monarquía con parlamento débil o sin él", "Monarchy with a weak parliament or none"),
    tint: "#b79ad0",
  },
  mopa: { name: t("Monarquía parlamentaria", "Parliamentary monarchy"), tint: "#8fb4e3" },
  dem: { name: t("República democrática", "Democratic republic"), tint: "#93cba0" },
  aut: { name: t("República sin democracia plena", "Republic without full democracy"), tint: "#ead28b" },
  uni: { name: t("Partido único o partidos prohibidos", "Single party, or parties banned"), tint: "#dd8f80" },
  mil: { name: t("Poder tomado por las armas", "Power taken by force of arms"), tint: "#a08672" },
} satisfies Record<string, Kind>
export const lands: Kind[] = [
  { name: t("Llanura baja", "Low plain"), tint: "#a3cf9b" },
  { name: t("Llanura alta", "High plain"), tint: "#d5dc9c" },
  { name: t("Colinas", "Hills"), tint: "#e8c98b" },
  { name: t("Meseta", "Plateau"), tint: "#d29a6c" },
  { name: t("Montaña", "Mountains"), tint: "#93695b" },
  { name: t("Alta montaña", "High mountains"), tint: "#f3eee8" },
]
/** Lower limits of each step. */
export const steps = {
  riqueza: [0, 1000, 2000, 5000, 10_000, 20_000, 40_000],
  poblacion: [0, 2, 10, 30, 80, 200, 500],
}
const ramps = {
  riqueza: ["#ece2c6", "#dcdba6", "#b4cf95", "#86bd97", "#5fa39d", "#4a829b", "#46608f"],
  poblacion: ["#f0e6cf", "#eed3ab", "#ebb98c", "#e09a7c", "#c97a7a", "#a45e7b", "#754b78"],
}
export const stepOf = (mode: keyof typeof steps, value: number) =>
  steps[mode].filter((limit) => value >= limit).length - 1

/** Pastel, and told apart by lightness as well as by hue. */
const tones = [
  "#e6b48a",
  "#8fb6dc",
  "#a9cf9a",
  "#d79aa0",
  "#b7a4d8",
  "#ecd896",
  "#86c3bb",
  "#c9a07c",
  "#dcb6d3",
  "#d3bdf0",
  "#9aa9cf",
  "#c6d98c",
  "#e9a9b8",
  "#8fd0d8",
  "#efc7a4",
  "#cf9f8e",
]
const unknown = "#8b8f98"
/** Places that rule themselves, beside the empires. */
const free = "#ddd6c4"

export type Shape = { key: string; km2: number }
export type Class = {
  id: number
  tint: Tint
  name: string
  /** Territories and surface. */
  count: number
  km2: number
  /** Without data. */
  blank?: true
}
export type Sheet = { ids: Uint8Array; classes: Class[] }

const hash = (text: string) => {
  let h = 2166136261
  for (const char of text) h = Math.imul(h ^ char.codePointAt(0)!, 16777619)
  return h >>> 0
}
const apart = (a: number, b: number) => {
  const [one, two] = [tintOf(tones[a]), tintOf(tones[b])]
  return Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2])
}
/** Tones that neighbours do not share. A name keeps its own whenever it can,
 * so that a kingdom looks the same from one date to the next. */
function share(groups: string[], near: Map<string, Set<string>>) {
  const given = new Map<string, number>()
  for (const group of groups) {
    const taken = [...(near.get(group) ?? [])].flatMap((other) => given.get(other) ?? [])
    const first = hash(group) % tones.length
    // Prefer a hue that nobody around could mistake for theirs.
    const order = tones.map((_, i) => (first + i * 5) % tones.length)
    const tone =
      order.find((i) => taken.every((other) => apart(i, other) > 62)) ??
      order.find((i) => !taken.includes(i)) ??
      first
    given.set(group, tone)
  }
  return given
}
const lighter = (hex: string) =>
  tintOf(hex).map((v, i) => (i < 3 ? Math.round(v + (250 - v) * 0.42) : v)) as Tint

export const faithOf = (realm?: Realm): Faith | undefined => (Array.isArray(realm?.f) ? realm.f[0] : realm?.f)
export const houseOf = (realm?: Realm) => realm?.h?.[english ? 1 : 0]
/** "Yuan (Borjigin)" is a branch of the Borjigin. Branches share a colour. */
export const familyOf = (realm?: Realm) => houseOf(realm)?.replace(/^.* \((.+)\)$/, "$1")
export const powerName = (power: Power) => (english ? power.en : power.es)

/** Give each territory a class, and each class its colour. */
export function classify(
  mode: Mode,
  shapes: Shape[],
  table: Table,
  index: Index,
  neighbours: [number, number][],
): Sheet {
  const ids = new Uint8Array(shapes.length)
  const classes: Class[] = []
  const known = new Map<string, Class>()
  const put = (i: number, key: string, name: string, tint: Tint, blank?: true) => {
    let entry = known.get(key)
    if (!entry) {
      entry = { id: classes.length + 1, tint, name, count: 0, km2: 0, ...(blank ? { blank } : {}) }
      classes.push(entry)
      known.set(key, entry)
    }
    entry.count++
    entry.km2 += shapes[i].km2
    ids[i] = entry.id
  }
  const missing = (i: number) => put(i, "", t("Sin datos", "No data"), tintOf(unknown, 185), true)
  /** Groups of territories, the largest first, with the ones they touch. */
  const tint = (group: (i: number) => string | undefined) => {
    const size = new Map<string, number>(),
      near = new Map<string, Set<string>>()
    shapes.forEach(({ km2 }, i) => {
      const name = group(i)
      if (name) size.set(name, (size.get(name) ?? 0) + km2)
    })
    for (const [a, b] of neighbours) {
      const one = group(a),
        two = group(b)
      if (!one || !two || one === two) continue
      for (const [x, y] of [
        [one, two],
        [two, one],
      ]) {
        if (!near.has(x)) near.set(x, new Set())
        near.get(x)!.add(y)
      }
    }
    return share(
      [...size].sort((a, b) => b[1] - a[1]).map(([name]) => name),
      near,
    )
  }

  if (mode === "reinos") {
    const given = tint((i) => shapes[i].key)
    shapes.forEach(({ key }, i) => {
      const tone = given.get(key)!
      put(i, String(tone), "", tintOf(tones[tone]))
    })
    return { ids, classes }
  }
  if (mode === "casas") {
    const house = (i: number) => familyOf(table[shapes[i].key])
    const given = tint(house)
    shapes.forEach((_, i) => {
      const name = house(i)
      if (name) put(i, name, name, tintOf(tones[given.get(name)!]))
      else missing(i)
    })
    return { ids, classes }
  }
  const home = new Map(Object.entries(index.powers).flatMap(([key, p]) => p.names.map((n) => [n, key])))
  const ruling = new Set(shapes.map(({ key }) => table[key]?.o?.[0]))
  shapes.forEach(({ key }, i) => {
    const realm = table[key]
    if (mode === "imperios") {
      const power = realm?.o?.[0] ?? (index.powers[key] ? key : home.get(key))
      if (!power || !ruling.has(power))
        return put(
          i,
          "-",
          t("Se gobiernan solos o sin datos", "Self-ruled, or no data"),
          tintOf(free, 150),
          true,
        )
      const { tint } = index.powers[power]
      const tied = realm?.o && realm.o[1] !== "c"
      const name = powerName(index.powers[power])
      if (tied)
        put(
          i,
          power + "v",
          name + t(" · protectorados y vasallos", " · protectorates and vassals"),
          lighter(tint),
        )
      else put(i, power, name, tintOf(tint))
      return
    }
    if (mode === "gobierno") {
      if (realm?.o)
        return put(i, "o", t("Depende de otra potencia", "Ruled by another power"), tintOf("#c8c3b8"))
      return realm?.g ? put(i, realm.g, rules[realm.g].name, tintOf(rules[realm.g].tint)) : missing(i)
    }
    if (mode === "fe") {
      const faith = faithOf(realm)
      return faith ? put(i, faith, faiths[faith].name, tintOf(faiths[faith].tint)) : missing(i)
    }
    if (mode === "riqueza" || mode === "poblacion") {
      const value = mode === "riqueza" ? realm?.y?.[0] : realm?.p?.[1]
      if (value === undefined) return missing(i)
      const step = stepOf(mode, value)
      return put(i, String(step), String(step), tintOf(ramps[mode][step]))
    }
    missing(i)
  })
  return { ids, classes }
}
