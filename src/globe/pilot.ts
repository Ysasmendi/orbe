import { R, RAD, clamp, geographic, mix, smooth, wrap } from "../geo.ts"
import type { Position } from "../geo.ts"
import { apart, heading } from "../flights/track.ts"
import type { Track } from "../flights/track.ts"
import { reliefScale, REACH } from "./camera.ts"
import type { Pose, Seat } from "./camera.ts"
import type { Craft } from "./scenery.ts"

/** Kilometres above the ground that the aircraft keeps by itself. */
export const MARGIN = 0.045
export const CEILING = 12
/** Kilometres per hour. */
export const SPEEDS = { least: 200, most: 2400, usual: 430 } as const
const BANK = 58
const TURN = 23
const CLIMB = 34
/** Distance at which a place comes up, and the time to read about it. */
const NOTICE = 2.4
const DWELL = 11

export type Spot = Position & { altitude?: number; bearing: number }
export type Sign = Position & { name: string }
export type Ledger = {
  km: number
  seconds: number
  highest: number
  lowest: number
  crossings: { km: number; from: string; to: string }[]
  /** Distance flown, altitude and ground, all in kilometres. */
  profile: [number, number, number][]
}
export type Telemetry = Position & {
  altitude: number
  clearance: number
  speed: number
  bearing: number
  country?: string
  auto: boolean
  paused: boolean
  outside: boolean
  /** The aircraft is pulling up by itself to clear the ground. */
  assist: boolean
  arrived: boolean
  progress: number
  stop?: number
  visited: number
  crossings: number
}
type World = {
  ground: (p: Position) => number
  country: (p: Position) => string | undefined
}

export function advance({ lon, lat }: Position, bearing: number, km: number): Position {
  const along = km / (R * RAD)
  return {
    lon: wrap(lon + (along * Math.sin(bearing * RAD)) / Math.max(0.02, Math.cos(lat * RAD))),
    lat: clamp(lat + along * Math.cos(bearing * RAD), -84.9, 84.9),
  }
}
const ease = (rate: number, seconds: number) => 1 - Math.exp(-rate * seconds)

/** Someone at the controls of a small aircraft. It banks to turn, never
 * hits the ground and can hand the controls to an automatic pilot. */
export class Pilot {
  readonly track?: Track
  readonly stops: Sign[]
  readonly start: Spot
  readonly ledger: Ledger = {
    km: 0,
    seconds: 0,
    highest: 0,
    lowest: Infinity,
    crossings: [],
    profile: [],
  }
  readonly visited = new Set<number>()
  portrait = false
  steady = false
  seated = false
  private world: World
  lon: number
  lat: number
  private altitude: number
  private bearing: number
  private pitch = 0
  private roll = 0
  private kmh: number
  private throttle: number
  private auto: boolean
  private paused = false
  private outside = true
  private assist = false
  private arrived = false
  private stop?: number
  private country?: string
  private sticks = new Map<string, { x: number; y: number }>()
  private look = { x: 0, y: 0, held: false }
  private chase = { bearing: 0, pitch: 0, roll: 0 }
  private entry?: { from: Seat; seconds: number }
  private at = 0
  private clock = 0
  private sinceStop = Infinity
  private sinceWhere = 0
  private sinceMark = Infinity
  private current: Telemetry
  private listeners = new Set<() => void>()

  constructor(start: Spot, world: World, track?: Track, stops: Sign[] = [], speed: number = SPEEDS.usual) {
    this.start = start
    this.world = world
    this.track = track
    this.stops = stops
    this.auto = !!track
    this.lon = start.lon
    this.lat = start.lat
    this.altitude = start.altitude ?? 0
    this.bearing = start.bearing
    this.kmh = this.throttle = speed
    if (track) this.at = track.nearest(start)
    this.chase.bearing = start.bearing
    this.current = this.read()
  }

  /** An orbit whose eye is right where the flight begins. */
  approach(): Pose {
    const ground = advance(this.start, this.start.bearing, 11.4)
    return { ...ground, range: 12, tilt: 74, bearing: this.start.bearing }
  }

  /** Take the seat. The view glides from wherever the camera was. */
  board(from?: Seat) {
    const ground = this.world.ground(this)
    const above = this.track?.at(this.at).clearance ?? 0.35
    this.altitude = Math.max(this.altitude, ground + (this.start.altitude ? MARGIN : above))
    this.seated = true
    if (from && !this.steady) this.entry = { from, seconds: 0 }
    this.report()
  }

