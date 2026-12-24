import { grow, rasterise, survey, cellOf } from "./simulate.ts"
import type { Ground, Rules, Seed, Territory, World } from "./simulate.ts"
import type { Position } from "../geo.ts"

/** What the grid is made from. The outlines come straight from the atlas. */
export type Materials = {
  w: number
  h: number
  /** Red channel of the global height map. */
  height: Uint8Array
  river: Uint8Array
  /** Countries with a capital, in the order of their seeds. */
  codes: string[]
}
export type Problem = { seeds: Seed[]; founded: Position[]; rules: Rules; level: boolean }
export type Solution = {
  owner: Uint16Array
  /** Four bytes per cell: owner, moment in two bytes, and land. */
  pixels: Uint8Array
  territories: Territory[]
  /** Moments from 0 to 1 when each capital starts and when its name fits. */
  born: number[]
  named: number[]
}

/** Head start of a new country over those already on that ground, in km. */
const FOOTHOLD = 420
/** Part of the playback in which almost all the land is taken. */
const BODY = 0.92

export function prepare(
  { w, h, height, river, codes }: Materials,
  areas: Record<string, string[][]>,
): Ground {
  const order = new Map(codes.map((code, i) => [code, i + 1]))
  // Antarctica has no capital, and would only be a prize for the nearest.
  const land = rasterise(areas, (code) => order.get(code) ?? (code === "ATA" ? 0 : codes.length + 1), w, h)
  return { w, h, land, river, height: Float32Array.from(height, (v) => 9 * (v / 255) ** 2) }
}

/** Turn arrival times into moments. A few remote islands take far longer
 * than everything else, so the last ones share the end of the playback. */
function clock({ land }: Ground, { time }: World) {
  const bins = new Uint32Array(4096)
  let last = 0,
    total = 0
  for (let i = 0; i < time.length; i++)
    if (land[i] && time[i] < Infinity) {
      last = Math.max(last, time[i])
      total++
    }
  for (let i = 0; i < time.length; i++)
    if (land[i] && time[i] < Infinity) bins[Math.min(4095, Math.floor((time[i] / last) * 4096))]++
  let seen = 0,
    bin = 0
  while (bin < 4095 && seen + bins[bin] < total * 0.98) seen += bins[bin++]
  const most = ((bin + 1) / 4096) * last
  return (t: number) =>
    t < most ? (t / most) * BODY : Math.min(1, BODY + ((t - most) / (last - most || 1)) * (1 - BODY))
}

/** Lend the coast to the first cells of sea, so that colours reach the
 * shoreline of the image, which is finer than the grid. */
function pack(ground: Ground, { owner, time }: World, moment: (t: number) => number) {
  const { w, h, land } = ground
  const pixels = new Uint8Array(w * h * 4)
  let edge: number[] = []
  const put = (cell: number, from: number) => {
    pixels.set(pixels.subarray(from * 4, from * 4 + 3), cell * 4)
  }
  for (let i = 0; i < owner.length; i++) {
    if (!land[i] || !owner[i]) continue
    const t = Math.round(moment(time[i]) * 65535)
    pixels[i * 4] = owner[i]
    pixels[i * 4 + 1] = t >> 8
    pixels[i * 4 + 2] = t & 255
    pixels[i * 4 + 3] = 255
    const x = i % w
    if (!land[i - w] || !land[i + w] || !land[x ? i - 1 : i + w - 1] || !land[x + 1 < w ? i + 1 : i - w + 1])
      edge.push(i)
  }
  for (let round = 0; round < 3; round++) {
    const next: number[] = []
    for (const i of edge) {
      const x = i % w,
        y = (i / w) | 0
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        if (ny < 0 || ny >= h) continue
        const cell = ny * w + ((nx + w) % w)
        if (pixels[cell * 4]) continue
        put(cell, i)
        next.push(cell)
      }
    }
    edge = next
  }
  return pixels
}

export function solve(ground: Ground, { seeds, founded, rules, level }: Problem): Solution {
  let all = [...seeds]
  if (founded.length) {
    const latest = all.reduce((most, s) => Math.max(most, s.lead), 0)
    const before = level || !all.length ? undefined : grow(ground, all, rules)
    all = [
      ...all,
      ...founded.map(({ lon, lat }) => {
        const reached = before?.time[cellOf(ground, lon, lat)] ?? latest
        return { lon, lat, lead: before ? latest - reached + FOOTHOLD : 0 }
      }),
    ]
  }
  const world = grow(ground, all, rules)
  const moment = clock(ground, world)
  const territories = survey(ground, world.owner, all.length)
  const at = (p: Position) => moment(world.time[cellOf(ground, p.lon, p.lat)])
  return {
    owner: world.owner,
    pixels: pack(ground, world, moment),
    territories,
    born: Array.from(world.cells, (cell) => moment(world.time[cell])),
    named: territories.map((t) => (t.km2 ? at(t.spot) : 1)),
  }
}
