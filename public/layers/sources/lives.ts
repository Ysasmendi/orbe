/**
 * Orbe · measures taken from the world maps of history.py. GPL-3.0.
 * Copyright 2026 Ysasmendi and the authors listed in sources.txt.
 *
 *   node --experimental-strip-types public/layers/sources/lives.ts
 *
 * Every map is sampled on a grid of a quarter of a degree. For each name it
 * records its area and the most interior place, which holds its label. For
 * each pair of consecutive maps it adds up the land that changed hands.
 *
 * The two collections stay apart. lives-1871.json is derived only from the
 * maps up to 1871 and is distributed under GPL 3.0. lives-2019.json is
 * derived only from the maps after 1900 and keeps their CC BY-NC-SA 4.0.
 * No change is measured between 1871 and 1900, where the source changes.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { unpackAreas } from "../../../src/atlas.ts"
import { HEIGHT, WIDTH, cellArea, rasterize, transfers } from "../../../src/time/grid.ts"
import { palette } from "../../../src/time/palette.ts"
import { isRegion } from "../../../src/time/kinds.ts"

const folder = new URL("../", import.meta.url)
const years = readdirSync(folder)
  .map((f) => /^time-(-?\d+)\.json$/.exec(f)?.[1])
  .filter((y) => y !== undefined)
  .map(Number)
  .sort((a, b) => a - b)

type Life = { colour: number; region?: 1; at: number[][] }

/** Distance in cells to the nearest change of owner, by two sweeps. */
function interior(grid: Uint16Array) {
  const d = new Float32Array(grid.length)
  const at = (i: number, x: number, y: number, dx: number, dy: number, step: number) => {
    const v = y + dy
    if (v < 0 || v >= HEIGHT) return 0
    const j = v * WIDTH + ((x + dx + WIDTH) % WIDTH)
    return grid[j] === grid[i] ? d[j] + step : 0
  }
  d.fill(1e4)
  for (const back of [false, true])
    for (let n = 0; n < grid.length; n++) {
      const i = back ? grid.length - 1 - n : n
      const x = i % WIDTH,
        y = (i - x) / WIDTH,
        s = back ? 1 : -1
      const wide = Math.max(0.05, Math.cos(((y + 0.5) / HEIGHT - 0.5) * Math.PI))
      const slope = Math.hypot(1, wide)
      d[i] = Math.min(
        d[i],
        at(i, x, y, s, 0, wide),
        at(i, x, y, 0, s, 1),
        at(i, x, y, s, s, slope),
        at(i, x, y, -s, s, slope),
      )
    }
  return d
}

const lives = new Map<string, Life>()
const neighbours = new Map<string, Set<string>>()
const land = new Map<string, number>()
const home = new Map<string, [lon: number, lat: number]>()
const flows = new Map<number, [string, string, number][]>()
let previous: { grid: Uint16Array; names: string[]; year: number } | undefined

for (const year of years) {
  const raw = JSON.parse(readFileSync(new URL(`time-${year}.json`, folder), "utf8"))
  const areas = unpackAreas(raw.areas)
  const { grid, names } = rasterize(areas)
  for (const { code, minX, maxX, minY, maxY } of areas)
    if (!home.has(code)) home.set(code, [(minX + maxX) / 2, (minY + maxY) / 2])
  const depth = interior(grid)
  const km2 = new Float64Array(names.length + 1),
    best = new Int32Array(names.length + 1).fill(-1)
  for (let i = 0; i < grid.length; i++) {
    const owner = grid[i]
    if (!owner) continue
    km2[owner] += cellArea(Math.floor(i / WIDTH))
    if (best[owner] < 0 || depth[i] > depth[best[owner]]) best[owner] = i
    for (const j of [i % WIDTH < WIDTH - 1 ? i + 1 : i, i + WIDTH]) {
      const other = grid[j]
      if (!other || other === owner) continue
      const a = names[owner - 1],
        b = names[other - 1]
      if (!neighbours.has(a)) neighbours.set(a, new Set())
      if (!neighbours.has(b)) neighbours.set(b, new Set())
      neighbours.get(a)!.add(b)
      neighbours.get(b)!.add(a)
    }
  }
  names.forEach((name, n) => {
    let life = lives.get(name)
    if (!life) lives.set(name, (life = { colour: -1, at: [] }))
    const i = best[n + 1]
    const row = [year, Math.round(km2[n + 1] / 1000)]
    // Tiny territories have no room for a label.
    if (i >= 0 && km2[n + 1] >= 1e4) {
      const lon = ((i % WIDTH) + 0.5) / (WIDTH / 360) - 180,
        lat = 90 - (Math.floor(i / WIDTH) + 0.5) / (HEIGHT / 180)
      row.push(Math.round(lon * 10) / 10, Math.round(lat * 10) / 10, Math.round(depth[i] * (20015 / HEIGHT)))
    }
    life.at.push(row)
    land.set(name, Math.max(land.get(name) ?? 0, km2[n + 1]))
  })
  if (previous && (previous.year > 1871 || year <= 1871))
    flows.set(
      year,
      transfers(previous, { grid, names })
        .filter(([, , km]) => km >= 4000)
        .map(([a, b, km]) => [a, b, Math.round(km / 1000)]),
    )
  previous = { grid, names, year }
}

for (const [name, life] of lives)
  if (isRegion(name, life.at[0][0], life.at.at(-1)![0], ...home.get(name)!)) life.region = 1

// The largest territories choose first. A name keeps its colour for ever,
// and avoids the ones of every neighbour that it has ever had.
const order = [...lives.keys()].sort((a, b) => land.get(b)! - land.get(a)!)
for (const name of order) {
  const used = new Float64Array(palette.length)
  for (const other of neighbours.get(name) ?? []) {
    const { colour } = lives.get(other)!
    if (colour >= 0) used[colour] += 1 + Math.sqrt(land.get(other)!)
  }
  let hash = 0
  for (const c of name) hash = (hash * 31 + c.codePointAt(0)!) >>> 0
  let pick = hash % palette.length
  for (let i = 0; i < palette.length; i++) {
    const c = (hash + i) % palette.length
    if (used[c] < used[pick]) pick = c
  }
  lives.get(name)!.colour = pick
}

for (const [file, inside] of [
  ["lives-1871", (y: number) => y <= 1871],
  ["lives-2019", (y: number) => y > 1871],
] as const) {
  const names: Record<string, Life> = {}
  for (const [name, life] of lives) {
    const at = life.at.filter(([y]) => inside(y))
    if (at.length) names[name] = { ...life, at }
  }
  const changes = Object.fromEntries([...flows].filter(([y]) => inside(y)))
  writeFileSync(new URL(file + ".json", folder), JSON.stringify({ names, changes }) + "\n")
  console.log(file, Object.keys(names).length)
}
