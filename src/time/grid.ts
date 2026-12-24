import type { Areas } from "../atlas.ts"
import { R, RAD } from "../geo.ts"

/** A quarter of a degree, some 28 km at the equator. */
export const WIDTH = 1440
export const HEIGHT = 720

export type Grid = { grid: Uint16Array; names: string[] }

export function cellArea(row: number) {
  const top = Math.sin((90 - (row * 180) / HEIGHT) * RAD),
    bottom = Math.sin((90 - ((row + 1) * 180) / HEIGHT) * RAD)
  return R * R * ((2 * Math.PI) / WIDTH) * (top - bottom)
}

/** Who owns the centre of each cell. Zero is nobody. Where the source
 * overlaps two territories the first one wins, as when reading the map. */
export function rasterize(areas: Areas): Grid {
  const names: string[] = []
  const ids = new Map<string, number>()
  const grid = new Uint16Array(WIDTH * HEIGHT)
  for (const { code, rings, minY, maxY } of areas) {
    let id = ids.get(code)
    if (!id) {
      id = names.push(code)
      ids.set(code, id)
    }
    const first = Math.max(0, Math.ceil(((90 - maxY) * HEIGHT) / 180 - 0.5)),
      last = Math.min(HEIGHT - 1, Math.floor(((90 - minY) * HEIGHT) / 180 - 0.5))
    if (last < first) continue
    const crossings: number[][] = Array.from({ length: last - first + 1 }, () => [])
    for (const ring of rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x, y] = ring[i],
          [u, v] = ring[j]
        if (y === v) continue
        const from = Math.max(first, Math.ceil(((90 - Math.max(y, v)) * HEIGHT) / 180 - 0.5)),
          to = Math.min(last, Math.floor(((90 - Math.min(y, v)) * HEIGHT) / 180 - 0.5))
        for (let row = from; row <= to; row++) {
          const lat = 90 - ((row + 0.5) * 180) / HEIGHT
          // Half-open edges count a shared vertex only once.
          if (y > lat === v > lat) continue
          crossings[row - first].push(((u - x) * (lat - y)) / (v - y) + x)
        }
      }
    crossings.forEach((list, n) => {
      list.sort((a, b) => a - b)
      const base = (first + n) * WIDTH
      for (let k = 0; k + 1 < list.length; k += 2) {
        const from = Math.max(0, Math.ceil(((list[k] + 180) * WIDTH) / 360 - 0.5)),
          to = Math.min(WIDTH - 1, Math.floor(((list[k + 1] + 180) * WIDTH) / 360 - 0.5))
        for (let col = from; col <= to; col++) if (!grid[base + col]) grid[base + col] = id
      }
    })
  }
  return { grid, names }
}

/** Land that has a different name in the second map, largest first. An
 * empty name is land that the map leaves blank. */
export function transfers(a: Grid, b: Grid) {
  const sums = new Map<number, number>()
  const same = a.names.map((name) => b.names.indexOf(name) + 1)
  for (let row = 0; row < HEIGHT; row++) {
    const km2 = cellArea(row)
    for (let i = row * WIDTH; i < (row + 1) * WIDTH; i++) {
      const from = a.grid[i],
        to = b.grid[i]
      if ((!from && !to) || (from && same[from - 1] === to && to)) continue
      const key = from * 65536 + to
      sums.set(key, (sums.get(key) ?? 0) + km2)
    }
  }
  return [...sums]
    .map(([key, km2]): [from: string, to: string, km2: number] => [
      a.names[Math.floor(key / 65536) - 1] ?? "",
      b.names[(key % 65536) - 1] ?? "",
      km2,
    ])
    .sort((x, y) => y[2] - x[2])
}
