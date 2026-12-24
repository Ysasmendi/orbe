import type { Point, Position } from "../geo.ts"
import type { Pose } from "../globe/camera.ts"
import type { references } from "./sources.ts"

/** A film is plain data. The director turns it into camera, voice and text. */
export type Reference = keyof typeof references
export type Line = { say: string; source: Reference }
export type Mark = Position & { label: string; below?: boolean }
export type Fact = { figure: string; label: string; source: Reference }
/** Follow a real border from one place to another at a given height. */
export type Ride = { pair: string; from: Point; to: Point; height: number }
export type Shot = {
  /** Where the camera arrives, and where it slowly drifts to. */
  from?: Pose
  to?: Pose
  ride?: Ride
  lines: Line[]
  fact?: Fact
  marks?: Mark[]
  /** Whole borders to light up. */
  borders?: string[]
  /** Part of a border, drawn while the narrator speaks. */
  reveal?: { pair: string; from: Point; to: Point }
  /** Schematic lines, always dashed. */
  tracks?: Point[][]
}
export type Chapter = { id: string; title: string; place: string; shots: Shot[] }
export type Film = {
  id: string
  title: string
  subtitle: string
  intro: string
  /** Borders whose card offers this film. */
  pairs: string[]
  chapters: Chapter[]
}

export const cam = (lat: number, lon: number, range: number, tilt = 0, bearing = 0): Pose => ({
  lat,
  lon,
  range,
  tilt,
  bearing,
})
export const line = (say: string, source: Reference): Line => ({ say, source })
export const mark = (label: string, lat: number, lon: number, below = false): Mark => ({
  label,
  lat,
  lon,
  below,
})
export const fact = (figure: string, label: string, source: Reference): Fact => ({ figure, label, source })

/** Longitude and latitude are easy to swap. Films always write latitude first. */
export const at = (lat: number, lon: number): Point => [lon, lat]
