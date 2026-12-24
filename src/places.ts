import { clamp, geographic, mix, RAD, R, unit, wrap } from "./geo.ts"
import type { Position, Vector } from "./geo.ts"
import type { SoundLocation } from "./score.ts"

export type Grid = { w: number; h: number; rgba: Uint8ClampedArray }
type Traits = { land: boolean; green: number; dry: number; volcano: number }

/** Point reached after a given distance along a great circle. */
export function travel({ lon, lat }: Position, bearing: number, km: number): Position {
  const up = unit(lon, lat)
  const east: Vector = [Math.cos(lon * RAD), 0, -Math.sin(lon * RAD)]
  const north: Vector = [
    -Math.sin(lon * RAD) * Math.sin(lat * RAD),
    Math.cos(lat * RAD),
    -Math.cos(lon * RAD) * Math.sin(lat * RAD),
  ]
  const a = km / R
  const point = up.map(
    (v, i) =>
      v * Math.cos(a) +
      (east[i] * Math.sin(bearing * RAD) + north[i] * Math.cos(bearing * RAD)) * Math.sin(a),
  )
  return geographic(point[0], point[1], point[2])
}

const cell = ({ lon, lat }: Position, { w, h }: Grid) => [
  Math.min(w - 1, Math.floor(((wrap(lon) + 180) / 360) * w)),
  clamp(Math.floor((0.5 - lat / 180) * h), 0, h - 1),
]

/** What the land is like around the globe, at the scale of a landscape. */
export class Places {
  private traits: Grid
  private rivers?: Grid
  constructor(traits: Grid, rivers?: Grid) {
    this.traits = traits
    this.rivers = rivers
  }

  at(p: Position): Traits {
    const [x, y] = cell(p, this.traits)
    const i = 4 * (y * this.traits.w + x)
    const [green, dry, base] = this.traits.rgba.subarray(i, i + 3)
    const land = base > 62
    return {
      land,
      green: green / 255,
      dry: dry / 255,
      volcano: land ? (base - 64) / 191 : base / 60,
    }
  }

  /** Closeness of the nearest large river, and the direction it lies in. */
  river(p: Position, km: number) {
    let best = 0,
      bearing = 0
    const map = this.rivers
    if (!map) return { near: 0, bearing }
    const [cx, cy] = cell(p, map)
    const step = (Math.PI * R) / map.h
    const squeeze = Math.max(0.1, Math.cos(p.lat * RAD))
    const rows = Math.ceil(km / step)
    const columns = Math.ceil(km / step / squeeze)
    for (let j = -rows; j <= rows; j++) {
      if (cy + j < 0 || cy + j >= map.h) continue
      for (let i = -columns; i <= columns; i++) {
        const size = map.rgba[4 * ((cy + j) * map.w + ((cx + i + map.w) % map.w))] / 255
        if (!size) continue
        const distance = Math.hypot(i * squeeze, j) * step
        const near = clamp(1 - distance / (km + step), 0, 1) * mix(0.55, 1, size)
        if (near > best) {
          best = near
          bearing = Math.atan2(i * squeeze, -j) / RAD
        }
      }
    }
    return { near: best, bearing }
  }
}

async function pixels(url: string): Promise<Grid> {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Unreadable grid: " + url)
  const bitmap = await createImageBitmap(await response.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  })
  const { width: w, height: h } = bitmap
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return { w, h, rgba: context.getImageData(0, 0, w, h).data }
}

let known: Places | undefined
let loading: Promise<void> | undefined
/** Only requested once there is something to play. Without these two small
 * grids the music still follows the height and the shape of the land. */
export function loadPlaces() {
  loading ??= Promise.all([
    pixels("./music/lugares.webp"),
    pixels("./worlds/rivers.png").catch(() => undefined),
  ]).then(
    ([traits, rivers]) => {
      known = new Places(traits, rivers)
    },
    () => {
      loading = undefined
    },
  )
  return loading
}

export const SKYLINE = 48
/** Distance from the centre of the view to its edges that the score reads. */
export const earshot = (range: number) => clamp(range * 0.42, 3, 7600)

/** Listen to a place: the skyline from left to right as it appears on the
 * screen, and where the sea and the nearest river are. */
export function sense(
  pose: Position & { range: number; bearing: number },
  elevation: (p: Position) => number,
  places = known,
): Partial<SoundLocation> {
  const reach = earshot(pose.range)
  const profile = Array.from({ length: SKYLINE }, (_, i) => {
    const km = reach * ((2 * i) / (SKYLINE - 1) - 1)
    return Math.max(0, elevation(travel(pose, pose.bearing + 90, km)))
  })
  if (!places) return { profile }
  const here = places.at(pose)
  let sea = here.land ? 0 : 2,
    across = 0
  for (let i = 0; i < 8; i++) {
    const p = travel(pose, pose.bearing + i * 45, Math.min(reach * 0.7, 420))
    if (places.at(p).land) continue
    sea++
    across += Math.sin(i * 45 * RAD)
  }
  const river = places.river(pose, clamp(reach, 22, 60))
  return {
    profile,
    sea: sea / 10,
    shore: sea ? clamp(across / 2.4, -1, 1) : 0,
    // Small islands do not fill a cell of the grid, but their peaks rise.
    offshore: !here.land && profile[SKYLINE / 2] < 0.3,
    green: here.green,
    dry: here.dry,
    volcano: here.volcano,
    river: river.near,
    bank: Math.sin((river.bearing - pose.bearing) * RAD),
  }
}
