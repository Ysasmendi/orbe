import type { Areas, Atlas } from "../atlas.ts"
import { countryAt } from "../atlas.ts"
import { angular, decode, framePaths, geographic, R, RAD, wrap } from "../geo.ts"
import type { Place, Point, Position } from "../geo.ts"

export const themes = ["placas", "vida", "climas", "cuencas", "lenguas", "horas", "mares"] as const
export type Theme = (typeof themes)[number]
export const isTheme = (text: string): text is Theme => (themes as readonly string[]).includes(text)

/** One territory of an invisible map, as tools/invisible.py writes it. */
export type Zone = {
  name: string
  en?: string
  code?: string
  /** Where the water of a river basin ends. */
  sea?: string
  /** Standard time, in minutes from UTC. */
  minutes?: number
  state?: "disputed" | "joint"
  claim?: string[]
  /** What does not belong to any other zone. */
  rest?: 1
  km2: number
  /** Longitude, latitude and free radius in km of its roomiest place. */
  spot: [number, number, number]
  tone: number
  /** Countries it covers, with their km², from most to least. */
  in: [string, number][]
}
export type Line = { a: number; b: number; points: Point[]; frame: Place }
export type Raw = { classes: Zone[]; lines: [number, number, string][] }
export type Sheet = { theme: Theme; zones: Zone[]; lines: Line[]; index: Index }

/** Two lines go together where they stay this close, in km. */
export const REACH = 25

const CELL = 1
/** Finds the closest line without looking at all of them. */
export class Index {
  private cells = new Map<number, number[]>()
  private ends: number[] = []
  private owner: number[] = []

  constructor(lines: Point[][]) {
    lines.forEach((points, line) => {
      for (let i = 1; i < points.length; i++) this.add(points[i - 1], points[i], line)
    })
  }

  private add([lon, lat]: Point, [u, v]: Point, line: number) {
    const dx = wrap(u - lon),
      dy = v - lat
    // Short pieces fall in one or two cells.
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / CELL))
    for (let i = 0; i < n; i++) {
      const x0 = lon + (dx * i) / n,
        y0 = lat + (dy * i) / n,
        x1 = lon + (dx * (i + 1)) / n,
        y1 = lat + (dy * (i + 1)) / n
      const id = this.owner.length
      this.owner.push(line)
      this.ends.push(x0, y0, x1, y1)
      const keys = new Set([this.key(x0, y0), this.key(x1, y1), this.key((x0 + x1) / 2, (y0 + y1) / 2)])
      for (const key of keys) {
        const cell = this.cells.get(key)
        if (cell) cell.push(id)
        else this.cells.set(key, [id])
      }
    }
  }

  private key(lon: number, lat: number) {
    return Math.floor((lat + 90) / CELL) * 1000 + Math.floor((wrap(lon) + 180) / CELL)
  }

  /** The closest line within some km, and how far it is. */
  nearest({ lon, lat }: Position, limit: number) {
    const scale = Math.max(0.03, Math.cos(lat * RAD))
    const degree = RAD * R
    const rows = Math.ceil(limit / degree / CELL)
    let best = limit,
      line = -1
    const visit = (row: number, column: number) => {
      const cell = this.cells.get(this.key(lon + column * CELL, lat + row * CELL))
      if (!cell || Math.abs(lat + row * CELL) > 90) return
      for (const id of cell) {
        const { ends } = this
        const x = wrap(ends[id * 4] - lon) * scale,
          y = ends[id * 4 + 1] - lat
        const dx = wrap(ends[id * 4 + 2] - ends[id * 4]) * scale,
          dy = ends[id * 4 + 3] - ends[id * 4 + 1]
        const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)))
        const km = Math.hypot(x + t * dx, y + t * dy) * degree
        if (km < best) {
          best = km
          line = this.owner[id]
        }
      }
    }
    // Rings of cells, from the inside out. Stop when the next is too far.
    for (let ring = 0; ring <= rows && (ring - 1) * CELL * degree <= best; ring++)
      for (let row = -ring; row <= ring; row++) {
        const wide = Math.min(180, Math.ceil(ring / scale)),
          inner = Math.min(180, Math.ceil((ring - 1) / scale))
        for (let column = -wide; column <= wide; column++)
          if (Math.abs(row) === ring || Math.abs(column) > inner) visit(row, column)
      }
    return line < 0 ? undefined : { km: best, line }
  }
}

