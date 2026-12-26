import type { Atlas } from "../atlas.ts"
import { angular, clamp, framePaths, wrap } from "../geo.ts"
import type { Place, Point, Position } from "../geo.ts"
import type { Painted, Tint } from "../globe/painted.ts"
import { tintOf } from "../globe/painted.ts"
import { campaign as colours } from "../palette.ts"
import type { Class } from "../themes/model.ts"
import { Mosaic, loadChart } from "../themes/mosaic.ts"
import { W } from "../themes/raster.ts"
import { smooth } from "./model.ts"
import type { Campaign, Ground, Leg, Mark, Stage, Tale, Tone } from "./model.ts"

const tones: Tone[] = ["own", "foe", "third", "fresh"]
const REST = tones.length + 1
const classes: Class[] = [...tones, "rest" as const].map((tone, i) => ({
  id: i + 1,
  tint: tintOf(colours.land[tone], tone === "rest" ? 66 : 218),
  name: tone,
  count: 0,
  km2: 0,
}))

/** One of the historical maps, painted by side. */
export class Terrain extends Mosaic {
  private shownGround?: Ground
  constructor(atlas: Atlas, still: boolean, centre: () => Position) {
    super(atlas, { mode: "imperios", year: 0 }, still, centre)
  }
  async show(ground?: Ground) {
    const request = ++this.request
    if (ground === this.shownGround && !this.state.failed) return this.report({ loading: false })
    if (!ground) {
      this.shownGround = undefined
      this.clear()
      return this.report({ chart: undefined, sheet: undefined, shown: undefined, loading: false })
    }
    this.report({ loading: true, failed: false })
    try {
      const chart = await loadChart(ground.map, this.atlas)
      if (request !== this.request || this.closed) return
      const ids = Uint8Array.from(chart.territories, ({ key }) => {
        const tone = tones.find((name) => ground[name]?.[key]) ?? ground.rest
        return tone ? tones.indexOf(tone) + 1 : REST
      })
      this.shownGround = ground
      this.unroll((x, y) => {
        const n = chart.grid[y * W + x]
        return n && ids[n - 1]
      })
      this.report({ chart, sheet: { ids, classes }, shown: "imperios", loading: false })
    } catch {
      if (request === this.request) this.report({ loading: false, failed: true })
    }
  }
  /** Peoples of neither side. */
  quiet = (territory: number) => this.state.sheet?.ids[territory] === REST
}

/** A leg ready to be drawn. The curve has points close enough to follow
 * the globe. */
export type Road = Leg & {
  curve: Point[]
  /** How far along each point is, from 0 to 1. */
  along: number[]
  /** People at each point of the curve. */
  people?: number[]
  /** When it starts and ends within its stage, from 0 to 1. */
  start: number
  end: number
}
export type Sign = Mark & {
  /** When the march gets here, from 0 to 1. */
  reached: number
}
const place = ([lon, lat]: Point) => ({ lon, lat })
const gap = (a: Point, b: Point) => angular(place(a), place(b))
/** Two points closer than this, in radians, are the same place. */
const NEAR = 0.006

