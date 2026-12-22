import type { Border, Segment } from "../atlas.ts"
import type { Point, Position } from "../geo.ts"
import { angular, clamp, mix, R, RAD, wrap } from "../geo.ts"
import type { CameraRig, Pose } from "./camera.ts"

// Geometry in the atlas is ranked by length, not by travel order. Grow a
// chain at both ends, keeping isolated stretches, islands and enclaves apart.
type Leg = { segment: Segment; index: number; from: number; to: number; reverse: boolean; km: Float64Array }
export type Stretch = { legs: Leg[]; from: number; to: number }
const end = (s: Segment, tail = false) => s.points[tail ? s.points.length - 1 : 0]
const point = ([lon, lat]: Point) => ({ lon, lat })
const gap = (a: Point, b: Point) => angular(point(a), point(b)) * R
type Piece = { s: Segment; reverse: boolean }
const head = (p: Piece) => end(p.s, p.reverse)
const tail = (p: Piece) => end(p.s, !p.reverse)
const flip = (group: Piece[]) =>
  group.reverse().forEach((p) => {
    p.reverse = !p.reverse
  })

function chain(sections: Segment[]) {
  const remaining = new Set(sections)
  const groups: Piece[][] = []
  while (remaining.size) {
    const first = remaining.values().next().value!
    remaining.delete(first)
    const group = [{ s: first, reverse: false }]
    for (;;) {
      const start = head(group[0]),
        finish = tail(group.at(-1)!)
      let best = 0.035
      let nearest: Piece | undefined,
        front = false
      for (const s of remaining)
        for (const reverse of [false, true]) {
          const p = { s, reverse }
          const before = gap(tail(p), start),
            after = gap(finish, head(p))
          if (Math.min(before, after) >= best) continue
          best = Math.min(before, after)
          nearest = p
          front = before < after
        }
      if (!nearest) break
      if (front) group.unshift(nearest)
      else group.push(nearest)
      remaining.delete(nearest.s)
    }
    groups.push(group)
  }
  const main = groups.shift()!
  const [x, y] = head(main[0]),
    [u, v] = tail(main.at(-1)!)
  // Default direction is west to east, or north to south for long meridians.
  if (Math.abs(wrap(x - u)) * Math.cos(y * RAD) > Math.abs(y - v) ? wrap(x - u) > 0 : y < v) flip(main)
  const order = [main]
  while (groups.length) {
    const here = tail(order.at(-1)!.at(-1)!)
    let best = Infinity,
      index = 0,
      reverse = false
    groups.forEach((g, i) => {
      const a = gap(here, head(g[0])),
        b = gap(here, tail(g.at(-1)!))
      if (Math.min(a, b) < best) {
        best = Math.min(a, b)
        index = i
        reverse = b < a
      }
    })
    const next = groups.splice(index, 1)[0]
    if (reverse) flip(next)
    order.push(next)
  }
  return order
}

function lower(values: Float64Array, x: number) {
  let lo = 0,
    hi = values.length - 1
  while (lo + 1 < hi) {
    const m = (lo + hi) >> 1
    if (values[m] > x) hi = m
    else lo = m
  }
  return lo
}

export function bearing(a: Position, b: Position) {
  const x = wrap(b.lon - a.lon) * RAD,
    y = a.lat * RAD,
    z = b.lat * RAD
  return (
    Math.atan2(
      Math.sin(x) * Math.cos(z),
      Math.cos(y) * Math.sin(z) - Math.sin(y) * Math.cos(z) * Math.cos(x),
    ) / RAD
  )
}

export class Course {
  readonly border: Border
  readonly stretches: Stretch[] = []
  readonly legs: Leg[] = []
  readonly length: number
  constructor(border: Border) {
    this.border = border
    let at = 0
    for (const group of chain(border.sections)) {
      const stretch: Stretch = { from: at, to: 0, legs: [] }
      for (const { s, reverse } of group) {
        const km = new Float64Array(s.points.length)
        for (let i = 1; i < km.length; i++) km[i] = km[i - 1] + gap(s.points[i - 1], s.points[i])
        const leg = { segment: s, reverse, from: at, to: at + s.km, index: this.stretches.length, km }
        stretch.legs.push(leg)
        this.legs.push(leg)
        at = leg.to
      }
      stretch.to = at
      this.stretches.push(stretch)
    }
    this.length = at
  }

