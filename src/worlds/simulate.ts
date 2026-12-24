import { RAD, R as EARTH, angular, decode, unit as direction, wrap, geographic } from "../geo.ts"
import type { Point, Position } from "../geo.ts"

/** Countries grow outwards from a city over the real relief. Everyone moves
 * at once, and a border appears wherever two of them meet. The grid is the
 * same equirectangular one as the global height map. */
export type Ground = {
  w: number
  h: number
  /** Height in km. */
  height: Float32Array
  /** 0 to 255, by the importance of the river in the cell. */
  river: Uint8Array
  /** Present-day country, counting from one. Zero at sea. */
  land: Uint16Array
}
/** `lead` is a head start, in the same units as the costs. Unlike a faster
 * pace, it always leaves each country in one piece around its city. */
export type Seed = { lon: number; lat: number; lead: number }
/** Everything in kilometres of flat ground, so that rules can be compared. */
export type Rules = { climb: number; river: number; sea: number; harbour: number }

export function cellOf({ w, h }: Ground, lon: number, lat: number) {
  const x = Math.floor((((((lon + 180) / 360) % 1) + 1) % 1) * w)
  const y = Math.min(h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * h)))
  return y * w + x
}

// Sixteen directions. With only eight, fronts on open ground grow into
// octagons and the frontiers between them pick up false corners.
const moves: [number, number][] = []
for (let y = -2; y <= 2; y++)
  for (let x = -2; x <= 2; x++)
    if (Math.max(Math.abs(x), Math.abs(y)) > 0 && gcd(Math.abs(x), Math.abs(y)) === 1) moves.push([x, y])
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

export type World = { owner: Uint16Array; time: Float32Array; cells: Int32Array }

/** The cell where each country starts. Two capitals can share a cell, as
 * Kinsasa and Brazzaville do, and a port can fall on a cell of sea. */
function settle(ground: Ground, seeds: Seed[]) {
  const { w, h, land } = ground
  const taken = new Set<number>()
  return Int32Array.from(seeds, ({ lon, lat }) => {
    const home = cellOf(ground, lon, lat)
    const x = home % w,
      y = (home - x) / w
    let best = home,
      least = Infinity
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        if (y + dy < 0 || y + dy >= h) continue
        const cell = (y + dy) * w + ((x + dx + w) % w)
        const far = dx * dx + dy * dy
        if (far < least && land[cell] && !taken.has(cell)) {
          best = cell
          least = far
        }
      }
    taken.add(best)
    return best
  })
}

