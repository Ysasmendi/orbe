import { contains, decode, framePaths } from "./geo.ts"
import type { Place, Point, Position } from "./geo.ts"

export const categories = {
  water: {
    label: "Ríos y lagos",
    color: "#43caff",
    explanation: "Cauces, orillas y límites que cruzan lagos u otros cuerpos de agua.",
  },
  ridge: {
    label: "Montañas",
    color: "#54e4a0",
    explanation: "Crestas, divisorias de aguas y otros accidentes del relieve.",
  },
  straight: {
    label: "Geométricas",
    color: "#ffda61",
    explanation: "Paralelos, meridianos y rectas entre dos puntos convenidos.",
  },
  colonial: {
    label: "Coloniales",
    color: "#ff9157",
    explanation: "Trazados heredados del reparto o de la administración colonial.",
  },
  history: {
    label: "Históricas",
    color: "#b596ff",
    explanation: "Antiguos límites de reinos, provincias o jurisdicciones.",
  },
  pact: {
    label: "Políticas",
    color: "#fa81ca",
    explanation: "Tratados, particiones y acuerdos políticos o administrativos.",
  },
  conflict: {
    label: "Conflictos",
    color: "#ff535b",
    explanation: "Guerras, armisticios, líneas de control y determinados límites en litigio.",
  },
} as const
export type Category = keyof typeof categories
export const types = Object.keys(categories) as Category[]
export const origins = {
  colonial: "Delimitación colonial",
  history: "Límite histórico",
  pact: "Acuerdo político",
  conflict: "Conflicto o armisticio",
}
export const originTypes = Object.keys(origins) as (keyof typeof origins)[]
type Status = "regular" | "disputed" | "control" | "special" | "approximate"
export const statusLabels = {
  regular: "",
  disputed: "Sector disputado",
  control: "Línea de control",
  special: "Límite especial",
  approximate: "Trazo aproximado",
}
export const lineSources = {
  ne: "Natural Earth",
  lsib: "LSIB 11.4",
  gb: "geoBoundaries",
  sketch: "Esquema de Orbe",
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
export type Selection = { kind: "country"; id: string } | { kind: "border"; id: string; section?: number }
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

export function unpack(
  raw: Record<string, RawCountry>,
  rawBorders: Record<string, RawBorder>,
  rawPlaces: Record<string, RawLandscape> = {},
) {
  const countries: Record<string, Country> = {}
  for (const [code, item] of Object.entries(raw)) {
    countries[code] = { ...item, code, borders: [] }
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
    const entry = { pair, a, b, title, origin, note, study, sections: parts, frame, types }
    borders[pair] = entry
    a.borders.push(entry)
    b.borders.push(entry)
  }
  const names = Object.values(countries).sort((a, b) => a.name.localeCompare(b.name, "es"))
  for (const c of names)
    c.borders.sort((a, b) => neighbor(a, c).name.localeCompare(neighbor(b, c).name, "es"))
  const landscapes: Record<string, Landscape> = {}
  for (const [id, [name, landform, lon, lat, span, centerCode, alias]] of Object.entries(rawPlaces)) {
    const region = countries[centerCode]?.region ?? ""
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

const rounded = new Intl.NumberFormat("es-ES", { maximumSignificantDigits: 2 })
export function approximateLength(km: number) {
  return "≈ " + (km < 1 ? rounded.format(km * 1000) + " m" : rounded.format(km) + " km")
}

export function percent(share: number) {
  if (share < 0.01) return "<1 %"
  if (share > 0.99 && share < 1) return ">99 %"
  return Math.round(share * 100) + " %"
}

export function studyUrl(study: number) {
  const prefix = [47, 67, 148, 149, 156, 157, 158].includes(study) ? "IBS" : "ibs"
  return (
    "https://library.law.fsu.edu/Digital-Collections/LimitsinSeas/pdf/" +
    prefix +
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
  const [countries, borders, places] = await Promise.all([
    json<Record<string, RawCountry>>("countries"),
    json<Record<string, RawBorder>>("borders"),
    json<Record<string, RawLandscape>>("landscapes"),
  ])
  return unpack(countries, borders, places)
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