  at(km: number, stretch?: Stretch) {
    const sections = stretch?.legs ?? this.legs
    const leg = sections.find((l) => km < l.to) ?? sections.at(-1)!
    const f = clamp((km - leg.from) / leg.segment.km, 0, 1)
    const fraction = leg.reverse ? 1 - f : f
    const distance = fraction * leg.km.at(-1)!
    const i = lower(leg.km, distance)
    const t = clamp((distance - leg.km[i]) / (leg.km[i + 1] - leg.km[i] || 1), 0, 1)
    const [lon, lat] = leg.segment.points[i]
    const [x, y] = leg.segment.points[i + 1]
    return { lon: wrap(lon + wrap(x - lon) * t), lat: mix(lat, y, t), leg, fraction }
  }

  elevation(km: number, profiles: number[][]) {
    const { leg, fraction } = this.at(km)
    const samples = profiles[leg.segment.index]
    const pos = fraction * (samples.length - 1)
    const i = Math.floor(pos)
    return Math.round(mix(samples[i], samples[Math.min(i + 1, samples.length - 1)], pos - i))
  }

  /** Nearest point on the *drawn* line. Testing just the vertices misses
   * many posts and crossings on long straight sections. Respect reversed
   * legs and never project onto the gap between two disconnected sectors. */
  nearest(place: Position) {
    let best = Infinity,
      at = 0
    const scale = Math.cos(place.lat * RAD)
    for (const {
      segment: { points, km: length },
      from,
      km,
      reverse,
    } of this.legs) {
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1]
        const u = wrap(x - place.lon) * scale
        const v = y - place.lat
        const dx = wrap(points[i][0] - x) * scale
        const dy = points[i][1] - y
        const t = clamp(-(u * dx + v * dy) / (dx * dx + dy * dy || 1), 0, 1)
        const d2 = (u + t * dx) ** 2 + (v + t * dy) ** 2
        if (d2 >= best) continue
        best = d2
        const fraction = mix(km[i - 1], km[i], t) / (km.at(-1) || 1)
        // A link rounds to a metre. Stay on this side of an endpoint.
        at =
          from +
          clamp(
            (reverse ? 1 - fraction : fraction) * length,
            Math.min(length * 0.5, 0.001),
            Math.max(length * 0.5, length - 0.001),
          )
      }
    }
    return at
  }

  // Follow the large bends, filtering out the hundreds of tiny turns in a
  // river. Never sample beyond this stretch when the line is discontinuous.
  camera(km: number, direction: number, height: number, hardware: boolean): Pose {
    const anchor = this.at(km)
    const stretch = this.stretches[anchor.leg.index]
    const size = stretch.to - stretch.from
    const range = clamp((18 + Math.sqrt(size) * 1.32) * height, 12, 175)
    const span = Math.min(size * 0.34, range * 0.24)
    const centered = (pos: number) => this.at(clamp(pos, stretch.from, stretch.to), stretch)
    const ahead = centered(km + direction * span),
      behind = centered(km - direction * span)
    let heading = bearing(behind, ahead)
    if (size < 12 || angular(behind, ahead) * R < 0.11 * span) heading = direction > 0 ? 24 : -156
    let lon = 0,
      lat = 0,
      total = 0
    for (let i = -4; i <= 4; i++) {
      const sample = centered(km + i * span * 0.064)
      const w = 5 - Math.abs(i)
      lon += wrap(sample.lon - anchor.lon) * w
      lat += sample.lat * w
      total += w
    }
    const tilt = hardware ? clamp(62 - 7 * Math.log2(height), 45, 68) : 0
    return { lon: wrap(anchor.lon + lon / total), lat: lat / total, bearing: heading, range, tilt }
  }
}

