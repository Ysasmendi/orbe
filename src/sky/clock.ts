import type { Point, Position } from "../geo.ts"
import {
  centralEclipses,
  centralLine,
  dayAt,
  eclipseAt,
  heavensAt,
  moonAt,
  seasonsOf,
  shadowCentre,
} from "./ephemeris.ts"
import type { Heavens } from "./heavens.ts"
import { paces } from "./text.ts"

export type Moment = {
  id: string
  kind: "season" | "polar" | "total" | "annular"
  time: number
  view: Position & { range: number }
  /** Simulated minutes in each second when it is played. */
  pace: number
}
export type SkyState = {
  time: number
  /** Follows the clock of the device. */
  live: boolean
  playing: boolean
  pace: number
  eclipse?: number
  spot?: Position
}

export const LIMITS = [Date.UTC(1900, 0, 1), Date.UTC(2100, 0, 1)] as const

const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 16) + "Z"

/** `#cielo`, or `#cielo/2027-08-02T10:06Z/25.5,33.2,16000`. */
export function readSky(hash: string) {
  const [, when, camera] = hash.split("/")
  const time = when && /^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(when) ? Date.parse(when) : NaN
  const v = camera?.split(",").map(Number)
  const view =
    v?.length === 3 && v.every(Number.isFinite) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180
      ? { lat: v[0], lon: v[1], range: Math.min(70000, Math.max(10, v[2])) }
      : undefined
  return { time: time >= LIMITS[0] && time <= LIMITS[1] ? time : undefined, view }
}

/** A clock for the whole planet. It moves the sun, the moon and the stars. */
export class SkyClock {
  private listeners = new Set<() => void>()
  private state: SkyState
  private told = 0
  private drawn = NaN
  private cache?: { time: number; heavens: Heavens }
  /** Central line of the eclipse in view. */
  line: Point[] = []

  constructor(time?: number) {
    this.state = { time: time ?? Date.now(), live: time === undefined, playing: false, pace: paces[1] }
    this.notice()
  }

  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private report(change: Partial<SkyState>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  // An eclipse belongs to the view while its shadow is near the Earth.
  private notice() {
    const { time, eclipse } = this.state
    if (eclipse !== undefined && Math.abs(eclipse - time) < 5 * 3600000) return
    const angle = moonAt(time).angle
    // Eclipses need a new moon. Skip the search during the rest of the month.
    const near = Math.min(angle, 360 - angle) < 4 ? centralEclipses(time - 5 * 3600000, 1)[0] : undefined
    const next = near && Math.abs(near.peak - time) < 5 * 3600000 ? near.peak : undefined
    if (next === eclipse) return
    this.line = next === undefined ? [] : centralLine(next)
    this.state = { ...this.state, eclipse: next }
  }

  /** Advance with the frame clock. Returns true when the light has changed. */
  tick(elapsed: number) {
    const { live, playing, pace } = this.state
    let { time } = this.state
    if (live) time = Date.now()
    else if (playing) time += elapsed * pace * 60
    if (time >= LIMITS[1]) time = LIMITS[0]
    if (time !== this.state.time) {
      this.state = { ...this.state, time }
      this.told += elapsed
      if (this.told > (live ? 1000 : 90)) {
        this.told = 0
        this.notice()
        this.report({})
      }
    }
    const changed = !(Math.abs(time - this.drawn) < (live ? 10000 : 1))
    if (changed) this.drawn = time
    return changed
  }

  heavens() {
    const { time } = this.state
    if (this.cache?.time !== time) this.cache = { time, heavens: heavensAt(time) }
    return this.cache!.heavens
  }

  set(time: number) {
    this.state = { ...this.state, time: Math.min(LIMITS[1], Math.max(LIMITS[0], time)), live: false }
    this.notice()
    this.report({})
  }
  now() {
    this.state = { ...this.state, time: Date.now(), live: true, playing: false }
    this.notice()
    this.report({})
  }
  play(playing: boolean, pace = this.state.pace) {
    this.report({ playing, pace, live: this.state.live && !playing })
  }
  mark(spot?: Position) {
    this.report({ spot })
  }

  shadow() {
    return this.state.eclipse === undefined ? undefined : shadowCentre(this.state.time)
  }
  moon() {
    return moonAt(this.state.time)
  }
  day(place: Position) {
    return dayAt(place, this.state.time)
  }
  cover(place: Position) {
    return this.state.eclipse === undefined ? undefined : eclipseAt(place, this.state.eclipse)
  }

  link(view: Position & { range: number }) {
    const camera = [view.lat.toFixed(2), view.lon.toFixed(2), Math.round(view.range)].join(",")
    return this.state.live ? "#cielo" : "#cielo/" + stamp(this.state.time) + "/" + camera
  }

  /** Turning points of the year and the next eclipses, in order. */
  moments(from = Date.now()): Moment[] {
    const year = new Date(from).getUTCFullYear()
    const turns = [...seasonsOf(year), ...seasonsOf(year + 1)]
      .map((time, i) => ({ time, turn: i % 4 }))
      .filter(({ time }) => time > from)
      .slice(0, 4)
    const seasons = turns.map(({ time, turn }): Moment => {
      // Show the instant when the edge of the night crosses Europe or the pole.
      const polar = turn === 1 || turn === 3
      return {
        id: ["marzo", "junio", "septiembre", "diciembre"][turn],
        kind: polar ? "polar" : "season",
        time,
        view: { lat: turn === 1 ? 62 : turn === 3 ? 58 : 12, lon: 15, range: 23500 },
        pace: 180,
      }
    })
    const eclipses = centralEclipses(from, 6).map(({ kind, peak, place }): Moment => ({
      id: "eclipse-" + new Date(peak).toISOString().slice(0, 10),
      kind: kind === "annular" ? "annular" : "total",
      time: peak,
      view: { lat: place!.lat * 0.8, lon: place!.lon, range: 19000 },
      pace: 20,
    }))
    return [...eclipses, ...seasons]
  }
}
