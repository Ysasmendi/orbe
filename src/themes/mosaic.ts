import type { Areas, Atlas, Polygon } from "../atlas.ts"
import { fetchAreas } from "../atlas.ts"
import { epochById, epochByYear, mapId } from "../epochs.ts"
import { R, RAD, angular, clamp, framePaths, wrap } from "../geo.ts"
import type { Place, Point, Position } from "../geo.ts"
import type { Painted } from "../globe/painted.ts"
import { tintOf } from "../globe/painted.ts"
import { raster } from "../globe/tiles.ts"
import { snapshot } from "../layers.ts"
import { nameOf } from "../time/names.ts"
import { classify, closest, faithOf, houseOf, isMode, lands, years, yearsOf } from "./model.ts"
import type { Index, Mode, Realm, Sheet, Table } from "./model.ts"
import { H, W, neighbours, rasterise } from "./raster.ts"
import { spine } from "./spine.ts"
import type { Spine } from "./spine.ts"

export type Territory = {
  /** The name on the old map, or the code of a country of today. */
  key: string
  name: string
  km2: number
  polygons: Polygon[]
  frame: Place
  spine?: Spine
}
/** A line between two territories, by position from 0. */
export type Edge = { points: Point[]; frame: Place; a: number; b: number }
export type Chart = {
  year: number
  territories: Territory[]
  position: Map<string, number>
  grid: Uint16Array
  near: [number, number][]
  edges: Edge[]
  table: Table
}
export type MosaicState = {
  mode: Mode
  year: number
  loading: boolean
  failed: boolean
  playing: boolean
  chart?: Chart
  index?: Index
  sheet?: Sheet
  /** What the colours on the globe show, while the next map loads. */
  shown?: Mode
  /** A territory, by position from 0. */
  selected?: number
  /** A class of the legend, from 1. */
  chosen?: number
}

const REVEAL = 1500
/** How long each date stays while the years go by. */
const PAUSE = 3200
const charts = new Map<string, Promise<Chart>>()
let facts: Promise<Index> | undefined
let ground: Promise<{ w: number; h: number; cells: Uint8Array }> | undefined

async function json<T>(name: string): Promise<T> {
  const reply = await fetch("./themes/" + name + ".json")
  if (!reply.ok) throw new Error("Falta " + name)
  return reply.json()
}
/** Keep what arrived, and try again the next time if it did not. */
function loadIndex() {
  facts ??= json<Index>("index")
  facts.catch(() => (facts = undefined))
  return facts
}
function loadGround() {
  ground ??= raster("./themes/terreno.png", new AbortController().signal, true).then(({ bitmap, data }) => {
    bitmap.close()
    const { w, h, rgba } = data!
    return { w, h, cells: Uint8Array.from({ length: w * h }, (_, i) => rgba[i * 4]) }
  })
  ground.catch(() => (ground = undefined))
  return ground
}

/** Surface of a ring whose sides are straight on a map of degrees. */
function surface(ring: Point[]) {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    sum += (ring[i][0] - ring[j][0]) * RAD * (2 + Math.sin(ring[i][1] * RAD) + Math.sin(ring[j][1] * RAD))
  return Math.abs((sum * R * R) / 2)
}
/** The name goes on the largest piece, along its longest direction. */
function backbone(polygon: Polygon) {
  let x = 0,
    y = 0,
    z = 0
  for (const [lon, lat] of polygon.rings[0]) {
    x += Math.cos(lat * RAD) * Math.cos(lon * RAD)
    y += Math.cos(lat * RAD) * Math.sin(lon * RAD)
    z += Math.sin(lat * RAD)
  }
  return spine(polygon.rings, Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD)
}
export function territoriesOf(areas: Areas, name: (key: string) => string): Territory[] {
  const groups = new Map<string, Polygon[]>()
  for (const polygon of areas) {
    const group = groups.get(polygon.code)
    if (group) group.push(polygon)
    else groups.set(polygon.code, [polygon])
  }
  return [...groups].map(([key, polygons]) => {
    const sizes = polygons.map(({ rings }) =>
      Math.max(0, surface(rings[0]) - rings.slice(1).reduce((sum, ring) => sum + surface(ring), 0)),
    )
    const main = polygons[sizes.indexOf(Math.max(...sizes))]
    return {
      key,
      name: name(key),
      km2: sizes.reduce((a, b) => a + b, 0),
      polygons,
      frame: framePaths([main.rings[0]]),
      spine: backbone(main),
    }
  })
}

const cell = (lon: number, lat: number) =>
  clamp(Math.floor(((90 - lat) / 180) * H), 0, H - 1) * W +
  Math.min(W - 1, Math.floor(((wrap(lon) + 180) / 360) * W))
