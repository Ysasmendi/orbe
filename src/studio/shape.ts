import { angular, arc, clamp, framePaths, R, RAD, wrap } from "../geo.ts"
import type { Place, Point, Position } from "../geo.ts"
import { FOV, MAX_TILT, Projection } from "../globe/camera.ts"
import type { Pose, Viewport } from "../globe/camera.ts"
import { visibleMarks } from "./format.ts"
import type { Mark, Tale, View } from "./format.ts"

export const place = ([lon, lat]: Point): Position => ({ lon, lat })

/** Join the points by the shortest way over the globe, as a ship or a plane
 * would. Straight lines between far places would follow the parallels. */
const curves = new WeakMap<Point[], Point[]>()
export function curve(points: Point[], closed = false) {
  const known = curves.get(points)
  if (known) return known
  const line: Point[] = [points[0]]
  const corners = closed ? [...points, points[0]] : points
  for (let i = 1; i < corners.length; i++) {
    const a = place(corners[i - 1]),
      b = place(corners[i])
    const steps = Math.max(1, Math.ceil(angular(a, b) / RAD / 0.7))
    for (let j = 1; j < steps; j++) {
      const p = arc(a, b, j / steps)
      line.push([p.lon, p.lat])
    }
    line.push(corners[i])
  }
  curves.set(points, line)
  return line
}

/** The first part of a line, for drawing it little by little. */
export function start(line: Point[], share: number): Point[] {
  if (share >= 1) return line
  const steps = [0]
  for (let i = 1; i < line.length; i++) steps.push(steps[i - 1] + angular(place(line[i - 1]), place(line[i])))
  const goal = steps[steps.length - 1] * Math.max(0, share)
  const i = steps.findIndex((s) => s > goal)
  if (i < 1) return line.slice(0, 1)
  const p = arc(place(line[i - 1]), place(line[i]), (goal - steps[i - 1]) / (steps[i] - steps[i - 1]))
  return [...line.slice(0, i), [p.lon, p.lat]]
}

/** Drop the points of a drawing that no one could notice at this scale. */
export function simplify(points: Point[], km: number): Point[] {
  if (points.length < 3) return points
  const tolerance = km / (R * RAD)
  const scale = Math.cos(points[0][1] * RAD)
  const keep = new Set([0, points.length - 1])
  const pending: [number, number][] = [[0, points.length - 1]]
  while (pending.length) {
    const [a, b] = pending.pop()!
    const [x, y] = points[a]
    const dx = wrap(points[b][0] - x) * scale,
      dy = points[b][1] - y
    let far = tolerance,
      at = 0
    for (let i = a + 1; i < b; i++) {
      const u = wrap(points[i][0] - x) * scale,
        v = points[i][1] - y
      const t = clamp((u * dx + v * dy) / (dx * dx + dy * dy || 1), 0, 1)
      const d = Math.hypot(u - t * dx, v - t * dy)
      if (d > far) {
        far = d
        at = i
      }
    }
    if (at) {
      keep.add(at)
      pending.push([a, at], [at, b])
    }
  }
  return points.filter((_, i) => keep.has(i))
}

/** Round to what a pixel can tell apart. It also makes links shorter. */
export function tidy([lon, lat]: Point, kmPerPixel: number): Point {
  const digits = clamp(Math.ceil(-Math.log10((kmPerPixel * 0.4) / 111)), 2, 5)
  return [Number(wrap(lon).toFixed(digits)), Number(lat.toFixed(digits))]
}

/** Where to write the name of a mark. */
export function middle(mark: Mark): Point {
  if (mark.points.length === 1) return mark.points[0]
  if (mark.kind === "area") {
    const { lon, lat } = framePaths([mark.points])
    return [lon, lat]
  }
  const line = start(curve(mark.points), 0.5)
  return line[line.length - 1]
}

const focalOf = (height: number) => height / 2 / Math.tan((FOV * RAD) / 2)

export function viewOf(pose: Pose, height: number, area: { width: number; height: number }): View {
  const { lat, lon, tilt, bearing, range } = pose
  return {
    lat,
    lon,
    tilt,
    bearing,
    km: (range * area.height) / focalOf(height),
    shape: area.width / area.height,
  }
}

/** The camera that shows a scene in another window. A wide view made on a
 * computer would leave a tiny globe on a phone, so only the part that holds
 * the marks has to fit. */
export function poseFor(tale: Tale, index: number, height: number, area: Viewport): Pose {
  const { lat, lon, tilt, bearing, km, shape } = tale.scenes[index].view
  // Repeat the author's view at a fixed size to see where the marks were.
  const H = 1000,
    W = H * shape
  const range = (km * focalOf(H)) / H
  const view = new Projection()
  view.update({ lat, lon, tilt, bearing, range }, W, H, 0, 0, 0)
  let half = Math.min(W / 2, H * 0.36)
  for (const { mark, own } of visibleMarks(tale, index)) {
    if (!own) continue
    for (const [x, y] of mark.points) {
      const p = view.project(x, y)
      const off = Math.abs(p.x - W / 2)
      if (p.visible && off < W / 2 && p.y > 0 && p.y < H) half = Math.max(half, Math.min(W / 2, off + 70))
    }
  }
  const focal = focalOf(height)
  const wide = ((2 * half) / H) * km
  return {
    lat,
    lon,
    bearing,
    tilt: clamp(tilt, 0, MAX_TILT),
    range: focal * Math.max(km / area.height, wide / area.width),
  }
}

/** A view that holds all the given points, in the shape of the map. */
export function viewAround(points: Point[], shape: number, least = 320): View {
  const { lon, lat, span } = framePaths([points])
  const wide = Math.max(least, span) * 1.55
  return { lat, lon, tilt: 0, bearing: 0, km: Math.min(15000, shape < 1 ? wide / shape : wide), shape }
}
export type { Place }
