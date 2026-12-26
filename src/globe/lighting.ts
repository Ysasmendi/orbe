import { clamp, geographic, RAD, R, toWorld, unit } from "../geo.ts"
import type { Vector, Position } from "../geo.ts"
import type { Cell } from "./quadtree.ts"
import type { Raster } from "./tiles.ts"

// A solar clock, with the sun on the equator. Local noon puts the sun over
// the central meridian regardless of heading or tilt. No time zone offsets.
export function solarVector(lon: number, hour: number): Vector {
  return unit(lon + 15 * (12 - hour), 0)
}

export function sunBearing({ lat }: Position, hour: number) {
  const angle = (12 - hour) * 15 * RAD
  return Math.atan2(Math.sin(angle), -Math.sin(lat * RAD) * Math.cos(angle)) / RAD
}

export function pixelDensity(width: number, height: number, dpr: number, ultra: boolean, lite = false) {
  const limit = ultra ? 12_000_000 : lite ? 1_300_000 : 6_400_000
  return clamp(
    Math.min(ultra ? Math.max(dpr, 1.66) : dpr, Math.sqrt(limit / (width * height))),
    lite ? 0.6 : 0.75,
    ultra ? 3 : lite ? 1.25 : 2.5,
  )
}

export type ElevationTile = { height: Raster; z: number; y: number }

// A single, camera-centred height field spans several levels and tile edges.
// Slant rays can cross from one mountain onto its neighbour. Rebuild only
// when the active DEM or the snapped Mercator window actually changes.
export class ShadowField {
  readonly size = 1024
  readonly pixels = new Uint8Array(this.size * this.size * 2)
  private left = 0
  private top = 0
  private scale = 0
  private sources = new Map<string, number>()
  private bitmaps = new WeakMap<Raster, number>()
  private serial = 0
  span = 0

  private identity(h: Raster) {
    if (!this.bitmaps.has(h)) this.bitmaps.set(h, ++this.serial)
    return this.bitmaps.get(h)!
  }

  private horizontal(x: number) {
    const value = x * this.scale - this.left
    return value - this.scale * Math.round((value - 4) / this.scale)
  }

  crop(cell: Cell): Vector {
    const n = 2 ** cell.z
    return [this.horizontal(cell.x / n) / 8, ((cell.y / n) * this.scale - this.top) / 8, this.scale / (n * 8)]
  }

  // Test visibility from the actual eye, so a line on the back of a ridge
  // is not painted over the rock face in the independent 2D overlay.
  sight(eye: Vector, exaggeration: number) {
    const origin = geographic(...eye)
    const here = toWorld(origin),
      size = this.size
    const u = (this.horizontal(here.x) * size) / 8
    const v = ((here.y * this.scale - this.top) * size) / 8
    const h = (Math.hypot(...eye) - R) / exaggeration
    const step = (this.span * Math.cos(origin.lat * RAD)) / size
    const bias = 0.013 + step * 1.02
    return (lon: number, lat: number, km: number) => {
      const p = toWorld({ lon, lat })
      const x = (this.horizontal(p.x) * size) / 8,
        y = ((p.y * this.scale - this.top) * size) / 8
      const dx = u - x,
        dy = v - y,
        z = km / exaggeration
      const distance = Math.hypot(dx, dy)
      const curve = (distance * step) ** 2 / (2 * R * exaggeration)
      const count = clamp(Math.round(distance / 3.5), 4, 86)
      let behind = false
      for (let i = 1; i < count; i++) {
        const w = i / count
        const height = z + (h - z) * w - curve * w * (1 - w)
        if (height > 9) break
        const sx = x + w * dx,
          sy = y + w * dy
        if (sx < 0 || sx >= size || sy < 0 || sy >= size) continue
        const offset = 2 * (Math.floor(sy) * size + Math.floor(sx))
        const land = (this.pixels[offset] * 256 + this.pixels[offset + 1] - 32768) * 0.001
        const blocked = land > height + bias
        if (blocked && behind) return false
        behind = blocked
      }
      return true
    }
  }