/** Multi-source shortest paths with a binary heap over typed arrays. */
export function grow(ground: Ground, seeds: Seed[], rules: Rules): World {
  const { w, h, height, river, land } = ground
  const size = w * h
  const time = new Float32Array(size).fill(Infinity)
  const owner = new Uint16Array(size)
  const done = new Uint8Array(size)
  let capacity = 1 << 20
  let heapKey = new Float32Array(capacity),
    heapCell = new Int32Array(capacity),
    count = 0
  const push = (key: number, cell: number) => {
    if (count === capacity) {
      capacity *= 2
      const keys = new Float32Array(capacity),
        cells = new Int32Array(capacity)
      keys.set(heapKey)
      cells.set(heapCell)
      heapKey = keys
      heapCell = cells
    }
    let i = count++
    while (i) {
      const p = (i - 1) >> 1
      if (heapKey[p] <= key) break
      heapKey[i] = heapKey[p]
      heapCell[i] = heapCell[p]
      i = p
    }
    heapKey[i] = key
    heapCell[i] = cell
  }
  const pop = () => {
    const cell = heapCell[0]
    const key = heapKey[--count],
      last = heapCell[count]
    let i = 0
    for (;;) {
      let c = 2 * i + 1
      if (c >= count) break
      if (c + 1 < count && heapKey[c + 1] < heapKey[c]) c++
      if (heapKey[c] >= key) break
      heapKey[i] = heapKey[c]
      heapCell[i] = heapCell[c]
      i = c
    }
    heapKey[i] = key
    heapCell[i] = last
    return cell
  }
  const earliest = seeds.reduce((most, s) => Math.max(most, s.lead), -Infinity)
  const cells = settle(ground, seeds)
  seeds.forEach((s, i) => {
    const cell = cells[i]
    const start = earliest - s.lead
    if (time[cell] <= start) return
    time[cell] = start
    owner[cell] = i + 1
    push(start, cell)
  })
  const unit = (Math.PI * EARTH) / h
  const step = new Float32Array(h * moves.length)
  for (let y = 0; y < h; y++) {
    const cos = Math.cos((90 - ((y + 0.5) * 180) / h) * RAD)
    moves.forEach(([dx, dy], k) => {
      step[y * moves.length + k] = unit * Math.hypot(dx * cos, dy)
    })
  }
  const { climb, river: ford, sea, harbour } = rules
  let left = 0
  for (let i = 0; i < size; i++) if (land[i]) left++
  while (count && left) {
    const cell = pop()
    if (done[cell]) continue
    done[cell] = 1
    if (land[cell]) left--
    const y = (cell / w) | 0,
      x = cell - y * w
    const who = owner[cell],
      t = time[cell],
      z = height[cell],
      dry = land[cell] > 0
    for (let k = 0; k < moves.length; k++) {
      const ny = y + moves[k][1]
      if (ny < 0 || ny >= h) continue
      let nx = x + moves[k][0]
      if (nx < 0) nx += w
      else if (nx >= w) nx -= w
      const next = ny * w + nx
      if (done[next]) continue
      const km = step[y * moves.length + k]
      const wet = !land[next]
      let cost = wet ? km * sea : km + climb * Math.abs(height[next] - z)
      if (wet === dry) cost += harbour * 0.5
      if (!wet && river[next]) cost += (ford * river[next]) / 255
      const arrival = t + cost
      if (arrival < time[next]) {
        time[next] = arrival
        owner[next] = who
        push(arrival, next)
      }
    }
  }
  return { owner, time, cells }
}

/** Area in km² of each row's cells. */
export function rowAreas(h: number, w: number) {
  return Float32Array.from({ length: h }, (_, y) => {
    const a = (90 - (y * 180) / h) * RAD,
      b = (90 - ((y + 1) * 180) / h) * RAD
    return ((2 * Math.PI) / w) * EARTH ** 2 * (Math.sin(a) - Math.sin(b))
  })
}

export function areasOf(ground: Ground, owner: Uint16Array, count: number) {
  const { w, h, land } = ground
  const rows = rowAreas(h, w)
  const total = new Float64Array(count)
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) if (land[i] && owner[i]) total[owner[i] - 1] += rows[y]
  return total
}

/** Capitals this close, in km, are treated as neighbours of each other. */
const TWINS = 60

/** Give each country the head start it needs to end up about as large as it
 * is. What the relief decides is then the shape, not the size. */