  snapshot = () => this.current
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }

  private read(): Telemetry {
    const { lon, lat, altitude, bearing, auto, paused, outside, assist, arrived, stop, country } = this
    return {
      lon,
      lat,
      altitude,
      bearing: (bearing + 360) % 360,
      clearance: Math.max(0, altitude - this.world.ground(this)),
      speed: this.kmh,
      auto,
      paused,
      outside,
      assist,
      arrived,
      stop,
      country,
      progress: this.track ? this.at / this.track.length : 0,
      visited: this.visited.size,
      crossings: this.ledger.crossings.length,
    }
  }
  private report() {
    this.current = this.read()
    this.clock = 0
    this.listeners.forEach((f) => f())
  }

  /** Each device pushes its own stick, from -1 to 1. Right and up are positive. */
  steer(device: string, x: number, y: number) {
    if (!x && !y) this.sticks.delete(device)
    else {
      this.sticks.set(device, { x: clamp(x, -1, 1), y: clamp(y, -1, 1) })
      if (this.paused) this.pause(false)
      if (this.auto) {
        this.auto = false
        this.report()
      }
    }
  }
  release() {
    this.sticks.clear()
    this.look.held = false
  }
  /** Turn your head, in degrees. It comes back when nobody holds it. */
  glance(dx: number, dy: number) {
    this.look.held = true
    this.look.x = clamp(this.look.x + dx, -170, 170)
    this.look.y = clamp(this.look.y + dy, -55, 50)
  }
  settle() {
    this.look.held = false
  }
  accelerate(factor: number) {
    this.setSpeed(this.throttle * factor)
  }
  setSpeed(kmh: number) {
    this.throttle = clamp(kmh, SPEEDS.least, SPEEDS.most)
    this.report()
  }
  get target() {
    return this.throttle
  }
  pause = (paused = !this.paused) => {
    this.paused = paused
    this.report()
  }
  handOver = (auto = !this.auto) => {
    if (!this.track) return
    this.auto = auto
    if (auto) {
      this.sticks.clear()
      this.paused = false
      if (this.arrived) this.arrived = false
      this.at = this.track.nearest(this)
      // At the end of the line there is nothing left to follow.
      if (this.at > this.track.length - 0.6) this.restart()
    }
    this.report()
  }
  restart = () => {
    const { start } = this
    this.at = this.track?.nearest(start) ?? 0
    if (this.track && this.at > this.track.length - 1) this.at = 0
    const p = this.track?.at(this.at) ?? start
    this.lon = p.lon
    this.lat = p.lat
    this.bearing = this.track?.bearing(this.at) ?? start.bearing
    this.altitude = this.world.ground(this) + (this.track?.at(this.at).clearance ?? 0.35)
    this.pitch = this.roll = 0
    this.chase = { bearing: this.bearing, pitch: 0, roll: 0 }
    this.arrived = this.paused = false
    this.auto = !!this.track
    this.stop = undefined
    this.sinceStop = Infinity
    this.visited.clear()
    Object.assign(this.ledger, {
      km: 0,
      seconds: 0,
      highest: 0,
      lowest: Infinity,
      crossings: [],
      profile: [],
    })
    this.report()
  }
  swapView = () => {
    this.outside = !this.outside
    this.report()
  }

  // The slope that clears every sample of ground ahead, plus how far the
  // aircraft may come down again without having to climb straight after.
  private slope(path: (km: number) => Position & { clearance?: number }, reach: number) {
    let rise = -Infinity,
      fall = -Infinity
    for (let i = 0; i <= 14; i++) {
      const d = (reach * i) / 14
      const p = path(d)
      const need = this.world.ground(p) + (p.clearance ?? MARGIN * 1.35) - this.altitude
      rise = Math.max(rise, need / Math.max(0.16, d))
      fall = Math.max(fall, need - Math.max(0, d - reach * 0.45) * 0.3)
    }
    return { rise, fall: fall / (reach * 0.55) }
  }

  tick(dt: number) {
    const s = Math.min(dt, 170) / 1000
    if (!this.look.held) {
      this.look.x *= 1 - ease(2.6, s)
      this.look.y *= 1 - ease(2.6, s)
    }
    if (this.entry && (this.entry.seconds += s) > 2.4) this.entry = undefined
    if (this.paused) return this.look.held || Math.abs(this.look.x) + Math.abs(this.look.y) > 0.05
    let x = 0,
      y = 0
    for (const stick of this.sticks.values()) {
      x += stick.x
      y += stick.y
    }
    let roll = clamp(x, -1, 1) * BANK,
      pitch = clamp(y, -1, 1) * CLIMB
    const kms = this.kmh / 3600
    const { track } = this
    if (this.auto && track) {
      this.at = track.nearest(this, this.at - 0.2, this.at + Math.max(0.8, kms * s * 3))
      const ahead = Math.max(0.24, kms * 1.7)
      const drift = wrap(heading(this, track.at(this.at + ahead)) - this.bearing)
      roll = clamp(drift * 2.1, -BANK, BANK)
      const { rise, fall } = this.slope((d) => track.at(this.at + d), Math.max(1.1, kms * 9))
      pitch = clamp(Math.atan(Math.max(rise, fall)) / RAD, -26, 44)
      if (this.at >= track.length - 0.25) {
        this.auto = false
        this.arrived = true
      }
    }
    this.assist = false
    if (!this.auto) {
      // Look along the curve being flown, not straight ahead, so a turn
      // away from a wall is not mistaken for flying into it.
      const rate = (this.roll / BANK) * TURN
      const { rise } = this.slope(
        (d) => advance(this, this.bearing + (rate * d) / kms / 2, d),
        Math.max(0.5, kms * 5),
      )
      const needed = clamp(Math.atan(rise) / RAD, -90, 62)
      if (needed > pitch) {
        this.assist = needed > 4 && needed > pitch + 3
        pitch = needed
      }
      if (this.altitude > CEILING - 0.6) pitch = Math.min(pitch, (CEILING - this.altitude) * 40)
    }
    this.roll += (roll - this.roll) * ease(3, s)
    this.pitch += (pitch - this.pitch) * ease(pitch > this.pitch ? 3.6 : 2, s)
    this.bearing = wrap(this.bearing + (this.roll / BANK) * TURN * s)
    const wish = this.throttle * (1 - 0.22 * Math.sin(this.pitch * RAD))
    this.kmh += (wish - this.kmh) * ease(0.9, s)
    const run = (this.kmh / 3600) * s
    const next = advance(this, this.bearing, run * Math.cos(this.pitch * RAD))
    this.lon = next.lon
    this.lat = next.lat
    this.altitude += run * Math.sin(this.pitch * RAD)
    // Finer relief can arrive under a low pass. Rise quickly, not in a jump,
    // unless the ground is already at the wheels.
    const ground = this.world.ground(this)
    const least = ground + MARGIN
    if (this.altitude < least) {
      this.altitude += (least - this.altitude) * ease(7, s)
      this.altitude = Math.max(this.altitude, ground + 0.02)
    }
    this.altitude = Math.min(this.altitude, CEILING)
    this.follow(s)
    this.record(run, s, ground)
    this.clock += s
    if (this.clock > 0.1) this.report()
    return true
  }

  private follow(s: number) {
    const c = this.chase
    c.bearing = wrap(c.bearing + wrap(this.bearing - c.bearing) * ease(3.4, s))
    c.pitch += (this.pitch - c.pitch) * ease(2.8, s)
    c.roll += (this.roll - c.roll) * ease(4, s)
  }

  private record(run: number, s: number, ground: number) {
    const { ledger } = this
    ledger.km += run
    ledger.seconds += s
    ledger.highest = Math.max(ledger.highest, this.altitude)
    ledger.lowest = Math.min(ledger.lowest, this.altitude - ground)
    this.sinceMark += s
    if (this.sinceMark > 0.5) {
      this.sinceMark = 0
      ledger.profile.push([ledger.km, this.altitude, ground])
      // Keep every other sample once a long flight fills the sheet.
      if (ledger.profile.length > 900) ledger.profile = ledger.profile.filter((_, i) => i % 2 === 0)
    }
    this.sinceWhere += s
    if (this.sinceWhere > 0.3) {
      this.sinceWhere = 0
      const code = this.world.country(this)
      if (code && code !== this.country) {
        if (this.country) ledger.crossings.push({ km: ledger.km, from: this.country, to: code })
        this.country = code
      }
    }
    this.sinceStop += s
    if (this.sinceStop < DWELL) return
    let best = NOTICE,
      index: number | undefined
    this.stops.forEach((stop, i) => {
      const d = apart(this, stop)
      // A place not yet told comes before going back to an earlier one.
      if (i === this.stop || this.visited.has(i) || d >= best) return
      best = d
      index = i
    })
    if (index === undefined) return
    this.stop = index
    this.visited.add(index)
    this.sinceStop = 0
  }

  craft(): Craft | undefined {
    if (!this.outside || !this.seated) return
    const { lon, lat, altitude, bearing, pitch, roll } = this
    return { lon, lat, altitude, bearing, pitch, roll }
  }

  /** Where the camera goes, in the cockpit or behind the tail. */
  seat = (): Seat => {
    const { chase: c, look, outside } = this
    const fov = this.portrait ? 70 : 56
    const bearing = wrap((outside ? c.bearing : this.bearing) + look.x)
    const lean = this.steady ? 0 : outside ? c.roll * 0.3 : this.roll * 0.85
    const seat: Seat = {
      lon: this.lon,
      lat: this.lat,
      altitude: this.altitude,
      bearing,
      pitch: clamp((outside ? c.pitch * 0.75 - 10 : this.pitch - 2) + look.y, -85, 80),
      roll: lean * Math.cos(look.x * RAD),
      fov,
    }
    if (outside) {
      const tail = 0.036,
        slant = clamp(c.pitch * 0.75 + look.y, -80, 70) * RAD
      const p = advance(this, bearing, -tail * Math.cos(slant))
      seat.lon = p.lon
      seat.lat = p.lat
      const up = 0.0115 - tail * Math.sin(slant)
      seat.altitude = Math.max(this.altitude + up, this.world.ground(p) + 0.012)
    }
    if (!this.entry) return seat
    const { from, seconds } = this.entry
    const f = smooth(0, 2.4, seconds)
    return {
      lon: wrap(from.lon + wrap(seat.lon - from.lon) * f),
      lat: mix(from.lat, seat.lat, f),
      altitude: mix(from.altitude, seat.altitude, f),
      bearing: wrap(from.bearing + wrap(seat.bearing - from.bearing) * f),
      pitch: mix(from.pitch, seat.pitch, f),
      roll: mix(from.roll, seat.roll, f),
      fov: mix(from.fov, seat.fov, f),
    }
  }

  /** The same stretch of ground seen from an orbit, to leave the seat. */
  pose(): Pose {
    return {
      ...advance(this, this.bearing, REACH * 0.55),
      range: REACH,
      tilt: 68,
      bearing: this.bearing,
    }
  }

  /** The path still to fly, for the marks that guide a manual pilot. */
  guide(): (Position & { altitude: number })[] {
    const { track } = this
    if (!track || this.auto || this.arrived) return []
    const from = track.nearest(this, this.at - 1, this.at + 3)
    this.at = from
    return Array.from({ length: 9 }, (_, i) => track.at(from + 0.55 * (i + 1)))
      .filter((_, i) => from + 0.55 * (i + 1) < track.length)
      .map(({ lon, lat, clearance }) => ({
        lon,
        lat,
        altitude: this.world.ground({ lon, lat }) + clearance * 0.8,
      }))
  }

  /** Latitude, longitude, metres and heading, to share this very spot. */
  spot() {
    return [
      this.lat.toFixed(5),
      this.lon.toFixed(5),
      Math.round(this.altitude * 1000),
      Math.round((this.bearing + 360) % 360),
    ].join(",")
  }
}

/** The seat that an orbiting camera already occupies. */
export function seatOf(eye: [number, number, number], pose: Pose, fov: number, prominence: number): Seat {
  return {
    ...geographic(...eye),
    altitude: (Math.hypot(...eye) - R) / reliefScale(pose.range, prominence),
    bearing: pose.bearing,
    pitch: pose.tilt - 90,
    roll: 0,
    fov,
  }
}

export function readSpot(text?: string): Spot | undefined {
  const v = text?.split(",").map(Number)
  if (v?.length !== 4 || !v.every(Number.isFinite) || Math.abs(v[0]) > 84 || Math.abs(v[1]) > 180) return
  return { lat: v[0], lon: v[1], altitude: clamp(v[2] / 1000, 0.05, CEILING), bearing: wrap(v[3]) }
}