  rebuild(origin: Position, range: number, cells: Cell[], tiles: (ElevationTile | undefined)[]) {
    const { x, y } = toWorld(origin)
    const length = 2 * Math.PI * R * Math.cos(origin.lat * RAD)
    const level = clamp(Math.round(Math.log2((3.35 * length) / range)), 7, 14)
    const n = 2 ** level
    const left = Math.round(x * n) - 4,
      top = Math.round(y * n) - 4
    // The quadtree partitions the surface. While tiles arrive into the
    // same window, only new rectangles need filling. A cell leaving or
    // changing level can uncover old pixels and requires a clean field.
    let reset = this.scale !== n || this.left !== left || this.top !== top
    this.scale = n
    this.left = left
    this.top = top
    const sources = new Map<string, number>()
    const size = this.size
    let changed = false
    for (let i = 0; i < cells.length; i++) {
      const tile = tiles[i]
      if (!tile) continue
      const cell = cells[i]
      const [u, v, s] = this.crop(cell)
      if (u >= 1 || v >= 1 || u + s <= 0 || v + s <= 0) continue
      const id = this.identity(tile.height)
      sources.set(cell.id, id)
      if (this.sources.get(cell.id) !== id) changed = true
    }
    if (!sources.size) {
      this.span = 0
      this.sources.clear()
      return false
    }
    const previous = this.sources
    if (!reset) {
      for (const id of previous.keys())
        if (!sources.has(id)) {
          reset = true
          break
        }
    }
    if (!reset && !changed) return false
    this.sources = sources
    this.span = (8 * 2 * Math.PI * R) / n
    if (reset || !previous.size) this.pixels.fill(0)
    for (let i = 0; i < cells.length; i++) {
      const source = tiles[i]
      if (!source) continue
      const cell = cells[i]
      if (!sources.has(cell.id) || (!reset && previous.get(cell.id) === sources.get(cell.id))) continue
      const [u, v, s] = this.crop(cell)
      const x0 = Math.round(u * size),
        y0 = Math.round(v * size)
      const w = Math.round(s * size)
      if (!w || x0 >= size || y0 >= size || x0 + w <= 0 || y0 + w <= 0) continue
      const pixels = source.height.data!
      const factor = 2 ** (cell.z - source.z)
      const u0 = cell.x % factor,
        v0 = cell.y % factor
      const dx = pixels.w / factor,
        dy = pixels.h / factor
      const endX = Math.min(size, x0 + w),
        endY = Math.min(size, y0 + w)
      for (let y = Math.max(0, y0); y < endY; y++) {
        const row = Math.floor(dy * (v0 + (y - y0 + 0.5) / w)) * pixels.w
        let j = 2 * (y * size + Math.max(0, x0))
        for (let x = Math.max(0, x0); x < endX; x++) {
          const p = 4 * (row + Math.floor(dx * (u0 + (x - x0 + 0.5) / w)))
          this.pixels[j++] = pixels.rgba[p]
          this.pixels[j++] = pixels.rgba[p + 1]
        }
      }
    }
    return true
  }
}

// Periodic 3D value noise for a shallow cumulus layer. Generate it once
// rather than evaluating four hash octaves for every ray step.
export function vaporVolume(size = 64) {
  const values = new Float32Array(size ** 3)
  let seed = 36512
  const smooth = (f: number) => f * f * (3 - 2 * f)
  for (const [grid, weight] of [
    [6, 0.57],
    [12, 0.24],
    [24, 0.13],
    [48, 0.06],
  ]) {
    const nodes = new Float32Array(grid ** 3)
    for (let i = 0; i < nodes.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      nodes[i] = (seed >>> 0) / 4294967296
    }
    const l = Array.from({ length: size }, (_, i) => Math.floor((i * grid) / size))
    const h = l.map((k) => (k + 1) % grid)
    const blend = l.map((k, i) => smooth((i * grid) / size - k))
    let index = 0
    for (let z = 0; z < size; z++)
      for (let y = 0; y < size; y++) {
        const a = grid * (l[z] * grid + l[y]),
          b = grid * (l[z] * grid + h[y])
        const c = grid * (h[z] * grid + l[y]),
          d = grid * (h[z] * grid + h[y])
        const row = (x: number) => {
          const m = nodes[x + a] * (1 - blend[y]) + nodes[x + b] * blend[y]
          const n = nodes[x + c] * (1 - blend[y]) + nodes[x + d] * blend[y]
          return m * (1 - blend[z]) + n * blend[z]
        }
        for (let x = 0; x < size; x++)
          values[index++] += weight * (row(l[x]) * (1 - blend[x]) + row(h[x]) * blend[x])
      }
  }
  return Uint8Array.from(values, (v) => Math.round(v * 255))
}
