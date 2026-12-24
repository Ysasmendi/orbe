import { t, same } from "../i18n.ts"
import type { Areas, Atlas, Border, Category } from "../atlas.ts"
import { countryAt, studyUrl } from "../atlas.ts"
import { angular, clamp, R, RAD, wrap } from "../geo.ts"
import type { Position } from "../geo.ts"
import type { RecordEntry } from "../records.ts"
import { chance, hash, playable, shuffled } from "./rounds.ts"
import { legibility, redact } from "./redact.ts"
import type { Piece } from "./redact.ts"

export type ClueId = "ground" | "height" | "archive" | "star" | "old" | "sun" | "name" | "balloon"
export const clues: { id: ClueId; name: string; cost: number; about: string }[] = [
  {
    id: "ground",
    name: t("En qué se apoya", "What it rests on"),
    cost: 1,
    about: t("Cuánto hay de río, de cresta o de regla", "How much is river, ridge or ruler"),
  },
  {
    id: "height",
    name: t("Altímetro", "Altimeter"),
    cost: 1,
    about: t("El perfil de la línea de punta a punta", "The profile of the line from end to end"),
  },
  {
    id: "balloon",
    name: t("Subir en globo", "Go up in a balloon"),
    cost: 1,
    about: t("Ver más lejos. Se puede repetir", "See further. Can be repeated"),
  },
  {
    id: "archive",
    name: t("Papel tachado", "Crossed-out paper"),
    cost: 2,
    about: t("Un episodio real, con los nombres borrados", "A real episode, with the names blotted out"),
  },
  {
    id: "star",
    name: t("Sextante", "Sextant"),
    cost: 2,
    about: t("La latitud, con cinco grados de margen", "The latitude, to within five degrees"),
  },
  {
    id: "old",
    name: t("Mapa de 1914", "Map of 1914"),
    cost: 2,
    about: t("Quién gobernaba aquí aquel año", "Who ruled here that year"),
  },
  {
    id: "sun",
    name: t("Reloj de sol", "Sundial"),
    cost: 3,
    about: t("La longitud, medida con la sombra", "The longitude, measured by shadow"),
  },
  {
    id: "name",
    name: t("Preguntar un nombre", "Ask for a name"),
    cost: 4,
    about: t("El de un lugar cercano", "The name of a place nearby"),
  },
]
export const costOf = (id: ClueId) => clues.find((c) => c.id === id)!.cost

export function composition(border: Border) {
  const kinds = new Map<Category, number>()
  let total = 0
  for (const { type, km } of border.sections) {
    kinds.set(type, (kinds.get(type) ?? 0) + km)
    total += km
  }
  return [...kinds].map(([type, km]) => ({ type, share: km / total })).sort((a, b) => b.share - a.share)
}

/** Heights along the longest stretch, thinned out for a small drawing. */
export function silhouette(profile: number[][] | undefined, count = 90) {
  const all = profile?.flat() ?? []
  if (!all.length) return
  const longest = profile!.reduce((a, b) => (b.length > a.length ? b : a))
  const step = Math.max(1, (longest.length - 1) / (count - 1))
  const line = Array.from(
    { length: Math.min(count, longest.length) },
    (_, i) => longest[Math.min(longest.length - 1, Math.round(i * step))],
  )
  // Not Math.max(...all): a long border has thousands of samples.
  const [low, high] = all.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity])
  return { line, low, high }
}

export function latitudeBand(lat: number) {
  const low = Math.floor(Math.abs(lat) / 5) * 5
  return { low, high: low + 5, south: lat < 0 }
}
/** Mean solar time in Greenwich when the sun is highest at this longitude. */
export function greenwichNoon(lon: number) {
  const minutes = Math.round((((12 - lon / 15 + 24) % 24) * 60) / 5) * 5
  return (Math.floor(minutes / 60) % 24) + ":" + String(minutes % 60).padStart(2, "0")
}

export type Page = { when: string; pieces: Piece[]; text: string }
/** The most legible episode of the chronicle. Variants open other pages. */
export function pageOf(border: Border, record: RecordEntry | undefined, known: Set<string>, variant: number) {
  const pages = (record?.events ?? [])
    .map(([when, text]): Page => ({ when, text, pieces: redact(text, border, known) }))
    .sort((a, b) => legibility(b.pieces) - legibility(a.pieces))
  return pages[pages.length > 2 ? variant % 2 : 0] as Page | undefined
}

