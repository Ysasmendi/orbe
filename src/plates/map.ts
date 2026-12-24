import { clamp, RAD, wrap } from "../geo.ts"
import type { Point } from "../geo.ts"
import type { Mark, Plate, Side } from "./model.ts"

export type Box = { x: number; y: number; w: number; h: number }
export type Shape = Plate["view"]["shape"]

const A = [1.340264, -0.081106, 0.000893, 0.003796],
  M = Math.sqrt(3) / 2

/** Both projections keep x proportional to nothing but the longitude and a
 * factor of the latitude, so a shape that crosses the edge of the map can be
 * drawn again one turn away. The world uses Equal Earth, which keeps areas
 * honest. A region uses Mercator, which keeps its shapes. */
export function plane(shape: Shape, lon: number, lat: number): Point {
  if (shape === "region") {
    const s = Math.sin(clamp(lat, -84, 84) * RAD)
    return [lon * RAD, -Math.log((1 + s) / (1 - s)) / 2]
  }
  const t = Math.asin(M * Math.sin(lat * RAD)),
    t2 = t * t,
    t6 = t2 * t2 * t2
  const slope = A[0] + 3 * A[1] * t2 + t6 * (7 * A[2] + 9 * A[3] * t2)
  return [(lon * RAD * Math.cos(t)) / (M * slope), -t * (A[0] + A[1] * t2 + t6 * (A[2] + A[3] * t2))]
}

/** Inverse of the row, enough to colour a raster line by line. */
export function latitudeAt(shape: Shape, y: number) {
  if (shape === "region") return (2 * Math.atan(Math.exp(-y)) - Math.PI / 2) / RAD
  let low = -90,
    high = 90
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2
    if (plane(shape, 0, mid)[1] > y) low = mid
    else high = mid
  }
  return (low + high) / 2
}

export type Frame = { scale: number; x: number; y: number; middle: number; shape: Shape }

/** Fit the view of a plate in a box. The rest of the box shows more map. */
export function fit({ view }: Pick<Plate, "view">, box: Box): Frame {
  const { shape, west, east, south, north } = view
  const middle = (west + east) / 2
  const top = plane(shape, 0, north)[1],
    bottom = plane(shape, 0, south)[1]
  // The widest row decides, which is the one closest to the equator.
  const row = south < 0 && north > 0 ? 0 : Math.abs(south) < Math.abs(north) ? south : north
  const half = plane(shape, (east - west) / 2, row)[0]
  const scale = Math.min(box.w / (2 * half), box.h / (bottom - top))
  return { scale, middle, shape, x: box.x + box.w / 2, y: box.y + box.h / 2 - ((top + bottom) / 2) * scale }
}

export function place(frame: Frame, lon: number, lat: number) {
  const [x, y] = plane(frame.shape, wrap(lon - frame.middle), lat)
  return { x: frame.x + x * frame.scale, y: frame.y + y * frame.scale }
}

/** Follow a line without jumping at the antimeridian. */
export function unroll(points: Point[], middle: number): Point[] {
  const result: Point[] = []
  let last = 0
  for (const [i, [lon, lat]] of points.entries()) {
    last = i ? last + wrap(lon - middle - last) : wrap(lon - middle)
    result.push([last, lat])
  }
  return result
}

export type Label = {
  mark: Mark
  x: number
  y: number
  /** Where the text starts and how it is aligned. */
  align: "left" | "right" | "center"
  tx: number
  ty: number
  box: Box
  leader: boolean
  /** Without room for the second line only the name is printed. */
  brief: boolean
}

export const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

const sides: Side[] = ["e", "w", "se", "sw", "ne", "nw", "s", "n"]
const turn: Record<Side, [number, number]> = {
  e: [1, 0],
  w: [-1, 0],
  n: [0, -1],
  s: [0, 1],
  ne: [0.72, -0.72],
  nw: [-0.72, -0.72],
  se: [0.72, 0.72],
  sw: [-0.72, 0.72],
}

export type Spot = { mark: Mark; x: number; y: number; r: number; wide: number; brief: number }

/** Put every name next to its mark without covering another one. Marks come
 * in order of importance. One that finds no room keeps its circle and loses
 * the text, which happens on phones until the reader zooms in. */
export function arrange(
  spots: Spot[],
  bounds: Box,
  size: number,
  blocked: Box[] = [],
  avoid: { x: number; y: number }[] = [],
): Label[] {
  const done: Label[] = []
  const rings = spots.map(({ x, y, r }) => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }))
  const tall = size * 2.35,
    short = size * 1.25
  for (const [i, { mark, x, y, r, wide, brief }] of spots.entries()) {
    if (x < bounds.x || y < bounds.y || x > bounds.x + bounds.w || y > bounds.y + bounds.h) continue
    let best: Label | undefined,
      cost = Infinity
    const order = mark.side ? [mark.side, ...sides.filter((s) => s !== mark.side)] : sides
    for (const small of [false, true]) {
      const w = small ? brief : wide,
        h = small ? short : tall
      for (const [reach, away] of [size * 0.6, size * 2.2, size * 4].entries())
        for (const [rank, side] of order.entries()) {
          const [dx, dy] = turn[side]
          const align = dx > 0 ? "left" : dx < 0 ? "right" : "center"
          const ax = x + dx * (r + away),
            ay = y + dy * (r + away)
          const box = {
            x: align === "left" ? ax : align === "right" ? ax - w : ax - w / 2,
            y: dy > 0.9 ? ay : dy < -0.9 ? ay - h : ay - h / 2,
            w,
            h,
          }
          const pad = size * 0.3
          const outer = { x: box.x - pad, y: box.y - pad, w: w + 2 * pad, h: h + 2 * pad }
          if (
            outer.x < bounds.x ||
            outer.y < bounds.y ||
            outer.x + outer.w > bounds.x + bounds.w ||
            outer.y + outer.h > bounds.y + bounds.h ||
            blocked.some((b) => overlap(outer, b)) ||
            done.some((l) => overlap(outer, l.box))
          )
            continue
          // Crossing the rim of a wide circle is legible. Covering the
          // centre of another mark is not.
          let covered = 0
          for (const [j, ring] of rings.entries()) {
            if (j === i) continue
            const { x: u, y: v } = spots[j]
            if (overlap(outer, { x: u - size * 0.4, y: v - size * 0.4, w: size * 0.8, h: size * 0.8 }))
              covered += 60
            covered += (8 * overlap(box, ring)) / (w * h)
          }
          // Nor should the text hide the line it talks about.
          let hidden = 0
          for (const p of avoid)
            if (p.x > box.x && p.x < box.x + w && p.y > box.y && p.y < box.y + h) hidden++
          covered += Math.min(9, hidden * 1.5)
          const total = covered + rank + reach * 5 + (small ? 30 : 0)
          if (total >= cost || covered >= 60) continue
          cost = total
          best = {
            mark,
            x,
            y,
            align,
            box,
            tx: ax,
            ty: box.y,
            leader: reach > 0,
            brief: small,
          }
        }
    }
    if (best) done.push(best)
  }
  return done
}
