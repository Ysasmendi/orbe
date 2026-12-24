import type { Border } from "../atlas.ts"
import { R, RAD, clamp, mix, wrap } from "../geo.ts"
import type { Position } from "../geo.ts"
import { Course } from "../globe/flight.ts"

const STEP = 0.1
const flat = (a: Position, b: Position) => ({
  x: wrap(b.lon - a.lon) * RAD * R * Math.cos(((a.lat + b.lat) / 2) * RAD),
  y: (b.lat - a.lat) * RAD * R,
})
/** Good to a few metres over the tens of kilometres that a pilot can see. */
export const apart = (a: Position, b: Position) => {
  const { x, y } = flat(a, b)
  return Math.hypot(x, y)
}
export const heading = (a: Position, b: Position) => {
  const { x, y } = flat(a, b)
  return Math.atan2(x, y) / RAD
}

type Waypoint = Position & { clearance: number }

/** A line in the air for the automatic pilot, with a sample every step. */
export class Track {
  readonly samples: Waypoint[]
  readonly step: number
  constructor(samples: Waypoint[], step = STEP) {
    if (samples.length < 2) throw new Error("A track needs a direction")
    this.samples = samples
    this.step = step
  }
  get length() {
    return (this.samples.length - 1) * this.step
  }

  at(km: number): Waypoint {
    const { samples } = this
    const pos = clamp(km / this.step, 0, samples.length - 1)
    const i = Math.min(Math.floor(pos), samples.length - 2)
    const a = samples[i],
      b = samples[i + 1],
      f = pos - i
    return {
      lon: wrap(a.lon + wrap(b.lon - a.lon) * f),
      lat: mix(a.lat, b.lat, f),
      clearance: mix(a.clearance, b.clearance, f),
    }
  }

  /** The nearest kilometre. Give a range to stay on the same pass of a
   * river that doubles back. */
  nearest(p: Position, from = 0, to = this.length) {
    let best = Infinity,
      index = 0
    const last = Math.min(this.samples.length - 1, Math.ceil(to / this.step))
    for (let i = Math.max(0, Math.floor(from / this.step)); i <= last; i++) {
      const d = apart(p, this.samples[i])
      if (d < best) {
        best = d
        index = i
      }
    }
    return index * this.step
  }

  bearing(km: number) {
    const at = clamp(km, 0, this.length - this.step)
    return heading(this.at(at), this.at(at + this.step))
  }
}

/** Even steps along a chain of places, with its corners rounded off. */
export function smoothTrack(points: Waypoint[], radius: number, step = STEP) {
  const even: Waypoint[] = [points[0]]
  let rest = step
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const d = apart(a, b)
    while (rest <= d) {
      const f = rest / d
      even.push({
        lon: wrap(a.lon + wrap(b.lon - a.lon) * f),
        lat: mix(a.lat, b.lat, f),
        clearance: mix(a.clearance, b.clearance, f),
      })
      rest += step
    }
    rest -= d
  }
  const reach = Math.max(1, Math.round(radius / step))
  const rounded = even.map((p, i) => {
    // Fewer neighbours near an end, and as many on each side. The line
    // then still begins and ends where it was drawn.
    const n = Math.min(reach, i, even.length - 1 - i)
    let lon = 0,
      lat = 0,
      clearance = 0,
      total = 0
    for (let k = -n; k <= n; k++) {
      const w = 1 + Math.cos((k * Math.PI) / (n + 1))
      const q = even[i + k]
      lon += wrap(q.lon - p.lon) * w
      lat += q.lat * w
      clearance += q.clearance * w
      total += w
    }
    return { lon: wrap(p.lon + lon / total), lat: lat / total, clearance: clearance / total }
  })
  return new Track(rounded, step)
}

/** Follow the drawn border between two places, or a whole stretch of it. */
export function borderTrack(
  border: Border,
  clearance: number,
  radius: number,
  from?: Position,
  to?: Position,
  step = STEP,
) {
  const course = new Course(border)
  const start = from ? course.nearest(from) : 0
  const { index } = course.at(start).leg
  const stretch = course.stretches[index]
  const end = to ? clamp(course.nearest(to), stretch.from, stretch.to) : stretch.to
  const sign = end < start ? -1 : 1
  const points: Waypoint[] = []
  const count = Math.max(2, Math.ceil(Math.abs(end - start) / step))
  for (let i = 0; i <= count; i++) {
    const km = clamp(start + ((end - start) * i) / count, stretch.from, stretch.to - 1e-6)
    const { lon, lat } = course.at(km, stretch)
    points.push({ lon, lat, clearance })
  }
  return { track: smoothTrack(points, radius, step), start, sign }
}
