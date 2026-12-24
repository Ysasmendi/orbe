import {
  Body,
  Equator,
  GeoVector,
  Illumination,
  MakeTime,
  MoonPhase,
  NextGlobalSolarEclipse,
  Observer,
  RotateVector,
  Rotation_EQJ_EQD,
  SearchGlobalSolarEclipse,
  SearchLocalSolarEclipse,
  SearchRiseSet,
  Seasons,
  SiderealTime,
} from "astronomy-engine"
import type { AstroTime } from "astronomy-engine"
import { RAD, geographic, wrap } from "../geo.ts"
import type { Point, Position, Vector } from "../geo.ts"
import type { Heavens } from "./heavens.ts"

const AU = 149597870.7
// WGS 84. The central line of an eclipse is found on the real ellipsoid.
const EQUATOR_KM = 6378.137
const FLATTENING = 1 / 298.257223563

export type Eclipse = {
  kind: "total" | "annular" | "partial"
  peak: number
  /** The place where the axis of the shadow passes closest to the centre. */
  place?: Position
}

/** Position in kilometres on axes that turn with the Earth. */
function fixed(body: Body, time: AstroTime): Vector {
  // The sun is displaced by the 8 minutes that its light takes to arrive.
  const { x, y, z } = RotateVector(Rotation_EQJ_EQD(time), GeoVector(body, time, body === Body.Sun))
  const angle = Math.atan2(y, x) - SiderealTime(time) * 15 * RAD
  const flat = Math.hypot(x, y) * AU
  return [flat * Math.sin(angle), z * AU, flat * Math.cos(angle)]
}

export function heavensAt(ms: number): Heavens {
  const time = MakeTime(new Date(ms))
  const sun = fixed(Body.Sun, time)
  const length = Math.hypot(...sun)
  return {
    sun: [sun[0] / length, sun[1] / length, sun[2] / length],
    moon: fixed(Body.Moon, time),
    aries: wrap(-SiderealTime(time) * 15),
  }
}

export function moonAt(ms: number) {
  const date = new Date(ms)
  return { share: Illumination(Body.Moon, date).phase_fraction, angle: MoonPhase(date) }
}

/** The four turning points of the year. */
export function seasonsOf(year: number) {
  const { mar_equinox, jun_solstice, sep_equinox, dec_solstice } = Seasons(year)
  return [mar_equinox, jun_solstice, sep_equinox, dec_solstice].map(({ date }) => date.getTime())
}

/** The next total and annular eclipses. Partial ones cast no central shadow. */
export function centralEclipses(from: number, count: number): Eclipse[] {
  const list: Eclipse[] = []
  let next = SearchGlobalSolarEclipse(new Date(from))
  while (list.length < count) {
    if (next.kind !== "partial" && next.latitude !== undefined && next.longitude !== undefined)
      list.push({
        kind: next.kind === "annular" ? "annular" : "total",
        peak: next.peak.date.getTime(),
        place: { lat: next.latitude, lon: next.longitude },
      })
    next = NextGlobalSolarEclipse(next.peak)
  }
  return list
}

/** Where the axis of the Moon's shadow meets the ground at an instant. */
export function shadowCentre(ms: number): Position | undefined {
  const time = MakeTime(new Date(ms))
  const sun = fixed(Body.Sun, time),
    moon = fixed(Body.Moon, time)
  // Stretch the polar axis to turn the ellipsoid into a sphere.
  const stretch = 1 / (1 - FLATTENING)
  const from: Vector = [moon[0], moon[1] * stretch, moon[2]]
  const way: Vector = [moon[0] - sun[0], (moon[1] - sun[1]) * stretch, moon[2] - sun[2]]
  const length = Math.hypot(...way)
  const d = way.map((v) => v / length)
  const b = from[0] * d[0] + from[1] * d[1] + from[2] * d[2]
  const gap = b * b - (from[0] ** 2 + from[1] ** 2 + from[2] ** 2) + EQUATOR_KM ** 2
  if (gap < 0) return
  const k = -b - Math.sqrt(gap)
  const [x, y, z] = from.map((v, i) => v + k * d[i])
  // On the stretched sphere, geodetic latitude has a tangent 1/(1-f) larger.
  return geographic(x, y * stretch, z)
}

/** The central line of an eclipse, every two minutes. */
export function centralLine(peak: number): Point[] {
  const line: Point[] = []
  for (let minute = -240; minute <= 240; minute += 2) {
    const place = shadowCentre(peak + minute * 60000)
    if (place) line.push([place.lon, place.lat])
  }
  return line
}

export type LocalDay = { rise?: number; set?: number; high: boolean }

/** Sunrise and sunset around local noon. */
export function dayAt({ lat, lon }: Position, ms: number): LocalDay {
  const observer = new Observer(lat, lon, 0)
  // Start at the local solar midnight before the requested instant.
  const solar = ms + lon * 240000
  const midnight = Math.floor(solar / 86400000) * 86400000 - lon * 240000
  const rise = SearchRiseSet(Body.Sun, observer, 1, new Date(midnight), 1)?.date.getTime()
  const set = SearchRiseSet(Body.Sun, observer, -1, new Date(midnight), 1)?.date.getTime()
  const noon = MakeTime(new Date(midnight + 43200000))
  const { dec } = Equator(Body.Sun, noon, observer, true, true)
  return { rise, set, high: Math.abs(lat - dec) < 90 }
}

/** How much of the sun is covered at a place during one eclipse. */
export function eclipseAt({ lat, lon }: Position, peak: number) {
  const {
    kind,
    obscuration,
    peak: middle,
  } = SearchLocalSolarEclipse(new Date(peak - 6 * 3600000), new Observer(lat, lon, 0))
  if (Math.abs(middle.time.date.getTime() - peak) > 5 * 3600000 || middle.altitude < -0.3) return
  return {
    kind: kind as string,
    share: obscuration,
    time: middle.time.date.getTime(),
    altitude: middle.altitude,
  }
}