export type Source = { label: string; url: string }
export function sourcesOf(border: Border, record: RecordEntry | undefined, when?: string): Source[] {
  const list: Source[] = []
  const own = when && record?.documents?.[when]
  if (own) list.push({ label: own[0], url: own[1] })
  if (border.study)
    list.push({ label: same("International Boundary Study ") + border.study, url: studyUrl(border.study) })
  if (record?.reference) {
    const wiki = record.reference.includes("wikipedia.org")
    list.push({ label: wiki ? same("Wikipedia") : t("Referencia", "Reference"), url: record.reference })
  }
  if (!list.length)
    for (const [label, url] of Object.values(record?.documents ?? {}).slice(0, 2)) list.push({ label, url })
  return list
}

const telling = new Set(
  same("Río Cumbre Lago Cordillera Desierto Meseta Golfo Delta Catarata Valle Depresión").split(" "),
)
/** Something with a name near the visitor, but not half a continent. */
export function landmark(atlas: Atlas, here: Position) {
  let best: { name: string; landform: string; km: number; place: Position } | undefined
  for (const place of Object.values(atlas.landscapes)) {
    if (!telling.has(place.landform) || place.span > 1500) continue
    const km = angular(place, here) * R
    if (km < (best?.km ?? 900)) best = { name: place.name, landform: place.landform, km, place }
  }
  return best
}
const winds = [
  t("norte", "north"),
  t("nordeste", "north-east"),
  t("este", "east"),
  t("sudeste", "south-east"),
  t("sur", "south"),
  t("sudoeste", "south-west"),
  t("oeste", "west"),
  t("noroeste", "north-west"),
]
export function heading(from: Position, to: Position) {
  const x = wrap(to.lon - from.lon) * Math.cos(((from.lat + to.lat) / 2) * RAD)
  const angle = Math.atan2(x, to.lat - from.lat) / RAD
  return winds[Math.round((angle + 360) / 45) % 8]
}

/** Old maps name every territory in Spanish. Those that still exist are in
 * the atlas under the name that the visitor knows. */
export function nameNow(atlas: Atlas, name: string) {
  const country = Object.values(atlas.countries).find((c) => c.name === name || c.aliases.includes(name))
  return country?.name ?? name
}

/** Who held the land on either side of a point in an old map. */
export function rulersAt(atlas: Atlas, areas: Areas, here: Position, border: Border) {
  const found = new Set<string>()
  for (const d of [0, 0.12, 0.35])
    for (let a = 0; a < 8; a++) {
      const lat = clamp(here.lat + d * Math.cos(a * 45 * RAD), -89, 89)
      const lon = wrap(here.lon + (d * Math.sin(a * 45 * RAD)) / Math.cos(lat * RAD))
      const name = countryAt(areas, { lon, lat })
      if (name) found.add(nameNow(atlas, name))
    }
  const now = [border.a.name, border.b.name]
  const names = [...found]
  return {
    names: names.filter((n) => !now.includes(n)),
    // Saying «Francia» for France would leave nothing to find out.
    same: names.filter((n) => now.includes(n)).length,
  }
}

/** Three reasons, one of them true. The other two belong to borders that
 * rest on something else, so that the ground is enough to rule them out. */
export function reasons(atlas: Atlas, border: Border, known: Set<string>, variant: number) {
  const next = chance(hash("razon" + border.pair + variant))
  const main = composition(border)[0].type
  const own = new Set([border.a.code, border.b.code])
  const others: { border: Border; pieces: Piece[] }[] = []
  const used = new Set([main])
  for (const strict of [true, false]) {
    for (const b of shuffled(playable(atlas), next)) {
      if (others.length === 2) break
      const type = composition(b)[0].type
      if (b === border || own.has(b.a.code) || own.has(b.b.code) || used.has(type)) continue
      if (strict && b.origin === border.origin) continue
      const pieces = redact(b.note, b, known)
      if (legibility(pieces) < 0.78 || others.some((o) => o.border === b)) continue
      others.push({ border: b, pieces })
      used.add(type)
    }
  }
  return shuffled(
    [
      { border, pieces: redact(border.note, border, known), right: true },
      ...others.map((o) => ({ ...o, right: false })),
    ],
    next,
  )
}
export type Reason = ReturnType<typeof reasons>[number]