export function calibrate(
  ground: Ground,
  seeds: Seed[],
  target: ArrayLike<number>,
  rules: Rules,
  rounds: number,
  haste = 0.7,
) {
  let current = seeds
  let best = seeds,
    lowest = Infinity
  const pace = new Float64Array(seeds.length).fill(haste)
  const before = new Float64Array(seeds.length)
  const radius = Float64Array.from(target as number[], (t) => Math.sqrt(t / Math.PI))
  const nearest = seeds.map((s) =>
    seeds.reduce((least, o) => (o === s ? least : Math.min(least, angular(s, o) * EARTH)), Infinity),
  )
  let sum = 0
  for (const t of target as number[]) sum += t
  for (let i = 0; i < rounds; i++) {
    const { owner, time, cells } = grow(ground, current, rules)
    const area = areasOf(ground, owner, seeds.length)
    // Mostly the land in the wrong hands. The rest counts countries, so
    // that a small one is not given up for the sake of a large one.
    let wrong = 0
    for (let k = 0; k < area.length; k++) {
      const gap = Math.abs(area[k] - target[k])
      wrong += gap / sum + (0.2 * Math.min(1, gap / target[k])) / area.length
    }
    if (wrong < lowest) {
      lowest = wrong
      best = current
    }
    const earliest = current.reduce((most, s) => Math.max(most, s.lead), -Infinity)
    current = current.map((s, k) => {
      const error = radius[k] - Math.sqrt(area[k] / Math.PI)
      // Slow down after overshooting. A country next to a much larger one
      // otherwise swings between covering it and vanishing inside it.
      pace[k] = Math.min(1, pace[k] * (error * before[k] < 0 ? 0.5 : 1.12))
      before[k] = error
      const near = nearest[k] < TWINS
      if (!area[k]) {
        const reached = earliest - time[cells[k]]
        // Two capitals side by side would outbid each other for ever, so
        // the one that has covered the other also slows down.
        if (near) pace[owner[cells[k]] - 1] *= 0.5
        return { ...s, lead: Math.max(s.lead, reached) + (near ? nearest[k] * 0.6 : radius[k] * 0.5) }
      }
      const step = near ? Math.max(-nearest[k], Math.min(nearest[k], pace[k] * error)) : pace[k] * error
      return { ...s, lead: s.lead + step }
    })
  }
  return { seeds: best, error: lowest }
}

/** With capitals one or two cells apart, a few km of head start decide who
 * vanishes. Where calibration left one without land, both start together. */
export function evenTwins(ground: Ground, seeds: Seed[], target: ArrayLike<number>, rules: Rules) {
  const area = areasOf(ground, grow(ground, seeds, rules).owner, seeds.length)
  const leads = seeds.map((s) => s.lead)
  seeds.forEach((s, i) => {
    if (area[i] > target[i] * 0.4) return
    seeds.forEach((other, k) => {
      if (k === i || angular(s, other) * EARTH > 45) return
      leads[i] = leads[k] = Math.max(leads[i], leads[k])
    })
  })
  return seeds.map((s, i) => ({ ...s, lead: leads[i] }))
}

/** Paint the outlines of the countries on the grid, row by row. */
export function rasterise(
  areas: Record<string, string[][]>,
  index: (code: string) => number,
  w: number,
  h: number,
) {
  const land = new Uint16Array(w * h)
  for (const [code, polygons] of Object.entries(areas)) {
    const value = index(code)
    if (!value) continue
    for (const rings of polygons) {
      const rows = new Map<number, number[]>()
      for (const encoded of rings) {
        const ring = decode(encoded)
        for (let i = 0, p = ring.length - 1; i < ring.length; p = i++) {
          const [x, y] = ring[i],
            [u, v] = ring[p]
          if (y === v) continue
          const top = Math.max(y, v),
            low = Math.min(y, v)
          for (let row = Math.max(0, Math.ceil(((90 - top) / 180) * h - 0.5)); row < h; row++) {
            const lat = 90 - ((row + 0.5) * 180) / h
            if (lat <= low) break
            if (lat > top) continue
            const list = rows.get(row) ?? []
            if (!list.length) rows.set(row, list)
            list.push(((x + ((u - x) * (lat - y)) / (v - y) + 180) / 360) * w)
          }
        }
      }
      for (const [row, xs] of rows) {
        xs.sort((a, b) => a - b)
        for (let i = 0; i + 1 < xs.length; i += 2)
          for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < Math.min(w, xs[i + 1] - 0.5); x++)
            land[row * w + x] = value
      }
    }
  }
  return land
}

