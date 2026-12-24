import { contains, decode } from "../geo.ts"
import type { Position } from "../geo.ts"
import { happenings } from "./events.ts"
import type { Happening } from "./events.ts"
import { years } from "./ledger.ts"

type Shape = { name: string; rings: string[]; box?: [number, number, number, number] }

/** Every world map at once, still packed. Reading a point unpacks only the
 * outlines that surround it. */
export class Archive {
  private maps = new Map<number, Shape[]>()

  add(year: number, areas: Record<string, string[][]>) {
    this.maps.set(
      year,
      Object.entries(areas).flatMap(([name, shapes]) => shapes.map((rings) => ({ name, rings }))),
    )
  }
  has = (year: number) => this.maps.has(year)

  at(year: number, { lon, lat }: Position) {
    for (const shape of this.maps.get(year) ?? []) {
      shape.box ??= frame(shape.rings[0])
      const [west, south, east, north] = shape.box
      if (lon < west || lon > east || lat < south || lat > north) continue
      const inside = (ring: string) => contains(decode(ring), lon, lat)
      if (inside(shape.rings[0]) && !shape.rings.slice(1).some(inside)) return shape.name
    }
  }
}

function frame(ring: string): Shape["box"] {
  let west = 180,
    south = 90,
    east = -180,
    north = -90
  for (const [x, y] of decode(ring)) {
    west = Math.min(west, x)
    east = Math.max(east, x)
    south = Math.min(south, y)
    north = Math.max(north, y)
  }
  return [west, south, east, north]
}

let pending: Promise<Archive> | undefined
/** Some 7 MB, so it waits until somebody asks about a place. */
export function fetchArchive(progress: (share: number) => void) {
  pending ??= (async () => {
    const archive = new Archive()
    const queue = [...years]
    let done = 0
    const work = async () => {
      for (let year = queue.shift(); year !== undefined; year = queue.shift()) {
        const reply = await fetch(`./layers/time-${year}.json`)
        if (!reply.ok) throw new Error("No se pudo leer un mapa")
        archive.add(year, (await reply.json()).areas)
        progress(++done / years.length)
      }
    }
    await Promise.all([work(), work(), work(), work(), work()])
    return archive
  })().catch((error) => {
    pending = undefined
    throw error
  })
  return pending
}

/** Consecutive maps with the same name on a place. */
export type Reign = {
  name?: string
  from: number
  to: number
  maps: number
  /** What the atlas knows about the years before this name appears. */
  before: Happening[]
}

export function biography(archive: Pick<Archive, "at">, spot: Position): Reign[] {
  const reigns: Reign[] = []
  for (const year of years) {
    const name = archive.at(year, spot)
    const last = reigns.at(-1)
    if (last && last.name === name) {
      last.to = year
      last.maps++
    } else reigns.push({ name, from: year, to: year, maps: 1, before: [] })
  }
  reigns.forEach((reign, i) => {
    const last = reigns[i - 1]
    if (last) reign.before = between(last.to, reign.from, last.name, reign.name)
  })
  return reigns
}

/** Dated events that name one of the two states. They happened between the
 * maps, which does not prove that they moved this very border. */
export function between(from: number, to: number, ...names: (string | undefined)[]) {
  return happenings.filter(
    ({ year, states }) =>
      (year > from || (year === from && from === 1914)) &&
      year <= to &&
      names.some((name) => name && states.includes(name)),
  )
}
