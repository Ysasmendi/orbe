import type { Areas, Atlas } from "../atlas.ts"
import { countryAt } from "../atlas.ts"
import { angular, clamp, RAD } from "../geo.ts"
import type { Position } from "../geo.ts"
import { raster } from "../globe/tiles.ts"
import { borderPaths, compare, isTheme, sheetPaths, themes, unpackSheet } from "./model.ts"
import type { Match, Sheet, Summary, Theme } from "./model.ts"
import type { Painted } from "../globe/painted.ts"
import { colours } from "./colours.ts"
import { stories } from "./stories.ts"

export type Over = "paises" | Theme
export type Entry = {
  theme: Theme
  /** The class in the grid, from 1. None out at sea. */
  zone?: number
  /** Distance to the closest line of that map. */
  km?: number
}
export type Address = Position & {
  country?: string
  entries: Entry[]
  /** How many entries equal those of the place before, and of how many. */
  common?: [equal: number, known: number]
}
export type VeilState = {
  theme: Theme
  loading: boolean
  failed: boolean
  sheet?: Sheet
  summary?: Summary
  over?: Over
  match?: Match
  /** The other map, while it is laid on top. */
  second?: Sheet
  selected?: number
  story?: number
  address?: Address
  locating: boolean
}
/** One byte for each cell, with its class. */
type Grid = { w: number; h: number; cells: Uint8Array }
type Loaded = { sheet: Sheet; grid: Grid }

const REVEAL = 1500
const files = new Map<Theme, Promise<Loaded>>()
let figures: Promise<Summary> | undefined

async function json<T>(name: string): Promise<T> {
  const reply = await fetch("./invisible/" + name + ".json")
  if (!reply.ok) throw new Error("Falta " + name)
  return reply.json()
}
function load(theme: Theme) {
  let file = files.get(theme)
  if (!file) {
    file = Promise.all([
      json<Parameters<typeof unpackSheet>[1]>(theme),
      raster("./invisible/" + theme + ".png", new AbortController().signal, true),
    ]).then(([raw, { bitmap, data }]) => {
      bitmap.close()
      const { w, h, rgba } = data!
      const cells = Uint8Array.from({ length: w * h }, (_, i) => rgba[i * 4])
      return { sheet: unpackSheet(theme, raw), grid: { w, h, cells } }
    })
    files.set(theme, file)
    // Try again the next time instead of remembering the failure.
    file.catch(() => files.delete(theme))
  }
  return file
}
function loadSummary() {
  figures ??= json<Summary>("summary")
  figures.catch(() => (figures = undefined))
  return figures
}

/** The class at a place. */
export function zoneAt({ w, h, cells }: Grid, { lon, lat }: Position) {
  const x = Math.floor(((lon + 180) / 360) * w) % w,
    y = Math.min(h - 1, Math.floor(((90 - lat) / 180) * h))
  return cells[y * w + x] || undefined
}

/** One invisible map on the globe, what lies on it and what is chosen. */
export class Veil implements Painted {
  readonly atlas: Atlas
  pixels?: Uint8Array
  width = 4096
  height = 2048
  /** Numbered places on the screen, as the painter left them. */
  pins: { x: number; y: number; index: number }[] = []
  areas: Areas = []
  private still: boolean
  private centre: () => Position
  private moment = 0
  private request = 0
  private closed = false
  /** Where the colours start. */
  origin: Position = { lon: 0, lat: 0 }
  private sheets = new Map<Theme, Sheet>()
  private listeners = new Set<() => void>()
  private watchers = new Set<() => void>()
  private state: VeilState

