import { clamp, fromWorld, R, RAD } from "../geo.ts"
import type { Pixels } from "./tiles.ts"

export type Neighbours = (Pixels | undefined)[]

// Decode before interpolating. In particular 0x9fff and 0xa000 are just
// one metre apart. The camera, line overlay and GPU share this extension
// of the pixel lattice into the neighbouring tiles.
function terrainSample(data: Pixels, x: number, y: number, neighbours?: Neighbours) {
  const { w, h } = data
  const dx = x < 0 ? -1 : x >= w ? 1 : 0
  const dy = y < 0 ? -1 : y >= h ? 1 : 0
  const tile = !dx && !dy ? data : neighbours?.[4 + dx + dy * 3]
  const sx = tile ? x - dx * w : clamp(x, 0, w - 1)
  const sy = tile ? y - dy * h : clamp(y, 0, h - 1)
  const rgba = (tile ?? data).rgba
  const i = (sy * w + sx) * 4
  return rgba[i] * 256 + rgba[i + 1] + rgba[i + 2] / 256
}

export function terrainElevation(data: Pixels, u: number, v: number, neighbours?: Neighbours) {
  const x = u * data.w - 0.5,
    y = v * data.h - 0.5
  const i = Math.floor(x),
    j = Math.floor(y)
  const tx = x - i,
    ty = y - j
  const row = (r: number) =>
    terrainSample(data, i, r, neighbours) * (1 - tx) + terrainSample(data, i + 1, r, neighbours) * tx
  return clamp((row(j) * (1 - ty) + row(j + 1) * ty - 32768) * 0.001, 0, 9)
}

// The DEM gives heights at pixel centres. Extend it on all four sides by
// one sample so two patches evaluate their common edge at the *same* point.
// The extra sample on either side of the gutter is for central differences.
export function terrainPixels(data: Pixels, row: number, zoom: number, neighbours: Neighbours) {
  const { w, h } = data
  const stride = w + 4
  const heights = new Float32Array(stride * (h + 4))
  for (let y = -2; y < h + 2; y++) {
    const base = (y + 2) * stride + 2
    for (let x = -2; x < w + 2; x++) {
      heights[base + x] = terrainSample(data, x, y, neighbours)
    }
  }

  const packed = new Uint8Array((w + 2) * (h + 2) * 4)
  const spacing = (2 * Math.PI * R * 1000) / (w * 2 ** zoom)
  for (let y = -1; y <= h; y++) {
    const { lat } = fromWorld(0, (row + (y + 0.5) / h) / 2 ** zoom)
    const step = spacing * Math.cos(lat * RAD)
    for (let x = -1; x <= w; x++) {
      const i = (y + 2) * stride + x + 2
      const j = ((y + 1) * (w + 2) + x + 1) * 4
      const height = Math.min(65535, Math.round(heights[i]))
      const dx = (heights[i + 1] - heights[i - 1]) / (2 * step)
      const dy = (heights[i + stride] - heights[i - stride]) / (2 * step)
      packed[j] = height >> 8
      packed[j + 1] = height & 255
      packed[j + 2] = clamp(Math.round(dx * 74) + 128, 0, 255)
      packed[j + 3] = clamp(Math.round(dy * 74) + 128, 0, 255)
    }
  }
  return packed
}
