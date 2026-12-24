import {} from "../i18n.ts"
import type { Point, Position } from "../geo.ts"

/** What the game wants to see on the globe. It says nothing about how it is
 * projected, so that the rules can be tested without a canvas. */
export type Sketch = {
  paths: { points: Point[]; color: string; width: number; dash?: number[]; alpha?: number; bare?: true }[]
  flags: { place: Position; color: string; label?: string }[]
  /** The way from a flag to the place it was looking for. */
  arcs: { from: Position; to: Position; color: string }[]
  tags: { place: Position; text: string; small?: true }[]
}
export const blank: Sketch = { paths: [], flags: [], arcs: [], tags: [] }
export const gold = "#ffda87"
export const mine = "#ffda93"
export const rival = "#dcb8ff"
export const letters = ["A", "B", "C"] as const
/** Told apart by letter and by dash as well as by colour. */
export const lineColors = ["#ffd35c", "#5fd4ff", "#ff9ad5"] as const
export const tierColors = ["#7f93b1", "#d2925a", "#dfe7f2", "#ffd35c"] as const
