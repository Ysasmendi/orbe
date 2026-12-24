import type { Pixels } from "./tiles.ts"

/**
 * Decode the WorldCover v200 default WMTS palette as natural material weights.
 * The shader interpolates those weights, never the original class colours.
 * Cropland and built areas use the colours of grassland, without its image.
 * Alpha distinguishes missing data (0), land/water (128), low vegetation
 * (160), where the satellite image may show through, and snow (255).
 */
export function coverWeights({ rgba }: Pixels) {
  const values = new Uint8Array(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2]
    if (!rgba[i + 3]) continue
    values[i + 3] = 128
    if (r === 0) {
      if (g === 100 && b === 200)
        values[i + 2] = 255 // water
      else if (g === 150) {
        values[i] = 105
        values[i + 2] = 65
      } // wetland
      else values[i] = 255 // tree cover and mangroves
    } else if (r === 255 && g === 255)
      values[i + 3] = 160 // grassland
    else if (r === 180 && g === 180)
      values[i + 1] = 255 // bare ground
    else if (r === 240 && b === 240)
      values[i + 3] = 255 // snow and ice
    else if (g === 187) {
      values[i] = 84
      values[i + 3] = 160
    } // shrubland
    else if (g === 230) {
      values[i + 1] = 96
      values[i + 3] = 160
    } // moss and lichen
  }
  return values
}

// A small, tileable dither for sub-pixel variation, anchored to Earth coordinates.
export function textureGrain(size: number) {
  const values = new Uint8Array(4 * size * size)
  let seed = 30193
  for (let i = 0; i < values.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    values[i] = seed >>> 24
  }
  return values
}