/** Legs that begin where another one ends wait for it. */
export function roadsOf(legs: Leg[] = []): Road[] {
  const roads = legs.map((leg): Road => {
    const source = leg.exact || leg.points.length < 3 ? leg.points : smooth(leg.points)
    const share = (i: number) => (leg.exact ? i : (i / (source.length - 1)) * (leg.points.length - 1))
    const { force } = leg
    const people = (at: number) => {
      if (!force) return 0
      const x = force.length === leg.points.length ? at : (at / (leg.points.length - 1)) * (force.length - 1)
      const i = Math.min(force.length - 2, Math.floor(x))
      return force[i] + (force[i + 1] - force[i]) * (x - i)
    }
    const curve: Point[] = [source[0]],
      crowd = [people(0)],
      walked = [0]
    for (let i = 1; i < source.length; i++) {
      const a = source[i - 1],
        b = source[i]
      const long = gap(a, b)
      const steps = Math.max(1, Math.ceil(long / 0.012))
      for (let n = 1; n <= steps; n++) {
        const f = n / steps
        curve.push([wrap(a[0] + wrap(b[0] - a[0]) * f), a[1] + (b[1] - a[1]) * f])
        crowd.push(people(share(i - 1) + (share(i) - share(i - 1)) * f))
        walked.push(walked.at(-1)! + long / steps)
      }
    }
    const total = walked.at(-1)! || 1
    return {
      ...leg,
      curve,
      along: walked.map((w) => w / total),
      people: force && crowd,
      start: 0,
      end: total,
    }
  })
  for (const [i, road] of roads.entries()) {
    const long = road.end
    const before = roads.slice(0, i).filter((other) => gap(other.curve.at(-1)!, road.curve[0]) < NEAR)
    road.start = Math.max(0, ...before.map((other) => other.end))
    road.end = road.start + long
  }
  const whole = Math.max(...roads.map((road) => road.end), 1e-9)
  for (const road of roads) {
    road.start /= whole
    road.end /= whole
  }
  return roads
}
function signsOf({ marks = [] }: Stage, roads: Road[]): Sign[] {
  return marks.map((mark) => {
    let reached = Infinity
    for (const { curve, along, start, end } of roads)
      for (let i = 0; i < curve.length; i++)
        if (gap(curve[i], mark.at) < NEAR) {
          reached = Math.min(reached, start + (end - start) * along[i])
          break
        }
    return { ...mark, reached: Number.isFinite(reached) ? reached * 0.97 : 0 }
  })
}

export type MarchState = {
  /** 0 is the cover. The stages count from 1. */
  stage: number
  playing: boolean
  /** The last stage can show the map from before the first one. */
  before: boolean
}
const DELAY = 700
const REVEAL = 2600

/** A campaign on the globe, and the stage that it has reached. */
export class March implements Painted {
  readonly campaign: Campaign
  readonly tale: Tale
  readonly terrain: Terrain
  readonly roads: Road[][]
  readonly signs: Sign[][]
  readonly covers = "land"
  private state: MarchState = { stage: 0, playing: false, before: false }
  private still: boolean
  private clock = 0
  private closed = false
  private timer?: ReturnType<typeof setTimeout>
  private listeners = new Set<() => void>()
  private watchers = new Set<() => void>()

