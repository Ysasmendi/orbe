import { t } from "./i18n.ts"

/** Angles are in degrees outside of the projection. World distances are km. */
export const RAD = Math.PI / 180
export const R = 6371.0088
export const HOME = { lon: 18, lat: 24 }
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (lo: number, hi: number, value: number) => {
  const x = clamp((value - lo) / (hi - lo), 0, 1)
  return x * x * (3 - 2 * x)
}
export const wrap = (n: number) => n - 360 * Math.floor((n + 180) / 360)
export type Position = { lon: number; lat: number }
export type Place = Position & { span: number }
export type Point = [number, number]
export type Vector = [number, number, number]

export function unit(lon: number, lat: number): Vector {
  const phi = RAD * lat,
    lam = RAD * lon
  return [Math.sin(lam) * Math.cos(phi), Math.sin(phi), Math.cos(lam) * Math.cos(phi)]
}

export function geographic(x: number, y: number, z: number): Position {
  return { lon: Math.atan2(x, z) / RAD, lat: Math.atan2(y, Math.hypot(x, z)) / RAD }
}

export function angular(a: Position, b: Position) {
  const lat = ((a.lat - b.lat) * RAD) / 2
  const lon = ((a.lon - b.lon) * RAD) / 2
  const hav = Math.sin(lat) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(lon) ** 2
  return 2 * Math.asin(Math.sqrt(clamp(hav, 0, 1)))
}

// Approximate point-to-polyline distance for the local suggestions list.
// A line of latitude or longitude may have its nearest vertices hundreds
// of kilometres from the requested landscape.
export function distanceToPath(place: Position, points: Point[]) {
  const scale = Math.cos(place.lat * RAD)
  let best = Infinity,
    x = 0,
    y = 0
  for (let i = 0; i < points.length; i++) {
    const [lon, lat] = points[i]
    const u = wrap(lon - place.lon) * scale,
      v = lat - place.lat
    const dx = u - x,
      dy = v - y
    const t =
      i === 0 || Math.abs(dx) > 180 * scale ? 1 : clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1)
    best = Math.min(best, (x + t * dx) ** 2 + (y + t * dy) ** 2)
    x = u
    y = v
  }
  return Math.sqrt(best) * RAD * R
}

export function arc(a: Position, b: Position, t: number): Position {
  const angle = angular(a, b)
  if (angle < 0.0001 || angle > Math.PI - 0.0001) {
    return { lon: wrap(a.lon + wrap(b.lon - a.lon) * t), lat: mix(a.lat, b.lat, t) }
  }
  const u = unit(a.lon, a.lat),
    v = unit(b.lon, b.lat)
  const f = Math.sin((1 - t) * angle),
    g = Math.sin(t * angle)
  return geographic(f * u[0] + g * v[0], f * u[1] + g * v[1], f * u[2] + g * v[2])
}

export function toWorld({ lon, lat }: Position) {
  return {
    x: (wrap(lon) + 180) / 360,
    y: (1 - Math.asinh(Math.tan(clamp(lat, -85.05112878, 85.05112878) * RAD)) / Math.PI) / 2,
  }
}

export function fromWorld(x: number, y: number): Position {
  return { lon: x * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD }
}

const west = t("O", "W")
export function coordinate(value: number, axis: "lat" | "lon") {
  const symbol = axis === "lat" ? (value < 0 ? "S" : "N") : value < 0 ? west : "E"
  return Math.abs(value).toFixed(2) + "° " + symbol
}

export function decode(line: string): Point[] {
  const result: Point[] = []
  let index = 0,
    lon = 0,
    lat = 0
  function delta() {
    let value = 0,
      shift = 0,
      bits
    do {
      if (index === line.length || shift > 30) throw new Error("Geometría incompleta")
      bits = line.charCodeAt(index++) - 63
      value |= (bits & 31) << shift
      shift += 5
    } while (bits >= 32)
    return value & 1 ? ~(value >> 1) : value >> 1
  }
  while (index < line.length) {
    lon += delta()
    lat += delta()
    result.push([lon / 100000, lat / 100000])
  }
  return result
}

export function framePaths(paths: Point[][]): Place {
  let left = Infinity,
    right = -Infinity,
    top = -Infinity,
    bottom = Infinity
  const origin = paths[0][0][0]
  for (const path of paths)
    for (const [lng, lat] of path) {
      const lon = origin + wrap(lng - origin)
      left = Math.min(lon, left)
      right = Math.max(lon, right)
      top = Math.max(lat, top)
      bottom = Math.min(lat, bottom)
    }
  const lat = (bottom + top) / 2
  const span = Math.max(9, 111.2 * Math.max((right - left) * Math.cos(lat * RAD), top - bottom))
  return { lon: wrap((left + right) / 2), lat, span }
}

export function contains(points: Point[], lon: number, lat: number) {
  let yes = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [x, y] = points[i],
      [u, v] = points[j]
    if (y > lat !== v > lat && lon < ((u - x) * (lat - y)) / (v - y) + x) yes = !yes
  }
  return yes
}