export const heights = [0.55, 1, 1.9] as const
export const rates = [0.5, 1, 2, 4, 8] as const
export type Transport = {
  distance: number
  playing: boolean
  direction: number
  rate: number
  height: number
  transit: boolean
}
export class Expedition {
  readonly course: Course
  readonly rig: CameraRig
  private hardware: boolean
  private clock = 0
  private listeners = new Set<() => void>()
  private state: Transport = { distance: 0, playing: true, direction: 1, rate: 1, height: 1, transit: false }
  private current = this.state
  private attached = true
  constructor(border: Border, rig: CameraRig, hardware: boolean, section?: number, autoplay = true) {
    this.rig = rig
    this.hardware = hardware
    this.course = new Course(border)
    const start = this.course.legs.find((l) => l.segment.index === section)?.from ?? 0
    this.state = { ...this.state, playing: autoplay, distance: start }
    this.rig.sheet = false
    this.rig.autoSpin = false
    this.rejoin()
  }

  get playing() {
    return this.state.playing
  }
  get distance() {
    return this.state.distance
  }
  snapshot = () => this.current
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private report() {
    this.current = { ...this.state }
    this.listeners.forEach((f) => f())
    this.clock = 0
  }
  private camera() {
    return this.course.camera(this.distance, this.state.direction, heights[this.state.height], this.hardware)
  }
  private rejoin(duration?: number) {
    this.rig.move(this.camera(), duration)
    this.attached = true
    this.report()
  }
  pause = () => {
    this.state.playing = false
    this.report()
  }
  interrupt() {
    this.attached = false
    this.state.transit = false
    if (this.playing) this.pause()
    else this.report()
  }
  toggle = () => {
    if (this.playing) {
      this.pause()
      return
    }
    const s = this.state
    const end = s.direction === 1 ? s.distance >= this.course.length : s.distance <= 0
    s.playing = true
    if (end) s.distance = s.direction === 1 ? 0 : this.course.length
    if (!this.attached || end) this.rejoin()
    else this.report()
  }
  speed = (rate: number) => {
    if (rates.some((r) => r === rate)) this.state.rate = rate
    this.report()
  }
  altitude = () => {
    this.state.height = (this.state.height + 1) % heights.length
    this.rejoin(950)
  }
  reverse = () => {
    const s = this.state
    s.direction *= -1
    if (s.distance === 0 && s.direction < 0) s.distance = this.course.length
    else if (s.distance === this.course.length && s.direction > 0) s.distance = 0
    this.rejoin()
  }
  link() {
    const { rate, direction, height, distance } = this.state
    const tail =
      rate === 1 && height === 1 && direction === 1 ? "" : "/" + [direction, height, rate].join(",")
    return "#vuelo/" + this.course.border.pair + "/" + distance.toFixed(3) + tail
  }

  restore(km: number, options = "") {
    const [direction, height, rate] = options.split(",").map(Number)
    if (direction === 1 || direction === -1) this.state.direction = direction
    if (Number.isInteger(height) && height >= 0 && height < heights.length) this.state.height = height
    if (rates.some((v) => rate === v)) this.state.rate = rate
    this.state.playing = false
    this.seek(km)
  }

  seek = (km: number) => {
    this.state.distance = clamp(km, 0, this.course.length)
    this.state.transit = false
    this.rig.move(this.camera(), 0)
    this.attached = true
    this.report()
  }
  tick(dt: number) {
    const s = this.state
    if (!s.playing || this.rig.flying || !this.attached) return false
    const route = this.course
    const before = route.at(s.distance)
    const stretch = route.stretches[before.leg.index]
    const size = stretch.to - stretch.from
    const kps = clamp(size / 90, Math.min(0.62, size / 18), 9)
    const next = clamp(s.distance + (s.direction * kps * s.rate * dt) / 1000, 0, route.length)
    const target = route.at(next)
    if (target.leg.index !== before.leg.index) {
      const index = before.leg.index + s.direction
      const section = route.stretches[index]
      s.distance =
        s.direction > 0 ? section.from : section.to - Math.min(0.0001, (section.to - section.from) * 0.01)
      s.transit = true
      this.rejoin()
      return false
    }
    s.transit = false
    s.distance = next
    const camera = this.camera()
    const delta = wrap(camera.bearing - this.rig.pose.bearing)
    camera.bearing = wrap(
      this.rig.pose.bearing + clamp(delta * (1 - Math.exp(-dt / 1150)), -dt * 0.018, dt * 0.018),
    )
    this.rig.follow(camera)
    this.clock += dt
    if (next === 0 || next === route.length) this.pause()
    else if (this.clock >= 80) this.report()
    return true
  }
}
