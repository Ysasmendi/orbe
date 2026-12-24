import { english, locale, same, t } from "./i18n.ts"
import { regionName } from "./names.ts"
import { contains, decode, framePaths } from "./geo.ts"
import type { Place, Point, Position } from "./geo.ts"
import { borderColors } from "./palette.ts"

export const categories = {
  water: {
    label: t("Ríos y lagos", "Rivers and lakes"),
    color: borderColors.water,
    explanation: t(
      "Cauces, orillas y límites que cruzan lagos u otros cuerpos de agua.",
      "Riverbeds, banks and boundaries that cross lakes or other bodies of water.",
    ),
  },
  ridge: {
    label: t("Montañas", "Mountains"),
    color: borderColors.ridge,
    explanation: t(
      "Crestas, divisorias de aguas y otros accidentes del relieve.",
      "Ridges, watersheds and other features of the terrain.",
    ),
  },
  straight: {
    label: t("Geométricas", "Geometric"),
    color: borderColors.straight,
    explanation: t(
      "Paralelos, meridianos y rectas entre dos puntos convenidos.",
      "Parallels, meridians and straight lines between two agreed points.",
    ),
  },
  colonial: {
    label: t("Coloniales", "Colonial"),
    color: borderColors.colonial,
    explanation: t(
      "Trazados heredados del reparto o de la administración colonial.",
      "Lines inherited from colonial partition or administration.",
    ),
  },
  history: {
    label: t("Históricas", "Historical"),
    color: borderColors.history,
    explanation: t(
      "Antiguos límites de reinos, provincias o jurisdicciones.",
      "Old limits of kingdoms, provinces or jurisdictions.",
    ),
  },
  pact: {
    label: t("Políticas", "Political"),
    color: borderColors.pact,
    explanation: t(
      "Tratados, particiones y acuerdos políticos o administrativos.",
      "Treaties, partitions and political or administrative agreements.",
    ),
  },
  conflict: {
    label: t("Conflictos", "Conflict"),
    color: borderColors.conflict,
    explanation: t(
      "Guerras, armisticios, líneas de control y determinados límites en litigio.",
      "Wars, armistices, lines of control and certain disputed boundaries.",
    ),
  },
} as const
export type Category = keyof typeof categories
export const types = Object.keys(categories) as Category[]
export const origins = {
  colonial: t("Delimitación colonial", "Colonial delimitation"),
  history: t("Límite histórico", "Historical boundary"),
  pact: t("Acuerdo político", "Political agreement"),
  conflict: t("Conflicto o armisticio", "Conflict or armistice"),
}
export const originTypes = Object.keys(origins) as (keyof typeof origins)[]
type Status = "regular" | "disputed" | "control" | "special" | "approximate"
export const statusLabels = {
  regular: "",
  disputed: t("Sector disputado", "Disputed sector"),
  control: t("Línea de control", "Line of control"),
  special: t("Límite especial", "Special boundary"),
  approximate: t("Trazo aproximado", "Approximate line"),
}
export const lineSources = {
  ne: same("Natural Earth"),
  lsib: "LSIB 11.4",
  gb: "geoBoundaries",
  sketch: t("Esquema de Orbe", "Orbe sketch"),
}
type LineSource = keyof typeof lineSources
export type Country = Place & {
  code: string
  name: string
  region: string
  aliases: string[]
  borders: Border[]
}
export type Landscape = Place & {
  id: string
  name: string
  landform: string
  region: string
  alias: string
  centerCode: string
}
export type Segment = {
  index: number
  pair: string
  type: Category
  status: Status
  source: LineSource
  km: number
  points: Point[]
  frame: Place
}
export type Border = {
  pair: string
  a: Country
  b: Country
  title: string
  origin: keyof typeof origins
  note: string
  study?: number
  sections: Segment[]
  frame: Place
  types: Category[]
}
export type Selection =
  { kind: "country"; id: string } | { kind: "border"; id: string; section?: number; event?: number }
type RawCountry = Omit<Country, "code" | "borders">
type RawLandscape = [
  name: string,
  landform: string,
  lon: number,
  lat: number,
  span: number,
  centerCode: string,
  alias: string,
]
type RawBorder = Pick<Border, "origin" | "note" | "study"> & {
  segments: [Category, Status, number, string, LineSource?][]
}
export type Atlas = ReturnType<typeof unpack>
/** The English names and notes, laid over the Spanish files by code. */
export type Translation = {
  countries: Record<string, [name: string, ...aliases: string[]]>
  notes: Record<string, string>
  places: Record<string, string>
}

