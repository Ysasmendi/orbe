import type { Point } from "../geo.ts"
import { RAD, R, wrap } from "../geo.ts"

/** The curve along which the name of a territory is written. */
export type Spine = { points: Point[]; length: number; width: number }

/** An equal-area map around a place, in km. */
function plane(lon0: number, lat0: number) {
  const s0 = Math.sin(lat0 * RAD),
    c0 = Math.cos(lat0 * RAD)
  return {
    to([lon, lat]: Point): Point {
      const d = wrap(lon - lon0) * RAD,
        s = Math.sin(lat * RAD),
        c = Math.cos(lat * RAD)
      const k = R * Math.sqrt(2 / Math.max(0.02, 1 + s0 * s + c0 * c * Math.cos(d)))
      return [k * c * Math.sin(d), k * (c0 * s - s0 * c * Math.cos(d))]
    },
    from([x, y]: Point): Point {
      const rho = Math.hypot(x, y)
      if (rho < 1e-6) return [lon0, lat0]
      const c = 2 * Math.asin(Math.min(1, rho / (2 * R)))
      const lat = Math.asin(Math.cos(c) * s0 + (y * Math.sin(c) * c0) / rho) / RAD
      const lon = Math.atan2(x * Math.sin(c), rho * c0 * Math.cos(c) - y * s0 * Math.sin(c)) / RAD
      return [wrap(lon0 + lon), lat]
    },
  }
}

const SLICES = 48
/** Cut the shape across its longest direction and follow the middle of the
 * cuts with a gentle curve. */
export function spine(rings: Point[][], lon0: number, lat0: number): Spine | undefined {
  const flat = plane(lon0, lat0)
  const shape = rings.map((ring) => ring.map(flat.to))
  let area = 0,
    mx = 0,
    my = 0,
    xx = 0,
    yy = 0,
    xy = 0
  for (const ring of shape.slice(0, 1))
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x0, y0] = ring[j],
        [x1, y1] = ring[i]
      const f = x0 * y1 - x1 * y0
      area += f / 2
      mx += ((x0 + x1) * f) / 6
      my += ((y0 + y1) * f) / 6
      xx += ((x0 * x0 + x0 * x1 + x1 * x1) * f) / 12
      yy += ((y0 * y0 + y0 * y1 + y1 * y1) * f) / 12
      xy += ((x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * f) / 24
    }
  if (Math.abs(area) < 1) return undefined
  mx /= area
  my /= area
  let angle = 0.5 * Math.atan2(2 * (xy / area - mx * my), xx / area - mx * mx - (yy / area - my * my))
  // Round shapes and very steep ones read better closer to the horizontal.
  const long = Math.hypot(2 * (xy / area - mx * my), xx / area - mx * mx - (yy / area - my * my))
  const total = xx / area - mx * mx + yy / area - my * my
  if (long / total < 0.22) angle *= long / total / 0.22
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  const turned = shape.map((ring) =>
    ring.map(([x, y]): Point => [(x - mx) * cos + (y - my) * sin, -(x - mx) * sin + (y - my) * cos]),
  )
  let low = Infinity,
    high = -Infinity
  for (const [x] of turned[0]) {
    low = Math.min(low, x)
    high = Math.max(high, x)
  }
  const cuts: { x: number; middle: number; width: number }[] = []
  for (let n = 0; n < SLICES; n++) {
    const x = low + ((n + 0.5) / SLICES) * (high - low)
    const hits: number[] = []
    for (const ring of turned)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[j],
          [bx, by] = ring[i]
        if (ax > x !== bx > x) hits.push(ay + ((x - ax) / (bx - ax)) * (by - ay))
      }
    hits.sort((a, b) => a - b)
    let width = 0,
      middle = 0
    for (let i = 0; i + 1 < hits.length; i += 2)
      if (hits[i + 1] - hits[i] > width) {
        width = hits[i + 1] - hits[i]
        middle = (hits[i] + hits[i + 1]) / 2
      }
    cuts.push({ x, middle, width })
  }
  // The best stretch is long and wide at the same time.
  let best = 0,
    from = 0,
    to = 0
  for (let a = 0; a < SLICES; a++) {
    let least = Infinity
    for (let b = a; b < SLICES; b++) {
      least = Math.min(least, cuts[b].width)
      const score = (b - a + 1) * Math.min(least, ((b - a + 1) / SLICES) * (high - low) * 0.5) ** 0.7
      if (score > best) {
        best = score
        from = a
        to = b
      }
    }
  }
  const part = cuts.slice(from, to + 1)
  if (part.length < 3) return undefined
  const centre = (part[0].x + part.at(-1)!.x) / 2,
    half = (part.at(-1)!.x - part[0].x) / 2 || 1
  // Least squares for middle = a + b·u + c·u², with u from -1 to 1.
  let s0 = 0,
    s1 = 0,
    s2 = 0,
    s3 = 0,
    s4 = 0,
    t0 = 0,
    t1 = 0,
    t2 = 0
  for (const { x, middle, width } of part) {
    const u = (x - centre) / half
    s0 += width
    s1 += width * u
    s2 += width * u * u
    s3 += width * u ** 3
    s4 += width * u ** 4
    t0 += width * middle
    t1 += width * u * middle
    t2 += width * u * u * middle
  }
  const det = s0 * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2)
  if (!det) return undefined
  const a = (t0 * (s2 * s4 - s3 * s3) - s1 * (t1 * s4 - s3 * t2) + s2 * (t1 * s3 - s2 * t2)) / det
  const b = (s0 * (t1 * s4 - s3 * t2) - t0 * (s1 * s4 - s3 * s2) + s2 * (s1 * t2 - t1 * s2)) / det
  let c = (s0 * (s2 * t2 - t1 * s3) - s1 * (s1 * t2 - t1 * s2) + t0 * (s1 * s3 - s2 * s2)) / det
  // A gentle bow, never a hook.
  c = Math.max(-half * 0.3, Math.min(half * 0.3, c))
  // Room around the curve itself.
  const rooms = part
    .map(({ x, middle, width }) => {
      const u = (x - centre) / half
      return Math.max(0, width / 2 - Math.abs(a + b * u + c * u * u - middle)) * 2
    })
    .sort((x, y) => x - y)
  const points = Array.from({ length: 17 }, (_, n): Point => {
    const u = n / 8 - 1
    const x = centre + half * u,
      y = a + b * u + c * u * u
    return flat.from([mx + x * cos - y * sin, my + x * sin + y * cos])
  })
  if (points[0][0] !== points[16][0] && wrap(points[16][0] - points[0][0]) < 0) points.reverse()
  return { points, length: half * 2, width: rooms[Math.floor(rooms.length * 0.25)] }
}
