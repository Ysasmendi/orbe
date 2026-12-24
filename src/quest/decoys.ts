import { mix, R, RAD, wrap } from "../geo.ts"
import type { Point } from "../geo.ts"
import { resample } from "../trace.ts"
import type { Route } from "../trace.ts"
import { chance, hash, shuffled } from "./rounds.ts"

const COUNT = 260
/** Two invented lines beside the real one. They borrow its small bends, so
 * that only the ground gives the answer away. */
export function threeLines(route: Route, variant: number) {
  const next = chance(hash(route.border.pair + ":" + variant))
  const real = resample(route.points, COUNT)
  const [lon0] = real[0]
  const k = Math.max(0.05, Math.cos(route.frame.lat * RAD))
  const flat = real.map(([lon, lat]) => [wrap(lon - lon0) * k, lat])
  // Broad shape and small bends of the real line, separately.
  const reach = 9
  const broad = flat.map((_, i) => {
    let x = 0,
      y = 0,
      n = 0
    const r = Math.min(reach, i, COUNT - 1 - i)
    for (let j = i - r; j <= i + r; j++) {
      x += flat[j][0]
      y += flat[j][1]
      n++
    }
    return [x / n, y / n]
  })
  const [ax, ay] = flat[0],
    [bx, by] = flat[COUNT - 1]
  const size = Math.hypot(bx - ax, by - ay)
  const across = [-(by - ay) / size, (bx - ax) / size]
  // Bends of a line drawn with a ruler would betray it: it has none.
  const bend = flat.reduce((sum, p, i) => sum + Math.hypot(p[0] - broad[i][0], p[1] - broad[i][1]), 0) / COUNT
  const rough = Math.max(bend, size * 0.0035) / Math.max(bend, 1e-9)
  const side = next() < 0.5 ? 1 : -1
  const invent = (sign: number): Point[] => {
    const wide = size * mix(0.075, 0.12, next()) * sign
    const waves = [1, 2, 3, 5].map((n) => ({
      n,
      size: (n === 1 ? 1 : mix(-0.65, 0.65, next())) / Math.sqrt(n),
      phase: n === 1 ? 0 : next() * 0.6,
    }))
    const start = Math.floor(next() * COUNT)
    const straight = bend < size * 0.0012
    return broad.map(([x, y], i) => {
      const t = i / (COUNT - 1)
      const ease = Math.min(1, t * 9, (1 - t) * 9)
      const wave = waves.reduce((sum, w) => sum + w.size * Math.sin(Math.PI * w.n * t + w.phase * ease), 0)
      const shift = wide * wave * ease
      // The bends come from another part of the line, and mirrored.
      const j = (COUNT - 1 - i + start) % COUNT
      let u = -(flat[j][0] - broad[j][0]) * rough,
        v = (flat[j][1] - broad[j][1]) * rough
      if (straight) {
        u = size * 0.004 * Math.sin(i * 0.7 + start)
        v = size * 0.004 * Math.sin(i * 0.43 + start * 2)
      }
      const point = [x + across[0] * shift + u * ease, y + across[1] * shift + v * ease]
      return [wrap(lon0 + point[0] / k), point[1]]
    })
  }
  const lines = [
    { points: route.points, real: true },
    { points: invent(side), real: false },
    { points: invent(-side), real: false },
  ]
  return shuffled(lines, next)
}
export type Candidate = ReturnType<typeof threeLines>[number]
export const degrees = (km: number) => km / (R * RAD)