/** The territories on each side of a line, read from the grid. */
function sides(points: Point[], grid: Uint16Array): [number, number] {
  const votes = new Map<number, number>()
  const count = Math.min(5, points.length - 1)
  for (let n = 0; n < count; n++) {
    const i = Math.floor(((n + 0.5) / count) * (points.length - 1))
    const [ax, ay] = points[i],
      [bx, by] = points[i + 1]
    const long = Math.hypot(bx - ax, by - ay) || 1
    const dx = (-(by - ay) / long) * 0.16,
      dy = ((bx - ax) / long) * 0.16
    const x = (ax + bx) / 2,
      y = (ay + by) / 2
    const a = grid[cell(x + dx, y + dy)],
      b = grid[cell(x - dx, y - dy)]
    if (a !== b) {
      const pair = Math.min(a, b) * 65536 + Math.max(a, b)
      votes.set(pair, (votes.get(pair) ?? 0) + 1)
    }
  }
  const [best] = [...votes].sort((a, b) => b[1] - a[1])
  return best ? [Math.floor(best[0] / 65536) - 1, (best[0] % 65536) - 1] : [-1, -1]
}

/** One map with its territories, by the name of its file. The regional maps
 * have no table. */
export function loadChart(id: string, atlas: Atlas) {
  let chart = charts.get(id)
  if (!chart) {
    const epoch = epochById.get(id)!
    const { year } = epoch
    chart = (async () => {
      const [table, map] = await Promise.all([
        epoch.regional ? {} : json<Table>(id),
        year ? snapshot(epoch) : fetchAreas(),
      ])
      const areas = Array.isArray(map) ? map : map.areas
      const lines = Array.isArray(map)
        ? atlas.sections.map(({ points }) => points)
        : map.borders.map((b) => b.points)
      const territories = territoriesOf(areas, (key) =>
        year ? nameOf(key) : (atlas.countries[key]?.name ?? key),
      )
      const position = new Map(territories.map(({ key }, i) => [key, i]))
      const grid = rasterise(areas, position)
      const edges = lines
        .filter((points) => points.length > 1)
        .map((points): Edge => {
          const [a, b] = sides(points, grid)
          return { points, frame: framePaths([points]), a, b }
        })
      return { year, territories, position, grid, near: neighbours(grid), edges, table }
    })()
    charts.set(id, chart)
    chart.catch(() => charts.delete(id))
  }
  // Each map takes 16 MB. Keep the last ones.
  charts.delete(id)
  charts.set(id, chart)
  if (charts.size > 3) charts.delete(charts.keys().next().value!)
  return chart
}

/** One thematic map on the globe, its date and what is chosen. */
export class Mosaic implements Painted {
  readonly atlas: Atlas
  readonly covers = "land"
  readonly width = W
  readonly height = H
  pixels?: Uint8Array
  /** Where the colours start. */
  origin: Position = { lon: 0, lat: 0 }
  protected still: boolean
  private centre: () => Position
  private moment = 0
  protected request = 0
  protected closed = false
  private timer?: ReturnType<typeof setTimeout>
  private listeners = new Set<() => void>()
  private watchers = new Set<() => void>()
  protected state: MosaicState