export function unpack(
  raw: Record<string, RawCountry>,
  rawBorders: Record<string, RawBorder>,
  rawPlaces: Record<string, RawLandscape> = {},
  translation?: Translation,
) {
  const countries: Record<string, Country> = {}
  for (const [code, item] of Object.entries(raw)) {
    const [name = item.name, ...others] = translation?.countries[code] ?? []
    // The Spanish name stays searchable in the English atlas.
    const aliases = [...others, ...item.aliases, ...(name === item.name ? [] : [item.name])]
    countries[code] = { ...item, name, aliases, region: regionName(item.region), code, borders: [] }
  }
  const borders: Record<string, Border> = {}
  const sections: Segment[] = []
  for (const [pair, { origin, note, study, segments }] of Object.entries(rawBorders)) {
    const [a, b] = pair.split("-").map((code) => countries[code])
    const parts = segments.map<Segment>(([type, status, km, encoded, source = "ne"], index) => {
      const points = decode(encoded)
      return { type, status, km, points, index, pair, source, frame: framePaths([points]) }
    })
    sections.push(...parts)
    const kms = new Map<Category, number>()
    for (const s of parts) kms.set(s.type, (kms.get(s.type) ?? 0) + s.km)
    const types = Array.from(kms.keys()).sort((x, y) => kms.get(y)! - kms.get(x)!)
    const title = a.name + " · " + b.name
    const frame = framePaths(parts.map((s) => s.points))
    const entry = {
      pair,
      a,
      b,
      title,
      origin,
      note: translation?.notes[pair] ?? note,
      study,
      sections: parts,
      frame,
      types,
    }
    borders[pair] = entry
    a.borders.push(entry)
    b.borders.push(entry)
  }
  const names = Object.values(countries).sort((a, b) => a.name.localeCompare(b.name, locale))
  for (const c of names)
    c.borders.sort((a, b) => neighbor(a, c).name.localeCompare(neighbor(b, c).name, locale))
  const landscapes: Record<string, Landscape> = {}
  for (const [id, row] of Object.entries(rawPlaces)) {
    const [original, landform, lon, lat, span, centerCode, other] = row
    const region = countries[centerCode]?.region ?? ""
    const name = translation?.places[id] ?? original
    const alias = name === original ? other : original + " " + other
    landscapes[id] = { id, name, landform, lon, lat, span, region, alias, centerCode }
  }
  return { countries, borders, sections, names, landscapes }
}

export function neighbor(border: Border, country: Country) {
  return border.a === country ? border.b : border.a
}

export const hasCountry = (border: Border, code: string) => border.a.code === code || border.b.code === code

// Use the geodesic length of the displayed paths, so that a short enclave
// and a continental watershed don't contribute the same share.
export function distribution(borders: Border[], byOrigin: boolean) {
  const grouped = new Map<Category, number>()
  let total = 0
  for (const border of borders) {
    for (const section of border.sections) {
      const type = byOrigin ? border.origin : section.type
      grouped.set(type, (grouped.get(type) ?? 0) + section.km)
      total += section.km
    }
  }
  const parts = Array.from(grouped, ([type, km]) => ({ type, km, share: km / total }))
  parts.sort((a, b) => b.km - a.km)
  return { total, parts }
}

const rounded = new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 })
export function approximateLength(km: number) {
  return "≈ " + (km < 1 ? rounded.format(km * 1000) + " m" : rounded.format(km) + " km")
}

export function percent(share: number) {
  if (share < 0.01) return t("<1 %", "<1%")
  if (share > 0.99 && share < 1) return t(">99 %", ">99%")
  return Math.round(share * 100) + t(" %", "%")
}

export function studyUrl(study: number) {
  return (
    "https://library.law.fsu.edu/Digital-Collections/LimitsinSeas/pdf/ibs" +
    String(study).padStart(3, "0") +
    ".pdf"
  )
}

async function json<T>(name: string): Promise<T> {
  const res = await fetch("./atlas/" + name + ".json")
  if (!res.ok) throw new Error("Error de carga en " + name)
  return res.json()
}

export async function fetchAtlas() {
  const [countries, borders, places, translation] = await Promise.all([
    json<Record<string, RawCountry>>("countries"),
    json<Record<string, RawBorder>>("borders"),
    json<Record<string, RawLandscape>>("landscapes"),
    english ? json<Translation>("en/names") : undefined,
  ])
  return unpack(countries, borders, places, translation)
}

export type Areas = ReturnType<typeof unpackAreas>
export type Polygon = {
  code: string
  rings: Point[][]
  minX: number
  maxX: number
  minY: number
  maxY: number
}
export function unpackAreas(areas: Record<string, string[][]>) {
  const index: Polygon[] = []
  for (const [code, polys] of Object.entries(areas)) {
    for (const poly of polys) {
      const rings = poly.map(decode)
      let minX = 180,
        maxX = -180,
        minY = 90,
        maxY = -90
      for (const [x, y] of rings[0]) {
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
      index.push({ code, rings, minX, maxX, minY, maxY })
    }
  }
  return index
}
export async function fetchAreas() {
  return unpackAreas(await json<Record<string, string[][]>>("areas"))
}

export function countryAt(index: Areas, { lon, lat }: Position) {
  for (const { minX, minY, maxX, maxY, code, rings } of index) {
    if (lon < minX || lon > maxX || lat < minY || lat > maxY) continue
    if (contains(rings[0], lon, lat) && !rings.slice(1).some((r) => contains(r, lon, lat))) return code
  }
  return undefined
}