  constructor(atlas: Atlas, campaign: Campaign, tale: Tale, still: boolean, centre: () => Position) {
    this.campaign = campaign
    this.tale = tale
    this.still = still
    this.terrain = new Terrain(atlas, still, centre)
    this.roads = campaign.stages.map(({ legs }) => roadsOf(legs))
    this.signs = campaign.stages.map((stage, i) => signsOf(stage, this.roads[i]))
  }

  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    const stop = this.terrain.subscribe(notify)
    return () => {
      this.listeners.delete(notify)
      stop()
    }
  }
  watch = (notify: () => void) => {
    this.watchers.add(notify)
    return () => {
      this.watchers.delete(notify)
    }
  }
  private report(change: Partial<MarchState>) {
    if (this.closed) return
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  get pixels() {
    return this.terrain.pixels
  }
  get width() {
    return this.terrain.width
  }
  get height() {
    return this.terrain.height
  }
  get origin() {
    return this.terrain.origin
  }
  readonly chosen = undefined
  progress = () => this.terrain.progress()
  tints = (): Tint[] => classes.map(({ tint }) => tint)

  get last() {
    return this.campaign.stages.length
  }
  get stage(): Stage | undefined {
    return this.campaign.stages[this.state.stage - 1]
  }
  /** The last map that was opened on the way to a stage. */
  groundAt(stage: number): Ground | undefined {
    const { stages, before } = this.campaign
    for (let i = (stage || this.last) - 1; i >= 0; i--) if (stages[i].ground) return stages[i].ground
    return before
  }
  /** The map on the globe now. */
  get ground() {
    return this.state.before ? this.campaign.before : this.groundAt(this.state.stage)
  }
  private paint() {
    void this.terrain.show(this.ground).then(() => {
      // The next map is ready when somebody turns the page.
      const next = this.state.stage < this.last ? this.groundAt(this.state.stage + 1) : undefined
      if (next && !this.closed) loadChart(next.map, this.terrain.atlas).catch(() => {})
    })
  }
  retry = () => this.paint()

  go = (stage: number) => {
    this.clock = this.still ? DELAY + REVEAL : 0
    this.report({ stage: clamp(stage, 0, this.last), before: false })
    this.paint()
    if (this.state.playing) this.wait()
  }
  step = (by: number) => {
    this.stop()
    this.go(this.state.stage + by)
  }
  compare = (before: boolean) => {
    this.report({ before })
    this.paint()
  }

  /** How much of the stage has been walked, from 0 to 1. */
  get walked() {
    return clamp((this.clock - DELAY) / REVEAL, 0, 1)
  }
  tick(dt: number) {
    const painting = this.terrain.tick(dt)
    if (this.clock >= DELAY + REVEAL) {
      if (painting) this.watchers.forEach((f) => f())
      return painting
    }
    this.clock += dt
    this.watchers.forEach((f) => f())
    return true
  }

  play = () => {
    this.report({ playing: true })
    if (this.state.stage === this.last) this.go(1)
    else if (!this.state.stage) this.go(1)
    else this.wait(1200)
  }
  stop = () => {
    clearTimeout(this.timer)
    if (this.state.playing) this.report({ playing: false })
  }
  toggle = () => (this.state.playing ? this.stop() : this.play())
  /** Long enough to read the text at an easy pace. */
  private wait(pause?: number) {
    clearTimeout(this.timer)
    const { stage } = this
    const words = stage ? this.tale.stages[stage.id].text.split(" ").length : 0
    this.timer = setTimeout(
      () => {
        if (this.closed || !this.state.playing) return
        if (this.state.stage >= this.last) this.stop()
        else this.go(this.state.stage + 1)
      },
      pause ?? 5200 + words * 260,
    )
  }

  /** The stage of the nearest mark, for a touch on the map. */
  near(spot: Position, km: number) {
    let best = km / 6371,
      found: number | undefined
    const here = this.state.stage
    this.signs.forEach((signs, i) => {
      if (here && i + 1 > here) return
      for (const { at, name } of signs) {
        if (!name) continue
        const away = angular(place(at), spot)
        // Of two stages in the same place, the one that is open stays.
        if (away < best - 1e-9 || (away <= best && i + 1 === here)) {
          best = away
          found = i + 1
        }
      }
    })
    return found
  }

  /** Where the camera looks, and what must fit on the screen. */
  view(): { centre: Position; points: Position[] } {
    const { stage } = this
    const { stages } = this.campaign
    const wanted = (one: Stage) => [
      ...(one.look ?? [
        ...(one.legs ?? []).flatMap((leg) => leg.points),
        ...(one.marks ?? []).map((m) => m.at),
      ]),
    ]
    const points = stage ? wanted(stage) : stages.flatMap(wanted)
    const frame: Place = framePaths([points])
    // Closer than this, the ground says more than the march.
    const half = (stage?.look ? 130 : 330) / 111.2
    const wide = half / Math.cos((frame.lat * Math.PI) / 180)
    return {
      centre: { lon: frame.lon, lat: frame.lat },
      points: [
        // Some room at both ends for the names.
        ...points.map(([lon, lat]) => ({ lon: frame.lon + wrap(lon - frame.lon) * 1.16, lat })),
        { lon: frame.lon - wide, lat: frame.lat },
        { lon: frame.lon + wide, lat: frame.lat },
        { lon: frame.lon, lat: frame.lat - half },
        { lon: frame.lon, lat: frame.lat + half },
      ],
    }
  }

  link() {
    const { stage } = this
    return "#campana/" + this.campaign.id + (stage ? "/" + stage.id : "")
  }
  /** The main column at the end of this stage, and the largest one. */
  army(): { now: number; most: number } | undefined {
    const { widest } = this.campaign
    const forces = this.roads[this.state.stage - 1]?.filter(({ people, rival }) => people && !rival) ?? []
    if (!widest || !forces.length) return
    const main = forces.reduce((a, b) => (b.end > a.end ? b : a))
    return { now: main.people!.at(-1)!, most: widest }
  }
  close() {
    this.stop()
    this.closed = true
    this.terrain.close()
  }
}