  constructor(atlas: Atlas, start: Start, still: boolean, centre: () => Position) {
    this.atlas = atlas
    this.still = still
    this.centre = centre
    const { mode, year } = start
    this.state = { mode, year: closest(mode, year), loading: true, failed: false, playing: false }
  }

  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  progress = () => this.moment
  watch = (notify: () => void) => {
    this.watchers.add(notify)
    return () => {
      this.watchers.delete(notify)
    }
  }
  /** Take every colour away. */
  protected clear() {
    this.pixels = undefined
    this.moment = 0
  }
  protected report(change: Partial<MosaicState>) {
    if (this.closed) return
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  tints() {
    return this.state.shown === "terreno"
      ? lands.map(({ tint }) => tintOf(tint))
      : (this.state.sheet?.classes.map(({ tint }) => tint) ?? [])
  }
  get chosen() {
    return this.state.chosen
  }

  /** Change the map, the date or both. The place stays if it still exists. */
  async open(mode: Mode = this.state.mode, asked: number = this.state.year, key?: string) {
    const request = ++this.request
    const year = closest(mode, asked)
    const before = this.state
    const kept = key ?? this.selection?.key
    this.report({ mode, year, loading: true, failed: false, chosen: undefined })
    try {
      const [chart, index, land] = await Promise.all([
        loadChart(mapId(epochByYear.get(year)!), this.atlas),
        loadIndex(),
        mode === "terreno" ? loadGround() : undefined,
      ])
      if (request !== this.request || this.closed) return
      const sheet = classify(mode, chart.territories, chart.table, index, chart.near)
      const selected = kept === undefined ? undefined : chart.position.get(kept)
      if (land)
        this.unroll((x, y) => land.cells[(((y * land.h) / H) | 0) * land.w + (((x * land.w) / W) | 0)])
      else if (chart !== before.chart || mode !== before.shown) {
        const { grid } = chart
        this.unroll((x, y) => {
          const n = grid[y * W + x]
          return n && sheet.ids[n - 1]
        })
      }
      this.report({ chart, index, sheet, shown: mode, selected, loading: false })
      if (this.state.playing) this.wait()
    } catch {
      if (request === this.request) {
        this.stop()
        this.report({ loading: false, failed: true })
      }
    }
  }

  /** Every cell knows when it appears. The colours spread from the centre
   * of the screen. */
  protected unroll(at: (x: number, y: number) => number) {
    const pixels = new Uint8Array(W * H * 4)
    const from = (this.origin = this.centre())
    const sine = Math.sin(from.lat * RAD),
      cosine = Math.cos(from.lat * RAD)
    const turns = Float64Array.from({ length: W }, (_, x) =>
      Math.cos((((x + 0.5) / W) * 360 - 180 - from.lon) * RAD),
    )
    for (let y = 0, i = 0; y < H; y++) {
      const lat = (90 - ((y + 0.5) / H) * 180) * RAD
      const a = Math.sin(lat) * sine,
        b = Math.cos(lat) * cosine
      for (let x = 0; x < W; x++, i += 4) {
        const id = at(x, y)
        if (!id) continue
        // From 0 here to 1 on the other side of the Earth.
        const when = (1 - (a + b * turns[x])) * 0.5 * 64000
        pixels[i] = id
        pixels[i + 1] = when >> 8
        pixels[i + 2] = when & 255
        pixels[i + 3] = 255
      }
    }
    this.pixels = pixels
    this.moment = this.still ? 1 : 0
  }
  tick(dt: number) {
    if (!this.pixels || this.moment >= 1) return false
    this.moment = clamp(this.moment + dt / REVEAL, 0, 1)
    this.watchers.forEach((f) => f())
    return true
  }
  /** From 0 to 1, how much of its colour a place already has. */
  reached = (p: Position) => {
    if (this.moment >= 1) return 1
    return clamp((this.moment - (1 - Math.cos(angular(this.origin, p))) / 2) / 0.05, 0, 1)
  }

  get selection(): Territory | undefined {
    const { chart, selected } = this.state
    return selected === undefined ? undefined : chart?.territories[selected]
  }
  realm(key: string): Realm | undefined {
    return this.state.chart?.table[key]
  }
  /** Touch a place. */
  locate = (place?: Position) => {
    const { chart } = this.state
    const found = place && chart ? chart.grid[cell(place.lon, place.lat)] - 1 : -1
    this.stop()
    this.report({ selected: found < 0 ? undefined : found, chosen: undefined })
  }
  select = (selected?: number) => this.report({ selected, chosen: undefined })
  /** Light up one colour of the legend, or all of them again. */
  choose = (id?: number) =>
    this.report({ chosen: id === this.state.chosen ? undefined : id, selected: undefined })

  /** Another date of the same map, some steps away. */
  step(by: number) {
    const dates = yearsOf(this.state.mode)
    const next = dates[dates.indexOf(this.state.year) + by]
    if (next !== undefined) void this.open(this.state.mode, next)
  }
  play() {
    const { mode, year } = this.state
    const dates = yearsOf(mode)
    if (dates.length < 2) return
    this.report({ playing: true, selected: undefined })
    if (year === dates.at(-1)) void this.open(mode, dates[0])
    else this.wait(500)
  }
  stop = () => {
    clearTimeout(this.timer)
    if (this.state.playing) this.report({ playing: false })
  }
  private wait(pause = PAUSE) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      const { mode, year, playing } = this.state
      if (!playing || this.closed) return
      if (year === yearsOf(mode).at(-1)) this.stop()
      else this.step(1)
    }, pause)
  }

  link() {
    const { mode, year } = this.state
    const parts = ["#tema", mode, String(year || "hoy")]
    const { selection } = this
    if (selection) parts.push(encodeURIComponent(selection.key))
    return parts.join("/")
  }
  close() {
    this.stop()
    this.closed = true
    this.request++
  }
}

/** The name that crosses a territory on this map. */
export function label(mode: Mode, territory: Territory, realm: Realm | undefined) {
  return mode === "casas" ? houseOf(realm) : mode === "fe" && !faithOf(realm) ? undefined : territory.name
}

export type Start = { mode: Mode; year: number; place?: string }
/** Without a date in the address, the map open at the moment decides. */
export function readTheme(hash: string, now = 0): Start {
  const [, mode = "", year = "", ...rest] = hash.split("/")
  if (!isMode(mode)) return { mode: "reinos", year: now }
  const date = year === "hoy" ? 0 : Number(year)
  const start: Start = { mode, year: year && years.includes(date) ? date : now }
  if (rest.length) {
    try {
      start.place = decodeURIComponent(rest.join("/"))
    } catch {
      // A broken address still opens its map.
    }
  }
  return start
}