export function unpackSheet(theme: Theme, raw: Raw): Sheet {
  const lines = raw.lines.map(([a, b, text]): Line => {
    // The atlas counts in hundred-thousandths of a degree, this in thousandths.
    const points = decode(text).map(([lon, lat]): Point => [lon * 100, lat * 100])
    return { a, b, points, frame: framePaths([points]) }
  })
  return { theme, zones: raw.classes, lines, index: new Index(lines.map((l) => l.points)) }
}

export type Path = { group: string; points: Point[] }
/** Places every few km along a line. */
export function steps(points: Point[], every = 8) {
  const result: Point[] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const [lon, lat] = points[i - 1],
      [u, v] = points[i]
    const km = angular({ lon, lat }, { lon: u, lat: v }) * R
    const n = Math.max(1, Math.ceil(km / every))
    for (let k = 1; k <= n; k++) result.push([wrap(lon + (wrap(u - lon) * k) / n), lat + ((v - lat) * k) / n])
  }
  return result
}

export type Stretch = { points: Point[]; hit: boolean }
export type Match = {
  km: number
  /** Share of the length that runs next to a line of the sheet. */
  share: number
  groups: Map<string, { km: number; share: number }>
  stretches: Stretch[]
}

/** Where do these lines run next to those of a sheet? */
export function compare(paths: Path[], index: Index, counts?: (p: Position) => boolean): Match {
  const groups = new Map<string, { km: number; hit: number }>()
  const stretches: Stretch[] = []
  let total = 0,
    along = 0
  for (const { group, points } of paths) {
    const places = steps(points)
    let from = 0,
      last: boolean | undefined
    const entry = groups.get(group) ?? { km: 0, hit: 0 }
    groups.set(group, entry)
    for (let i = 1; i < places.length; i++) {
      const [lon, lat] = places[i - 1],
        [u, v] = places[i]
      const middle = { lon: wrap(lon + wrap(u - lon) / 2), lat: (lat + v) / 2 }
      const hit = !!index.nearest(middle, REACH)
      if (!counts || counts(middle)) {
        const km = angular({ lon, lat }, { lon: u, lat: v }) * R
        total += km
        entry.km += km
        if (hit) {
          along += km
          entry.hit += km
        }
      }
      if (last !== undefined && last !== hit) {
        stretches.push({ points: places.slice(from, i), hit: last })
        from = i - 1
      }
      last = hit
    }
    if (last !== undefined) stretches.push({ points: places.slice(from), hit: last })
  }
  return {
    km: total,
    share: total ? along / total : 0,
    groups: new Map([...groups].map(([key, { km, hit }]) => [key, { km, share: km ? hit / km : 0 }])),
    stretches,
  }
}

const politics = new WeakMap<Atlas, Path[]>()
export function borderPaths(atlas: Atlas) {
  let paths = politics.get(atlas)
  if (!paths) {
    paths = atlas.sections.map(({ pair, points }) => ({ group: pair, points }))
    politics.set(atlas, paths)
  }
  return paths
}
export const sheetPaths = ({ lines }: Sheet): Path[] =>
  lines.map(({ a, b, points }) => ({ group: a + "-" + b, points }))

/** Evenly spread places on land, leaving Antarctica out. */
export function landPlaces(areas: Areas, count: number) {
  const places: Position[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * i + 1) / count,
      r = Math.sqrt(1 - y * y)
    const place = geographic(Math.cos(golden * i) * r, y, Math.sin(golden * i) * r)
    if (place.lat < -60) continue
    const code = countryAt(areas, place)
    if (code && code !== "ATA") places.push(place)
  }
  return places
}
/** The share of all land that lies this close to a line. A border drawn
 * without looking would run next to it about as often. */
export const chance = (places: Position[], index: Index) =>
  places.filter((p) => index.nearest(p, REACH)).length / places.length

/** Figures of tools/invisible.ts. */
export type Summary = {
  /** Share of the land borders next to each map, and what chance gives. */
  borders: Record<Theme, { share: number; chance: number; km: number }>
  /** The same between maps: of the lines of the first, next to the second. */
  pairs: Record<string, number>
}
