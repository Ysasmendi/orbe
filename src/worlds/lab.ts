import type { Atlas } from "../atlas.ts"
import { clamp } from "../geo.ts"
import type { Position } from "../geo.ts"
import { Solver } from "./engine.ts"
import type { Materials } from "./solve.ts"
import { cellOf } from "./simulate.ts"
import type { Ground } from "./simulate.ts"
import { judge, rulesOf, seedsOf } from "./rules.ts"
import { territories } from "../palette.ts"
import type { Origins, Verdict } from "./rules.ts"
import { MOST_FOUNDED, writePlan } from "./plan.ts"
import type { Plan } from "./plan.ts"
import { tintOf } from "../globe/painted.ts"
import type { Painted } from "../globe/painted.ts"

export type Nation = Position & {
  /** Present in today's atlas. New countries have none. */
  code?: string
  name: string
  capital?: string
  colour: number
  km2: number
  /** Present area, for comparison. */
  today?: number
  spot: Position
  room: number
  neighbours: number[]
  born: number
  named: number
}
export type LabState = {
  plan: Plan
  loading: boolean
  /** A new world is being worked out. */
  busy: boolean
  failed: boolean
  playing: boolean
  nations: Nation[]
  verdict?: Verdict
  /** The same comparison on a flat Earth, as a reference. */
  flat?: Verdict
  compare: boolean
  founding: boolean
  selected?: number
}

const LENGTH = 9000

/** One simulated world, how it is being played and what is being changed. */
export class Lab implements Painted {
  readonly covers = "land"
  readonly atlas: Atlas
  /** Changes with every world, so that the map knows when to load it. */
  pixels?: Uint8Array
  width = 2048
  height = 1024
  private origins?: Origins
  private ground?: Ground
  private owner?: Uint16Array
  private solver = new Solver()
  private request = 0
  private closed = false
  private still: boolean
  private listeners = new Set<() => void>()
  private watchers = new Set<() => void>()
  private moment = 0
  private flats = new Map<string, Verdict>()
  private state: LabState

  constructor(atlas: Atlas, plan: Plan, still: boolean) {
    this.atlas = atlas
    this.still = still
    this.state = {
      plan,
      loading: true,
      busy: true,
      failed: false,
      playing: false,
      nations: [],
      compare: false,
      founding: false,
    }
  }

  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  /** The clock changes on every frame and has its own subscribers. */
  progress = () => this.moment
  watch = (notify: () => void) => {
    this.watchers.add(notify)
    return () => {
      this.watchers.delete(notify)
    }
  }
  tints() {
    return this.state.nations.map(({ colour }) => tintOf(territories[colour]))
  }
  get chosen() {
    const { selected } = this.state
    return selected === undefined ? undefined : selected + 1
  }
  private set(moment: number) {
    if (this.closed) return
    this.moment = clamp(moment, 0, 1)
    this.watchers.forEach((f) => f())
  }
  private report(change: Partial<LabState>) {
    if (this.closed) return
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  async open(load: () => Promise<{ origins: Origins; materials: Omit<Materials, "codes"> }>) {
    this.report({ loading: true, failed: false })
    try {
      const { origins, materials } = await load()
      const codes = origins.seeds.map(([code]) => code)
      this.ground = await this.solver.prepare({ ...materials, codes })
      this.origins = origins
      this.width = materials.w
      this.height = materials.h
      const known = new Set(codes)
      const { plan } = this.state
      this.report({ loading: false, plan: { ...plan, removed: plan.removed.filter((c) => known.has(c)) } })
      await this.solve()
    } catch {
      this.report({ loading: false, busy: false, failed: true })
    }
  }

  private async solve() {
    const { origins, ground, atlas } = this
    if (!origins || !ground) return
    const request = ++this.request
    this.report({ busy: true, failed: false, playing: false, selected: undefined })
    const { plan } = this.state
    const { choice, level, removed, founded } = plan
    const gone = new Set(removed)
    const starts = seedsOf(origins, choice, level)
    const kept = origins.seeds.flatMap((seed, i) => (gone.has(seed[0]) ? [] : [{ seed, start: starts[i] }]))
    try {
      const rules = rulesOf(choice)
      const world = await this.solver.solve({ seeds: kept.map((k) => k.start), founded, rules, level })
      const key = [choice.sea, level].join()
      let flat = this.flats.get(key)
      if (!flat) {
        const plain = { mountains: 0, rivers: 0, sea: choice.sea }
        const seeds = seedsOf(origins, plain, level)
        const { owner } = await this.solver.solve({ seeds, founded: [], rules: rulesOf(plain), level })
        flat = judge(
          atlas,
          ground,
          owner,
          origins.seeds.map(([code]) => code),
        )
        this.flats.set(key, flat)
      }
      if (request !== this.request || this.closed) return
      const nations = world.territories.map((territory, i): Nation => {
        const common = { ...territory, born: world.born[i], named: world.named[i] }
        const seed = kept[i]?.seed
        if (seed) {
          const [code, capital, lon, lat, colour, today] = seed
          return { ...common, code, capital, lon, lat, colour, today, name: atlas.countries[code].name }
        }
        const { name, lon, lat } = founded[i - kept.length]
        return { ...common, name, lon, lat, colour: -1 }
      })
      for (const nation of nations) {
        if (nation.colour >= 0) continue
        // Any colour that no neighbour has, or the one of the smallest.
        const taken = territories.map((_, c) =>
          nation.neighbours.reduce((sum, k) => sum + (nations[k].colour === c ? nations[k].km2 : 0), 0),
        )
        nation.colour = taken.indexOf(Math.min(...taken))
      }
      const verdict = judge(
        atlas,
        ground,
        world.owner,
        nations.map((n) => n.code ?? ""),
      )
      this.owner = world.owner
      this.pixels = world.pixels
      this.set(this.still ? 1 : 0)
      this.report({
        busy: false,
        nations,
        verdict,
        flat,
        playing: !this.still,
      })
    } catch {
      if (request === this.request) this.report({ busy: false, failed: true })
    }
  }

  retry = () => {
    if (this.ground) void this.solve()
    else return false
    return true
  }

  change(plan: Partial<Plan>) {
    this.report({ plan: { ...this.state.plan, ...plan }, founding: false })
    void this.solve()
  }

  /** Move the clock. Returns whether the map has to be drawn again. */
  tick(dt: number) {
    if (!this.state.playing) return false
    this.set(this.moment + dt / LENGTH)
    if (this.moment >= 1) this.report({ playing: false })
    return true
  }
  play = () => {
    if (!this.pixels) return
    const { playing } = this.state
    if (!playing && this.moment >= 1) this.set(0)
    this.report({ playing: !playing })
  }
  seek = (moment: number) => {
    this.set(moment)
    if (this.state.playing) this.report({ playing: false })
  }
  setCompare = (compare: boolean) => {
    if (compare) this.seek(1)
    this.report({ compare })
  }
  setFounding = (founding: boolean) => this.report({ founding, selected: undefined })
  select = (selected?: number) => this.report({ selected })

  /** Who owns a place at the end, and whether anyone can settle there. */
  at(place: Position) {
    if (!this.ground || !this.owner) return undefined
    const cell = cellOf(this.ground, place.lon, place.lat)
    return this.ground.land[cell] ? this.owner[cell] - 1 : undefined
  }
  get full() {
    return this.state.plan.founded.length >= MOST_FOUNDED
  }

  link() {
    return writePlan(this.state.plan)
  }

  close() {
    this.closed = true
    this.solver.dispose()
  }
}
