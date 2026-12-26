import { clamp, fromWorld, R, RAD } from "../geo.ts"
import type { Pixels } from "./tiles.ts"

export type Neighbours = (Pixels | undefined)[]

function metres(rgba: Uint8ClampedArray, i: number) {
  return rgba[i] * 256 + rgba[i + 1] + rgba[i + 2] / 256
}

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
  return metres(rgba, i)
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

function encode(packed: Uint8Array, i: number, z: number, dx: number, dy: number, step: number) {
  const height = Math.min(65535, Math.round(z))
  packed[i] = height >> 8
  packed[i + 1] = height & 255
  packed[i + 2] = clamp(Math.round((dx / step) * 74) + 128, 0, 255)
  packed[i + 3] = clamp(Math.round((dy / step) * 74) + 128, 0, 255)
}

// Width of a central difference, in metres at the latitude of this row.
function stepAt(y: number, row: number, n: number, spacing: number, h: number) {
  const { lat } = fromWorld(0, (row + (y + 0.5) / h) / n)
  return 2 * spacing * Math.cos(lat * RAD)
}

// The one-pixel gutter and the slopes one pixel inside it are the only
// samples that can depend on a neighbour. Rewrite both when it arrives
// or leaves the cache, keeping the interior and its GPU texture alive.
export function updateTerrainEdges(
  packed: Uint8Array,
  data: Pixels,
  row: number,
  zoom: number,
  neighbours: Neighbours,
) {
  const { w, h } = data
  const n = 2 ** zoom
  const spacing = (2 * Math.PI * R * 1000) / (w * n)
  const at = (x: number, y: number) => terrainSample(data, x, y, neighbours)
  for (let y = -1; y <= h; y++) {
    const step = stepAt(y, row, n, spacing, h)
    const write = (x: number) => {
      const i = ((y + 1) * (w + 2) + x + 1) * 4
      encode(packed, i, at(x, y), at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1), step)
    }
    if (y <= 0 || y >= h - 1) {
      for (let x = -1; x <= w; x++) write(x)
    } else {
      write(-1)
      write(0)
      write(w - 1)
      write(w)
    }
  }
}

export function terrainPixels(data: Pixels, row: number, zoom: number, neighbours: Neighbours) {
  const { w, h, rgba } = data
  const packed = new Uint8Array((w + 2) * (h + 2) * 4)
  const n = 2 ** zoom
  const spacing = (2 * Math.PI * R * 1000) / (w * n)
  for (let y = 1; y < h - 1; y++) {
    const step = stepAt(y, row, n, spacing, h)
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4
      const j = ((y + 1) * (w + 2) + x + 1) * 4
      const dx = metres(rgba, i + 4) - metres(rgba, i - 4)
      const dy = metres(rgba, i + 4 * w) - metres(rgba, i - 4 * w)
      encode(packed, j, metres(rgba, i), dx, dy, step)
    }
  }
  updateTerrainEdges(packed, data, row, zoom, neighbours)
  return packed
}