/** Half the resolution, for calibrating in a reasonable time. */
export function halve({ w, h, height, river, land }: Ground): Ground {
  const small = {
    w: w / 2,
    h: h / 2,
    height: new Float32Array((w * h) / 4),
    river: new Uint8Array((w * h) / 4),
    land: new Uint16Array((w * h) / 4),
  }
  for (let y = 0, i = 0; y < small.h; y++)
    for (let x = 0; x < small.w; x++, i++) {
      const a = 2 * (y * w + x)
      small.height[i] = (height[a] + height[a + 1] + height[a + w] + height[a + w + 1]) / 4
      small.river[i] = Math.max(river[a], river[a + 1], river[a + w], river[a + w + 1])
      small.land[i] = land[a]
    }
  return small
}

export type Territory = {
  km2: number
  /** The place farthest from any edge, for the name. */
  spot: Position
  /** Distance from there to the edge in km. */
  room: number
  neighbours: number[]
}

export function survey(ground: Ground, owner: Uint16Array, count: number): Territory[] {
  const { w, h, land } = ground
  const areas = areasOf(ground, owner, count)
  const side = (Math.PI * EARTH) / h
  const room = new Float32Array(w * h)
  const near = Array.from({ length: count }, () => new Set<number>())
  const at = (x: number, y: number) => y * w + ((x + w) % w)
  const cos = Float32Array.from({ length: h }, (_, y) => Math.cos((90 - ((y + 0.5) * 180) / h) * RAD))
  const relax = (cell: number, other: number, km: number) => {
    const same = land[other] && owner[other] === owner[cell]
    room[cell] = Math.min(room[cell], same ? room[other] + km : km / 2)
    if (!same && land[other] && owner[other] && owner[cell]) {
      near[owner[cell] - 1].add(owner[other] - 1)
      near[owner[other] - 1].add(owner[cell] - 1)
    }
  }
  room.fill(Infinity)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const cell = y * w + x
      if (!land[cell]) continue
      if (y) relax(cell, cell - w, side)
      relax(cell, at(x - 1, y), side * cos[y])
    }
  const best = new Float32Array(count),
    where = new Int32Array(count).fill(-1)
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const cell = y * w + x
      if (!land[cell]) continue
      if (y + 1 < h) relax(cell, cell + w, side)
      relax(cell, at(x + 1, y), side * cos[y])
      const who = owner[cell] - 1
      if (who >= 0 && room[cell] > best[who]) {
        best[who] = room[cell]
        where[who] = cell
      }
    }
  return Array.from(best, (km, i) => ({
    km2: areas[i],
    room: km,
    spot: {
      lon: (((where[i] % w) + 0.5) / w) * 360 - 180,
      lat: 90 - ((Math.floor(where[i] / w) + 0.5) * 180) / h,
    },
    neighbours: [...near[i]],
  }))
}

/** Places every few kilometres along a real border. */
export function marks(points: Point[], every = 10): Point[] {
  const result: Point[] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    const a = direction(x, y),
      b = direction(u, v)
    const km = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * EARTH
    const n = Math.ceil(km / every)
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const p = geographic(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)
      result.push([wrap(p.lon), p.lat])
    }
  }
  return result
}

/** Whether both countries are within `km` of a place in the simulated world. */
export function meets(
  ground: Ground,
  owner: Uint16Array,
  [lon, lat]: Point,
  a: number,
  b: number,
  km: number,
) {
  const { w, h, land } = ground
  const side = (Math.PI * EARTH) / h
  const row = ((90 - lat) / 180) * h - 0.5,
    column = ((lon + 180) / 360) * w - 0.5
  const cos = Math.max(0.05, Math.cos(lat * RAD))
  let first = false,
    second = false
  for (let y = Math.max(0, Math.ceil(row - km / side)); y <= Math.min(h - 1, row + km / side); y++) {
    const reach = Math.sqrt(Math.max(0, km ** 2 - ((y - row) * side) ** 2)) / side / cos
    for (let x = Math.ceil(column - reach); x <= column + reach; x++) {
      const cell = y * w + ((x + w) % w)
      if (!land[cell]) continue
      if (owner[cell] === a) first = true
      else if (owner[cell] === b) second = true
      if (first && second) return true
    }
  }
  return false
}
