import { clamp, mix, smooth } from "../geo.ts"
import type { Cell } from "./quadtree.ts"
import type { Pixels } from "./tiles.ts"

// The z5 Mercator DEMs all have ~1.85 km samples, but a much smaller
// footprint at high latitudes. Allocate vertices by the height variation
// within a tile. A high, flat ice sheet needs far fewer than a dissected
// valley. Scan once on decode, never on a camera move.
const variation = new WeakMap<Pixels, number>()

export function ruggedness(image: Pixels) {
  const known = variation.get(image)
  if (known !== undefined) return known
  const { w, h, rgba } = image
  let change = 0
  for (let y = 2; y < h - 6; y += 4) {
    for (let x = 2; x < w - 6; x += 4) {
      const i = 4 * (y * w + x)
      const z = rgba[i] ** 2
      change = Math.max(change, Math.abs(z - rgba[i + 16] ** 2), Math.abs(z - rgba[i + 16 * w] ** 2))
    }
  }
  const km = (9 * change) / (255 * 255)
  variation.set(image, km)
  return km
}

export const divisions = [13, 25, 54, 86, 136, 204, 248] as const

// Blend back into the global DEM before the quadtree drops the z5
// Mercator tiles. Without this, entire mountain chains pop in at once.
export const globalRange = 9400
export const overviewWeight = (range: number) => smooth(6400, globalRange, range)

export function regionalGrid(image: Pixels, z: number, ultra: boolean, lowPower: boolean, moving: boolean) {
  const height = ruggedness(image)
  if (height < 0.02) return z === 5 && !moving && !lowPower ? 1 : 0
  const span = (image.w - 4) / 2 ** (z - 5)
  const demand = height > 1.2 ? 0.29 : height > 0.65 ? 0.17 : 0.09
  const count = span * demand * (lowPower ? 0.53 : ultra ? 1.56 : 1)
  // On CPU renderers reserve the finer grids for mountains. The normals
  // still come from the full-resolution height field in the lowlands.
  if (lowPower && count < 35 && height < 1.2) return moving ? 0 : 1
  const index = count > 225 ? 6 : count > 166 ? 5 : count > 106 ? 4 : count > 64 ? 3 : 2
  return moving ? Math.max(1, index - 2) : index
}

// Pack GIS derivatives alongside the original single-channel DEM. Keep R
// byte-for-byte intact for the mesh, contour lines and altitude readout.
// The three spare channels become east/south differences and signed local
// convexity, in km per texel. Derive them once per tile instead of sampling
// eight neighbours at every fragment on each animation frame.
export function reliefPixels({ w, h, rgba }: Pixels) {
  const scale = 9 / (255 * 255)
  for (let y = 0; y < h; y++) {
    const dy = 4 * w * Math.min(y, h - 1 - y, 4)
    const ny = Math.min(dy, 4 * w)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x)
      const dx = 4 * Math.min(x, w - 1 - x, 4)
      const nx = Math.min(dx, 4)
      const z = rgba[i] ** 2
      const west = rgba[i - nx] ** 2,
        east = rgba[i + nx] ** 2
      const north = rgba[i - ny] ** 2,
        south = rgba[i + ny] ** 2
      const left = rgba[i - dx] ** 2,
        right = rgba[i + dx] ** 2
      const top = rgba[i - dy] ** 2,
        bottom = rgba[i + dy] ** 2
      const ridge = z - (west + east + north + south) * 0.25
      const massif = z - (left + right + top + bottom) * 0.25
      rgba[i + 1] = 128 + scale * 160 * ((east - west) * 0.3 + (right - left) * 0.05)
      rgba[i + 2] = 128 + scale * 160 * ((south - north) * 0.3 + (bottom - top) * 0.05)
      rgba[i + 3] = 128 + scale * 224 * (ridge * 0.56 + massif * 0.11)
    }
  }
  return new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length)
}
export function heightSample(data: Pixels, u: number, v: number, soften = 0) {
  const { w, h, rgba } = data
  const x = clamp(w * u - 0.5, 0, w - 1.00001)
  const y = clamp(h * v - 0.5, 0, h - 1.00001)
  const tx = x % 1,
    ty = y % 1
  const pos = (Math.floor(y) * w + Math.floor(x)) * 4
  function channel(i: number) {
    const a = rgba[i] * (1 - tx) + rgba[i + 4] * tx
    const b = rgba[i + w * 4] * (1 - tx) + rgba[i + w * 4 + 4] * tx
    return a * (1 - ty) + b * ty
  }
  const km = 9 * (channel(pos) / 255) ** 2
  if (!soften) return km
  const crest = (channel(pos + 3) - 128) / 224
  return clamp(km - crest * soften * smooth(0.01, 0.2, km), 0, 9)
}

// Match the visible triangle, not the higher-frequency DEM underneath it.
// Each level occupies a disjoint range of integer keys. Store only this
// frame's regional grids, without allocating a second copy of the vertices.
export class RegionalMesh {
  private patches = new Map<number, { image: Pixels; count: number }>()
  private deepest = 0
  private smooth = 0
  private overview?: Pixels
  private weight = 0

  reset(soften: number, overview?: Pixels, weight = 0) {
    this.patches.clear()
    this.deepest = 0
    this.smooth = soften
    this.overview = overview
    this.weight = weight
  }

  add({ x, y, z }: Cell, image: Pixels, divisions: number) {
    const n = 2 ** z
    this.patches.set((n + y) * n + x, { image, count: divisions * (n / 32) })
    this.deepest = Math.max(this.deepest, z)
  }

  elevation(x: number, y: number) {
    const limit = 2 ** this.deepest
    for (let n = 32; n <= limit; n *= 2) {
      const patch = this.patches.get((n + Math.floor(n * y)) * n + Math.floor(n * x))
      if (!patch) continue
      const { image, count } = patch
      const sx = ((x * 32) % 1) * count,
        sy = ((y * 32) % 1) * count
      const reverse = (sx % 1) + (sy % 1) > 1
      const step = reverse ? -1 : 1
      const a = Math.floor(sx) + Number(reverse)
      const b = Math.floor(sy) + Number(reverse)
      const dx = (sx - a) * step,
        dy = (sy - b) * step
      const unit = (image.w - 4) / (image.w * count),
        gutter = 2 / image.w
      const sample = (i: number, j: number) => {
        const height = heightSample(image, i * unit + gutter, j * unit + gutter, this.smooth)
        if (!this.weight || !this.overview) return height
        const longitude = (Math.floor(x * 32) + i / count) / 32
        const mercator = (Math.floor(y * 32) + j / count) / 32
        const latitude = 0.5 - Math.atan(Math.sinh(Math.PI * (1 - 2 * mercator))) / Math.PI
        return mix(height, heightSample(this.overview, longitude, latitude), this.weight)
      }
      return (1 - dx - dy) * sample(a, b) + dx * sample(a + step, b) + dy * sample(a, b + step)
    }
  }
}