  constructor(atlas: Atlas, theme: Theme, still: boolean, centre: () => Position) {
    this.atlas = atlas
    this.still = still
    this.centre = centre
    this.state = { theme, loading: true, failed: false, locating: false }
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
  private report(change: Partial<VeilState>) {
    if (this.closed) return
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  /** What the globe needs to paint it. */
  tints() {
    const { sheet } = this.state
    return sheet ? colours(sheet) : []
  }
  get chosen() {
    return this.state.selected
  }
  get covers() {
    const theme = this.state.sheet?.theme
    return theme === "mares" ? "sea" : theme === "placas" || theme === "horas" ? "all" : "land"
  }

  async open(theme: Theme = this.state.theme, story?: number, laid: Over | null = this.state.over ?? null) {
    const request = ++this.request
    const same = this.state.sheet?.theme === theme
    const over = laid && laid !== theme ? laid : undefined
    const next = { theme, story, selected: undefined, failed: false }
    this.report(same ? next : { ...next, loading: true })
    try {
      const [{ sheet, grid }, summary] = await Promise.all([load(theme), loadSummary()])
      if (request !== this.request || this.closed) return
      if (!same) {
        this.unroll(grid)
        this.report({ sheet, summary, match: undefined, second: undefined })
      }
      this.report({
        loading: false,
        selected: this.state.address?.entries.find((e) => e.theme === theme)?.zone,
      })
      if (!same || over !== this.state.over) await this.lay(over)
    } catch {
      if (request === this.request) this.report({ loading: false, failed: true })
    }
  }

  /** Every cell knows when it appears. The colours spread from the centre
   * of the screen. */
  private unroll({ w, h, cells }: Grid) {
    const pixels = new Uint8Array(w * h * 4)
    const from = (this.origin = this.centre())
    const sines = Math.sin(from.lat * RAD),
      cosines = Math.cos(from.lat * RAD)
    const turns = Float64Array.from({ length: w }, (_, x) =>
      Math.cos((((x + 0.5) / w) * 360 - 180 - from.lon) * RAD),
    )
    for (let y = 0; y < h; y++) {
      const lat = (90 - ((y + 0.5) / h) * 180) * RAD
      const a = Math.sin(lat) * sines,
        b = Math.cos(lat) * cosines
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        // From 0 here to 1 on the other side of the Earth.
        const when = (1 - (a + b * turns[x])) * 0.5 * 64000
        pixels[i] = cells[y * w + x]
        pixels[i + 1] = when >> 8
        pixels[i + 2] = when & 255
        pixels[i + 3] = 255
      }
    }
    this.width = w
    this.height = h
    this.pixels = pixels
    this.moment = this.still ? 1 : 0
  }

  tick(dt: number) {
    if (!this.pixels || this.moment >= 1) return false
    this.moment = clamp(this.moment + dt / REVEAL, 0, 1)
    this.watchers.forEach((f) => f())
    return true
  }

  /** Lay the political borders, or another map, over this one. */
  lay = async (over?: Over) => {
    const { sheet } = this.state
    this.report({ over, match: undefined, second: undefined })
    if (!over || !sheet) return
    try {
      const second = over === "paises" ? undefined : (await load(over)).sheet
      if (this.state.over !== over || this.state.sheet !== sheet) return
      const paths = second ? sheetPaths(second) : borderPaths(this.atlas)
      this.report({ second, match: compare(paths, sheet.index) })
    } catch {
      this.report({ over: undefined, failed: true })
    }
  }

  select = (selected?: number) => this.report({ selected })
  tell = (story?: number) =>
    this.report({ story, selected: undefined, ...(story === undefined ? {} : { address: undefined }) })
  forget = () => this.report({ address: undefined, selected: undefined })
  get stories() {
    return stories[this.state.theme]
  }

  /** The number of a story near this point of the screen. */
  near(point: { x: number; y: number }, radius: number) {
    let best = 14 + radius,
      index: number | undefined
    for (const pin of this.pins) {
      const d = Math.hypot(pin.x - point.x, pin.y - point.y)
      if (d < best) {
        best = d
        index = pin.index
      }
    }
    return index
  }

  /** Read all seven maps at one place. */
  locate = async (place: Position) => {
    this.report({ locating: true, story: undefined })
    try {
      const all = await Promise.all(themes.map(load))
      for (const { sheet } of all) this.sheets.set(sheet.theme, sheet)
      const before = this.state.address
      const country = countryAt(this.areas, place)
      const entries = all.map(({ sheet, grid }): Entry => {
        const { theme, index, zones } = sheet
        let zone = zoneAt(grid, place)
        // The cells of the coast reach out to sea, so that no beach is
        // left out. Further out only some of the maps have something to say.
        if (!country && theme !== "placas" && theme !== "horas" && theme !== "mares") zone = undefined
        if (country && theme === "mares") zone = undefined
        const near = zone && zones[zone - 1] ? index.nearest(place, 3000) : undefined
        return { theme, zone, km: near?.km }
      })
      const known = (e: Entry, i: number) => e.zone && before?.entries[i].zone
      const both = entries.filter(known)
      const equal = both.filter((e) => before!.entries.some((b) => b.theme === e.theme && b.zone === e.zone))
      const moved = before && angular(before, place) > 1e-6
      this.report({
        locating: false,
        address: {
          ...place,
          country,
          entries,
          common: moved && both.length ? [equal.length, both.length] : undefined,
        },
        selected: entries.find((e) => e.theme === this.state.theme)?.zone,
      })
    } catch {
      this.report({ locating: false, failed: true })
    }
  }
  /** A territory of any map, once a place has been read. */
  zone = (theme: Theme, zone: number) => this.sheets.get(theme)?.zones[zone - 1]

  link() {
    const { theme, over, story, address } = this.state
    const parts = ["#invisible", theme]
    if (over) parts.push("con-" + over)
    if (story !== undefined && this.stories[story]) parts.push(this.stories[story].id)
    else if (address) parts.push(address.lat.toFixed(2) + "," + address.lon.toFixed(2))
    return parts.join("/")
  }

  close() {
    this.closed = true
    this.request++
  }
}

export type Start = { theme: Theme; over?: Over; story?: number; place?: Position }
export function readVeil(hash: string): Start {
  const [, theme = "", ...rest] = hash.split("/")
  if (!isTheme(theme)) return { theme: "vida" }
  const start: Start = { theme }
  for (const part of rest) {
    const over = part.startsWith("con-") ? part.slice(4) : ""
    if (over === "paises" || (isTheme(over) && over !== theme)) start.over = over
    const story = stories[theme].findIndex((s) => s.id === part)
    if (story >= 0) start.story = story
    const [lat, lon] = part.split(",").map(Number)
    if (part.includes(",") && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) start.place = { lat, lon }
  }
  return start
}
