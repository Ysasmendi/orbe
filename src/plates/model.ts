import type { Point } from "../geo.ts"

export type Source = readonly [label: string, url: string]
export type Side = "e" | "w" | "n" | "s" | "ne" | "nw" | "se" | "sw"
export type Mark = {
  id: string
  /** Year or period, printed in gold before the name. */
  date: string
  name: string
  /** One short line under the name on the map. */
  note: string
  lon: number
  lat: number
  /** Drives the area of the circle. Without it the mark is a small ring. */
  size?: number
  side?: Side
  /** The figure the card opens with. */
  figure: readonly [value: string, label: string]
  text: string
  sources: Source[]
  /** A sheet of the atlas that tells more. */
  link?: string
  /** How much ground the globe shows around it, in km. */
  span: number
}
export type Route = { points: Point[]; label?: string; at?: number }
export type Tone = "gold" | "coral" | "blue"
export type LegendItem =
  | { kind: "circles"; title: string; values: [size: number, label: string][] }
  | { kind: "line" | "dash" | "dot" | "ring"; tone: Tone; label: string }
/** What each plate adds to the base map, resolved when it opens. */
export type Layers = {
  lines: { points: Point[]; tone: Tone; strong: boolean; pair?: string }[]
  dots: { lon: number; lat: number; size: number; id: string }[]
  /** Outlines of the time, when today's countries would mislead. */
  borders?: Point[][]
}
export type Plate = {
  id: string
  topic: string
  title: readonly [plain: string, accent: string]
  lead: string
  stats: readonly (readonly [value: string, label: string])[]
  view: { west: number; east: number; south: number; north: number; shape: "world" | "region" }
  marks: Mark[]
  routes?: Route[]
  /** Area of the largest circle, as a share of the width of the map. */
  circle?: { largest: number; value: number }
  seas: { name: string; lon: number; lat: number }[]
  legend: LegendItem[]
  method: string
  credit: string
  sources: Source[]
}

/** A plate without its texts, which exist in two languages. */
export type Place = Omit<Mark, "name" | "note" | "figure" | "text" | "sources"> & { sources: string[] }
export type Ground = Pick<Plate, "id" | "view" | "circle"> & {
  marks: Place[]
  routes?: Omit<Route, "label">[]
  seas: Point[]
  legend: ({ kind: "circles"; values: number[] } | { kind: "line" | "dash" | "dot" | "ring"; tone: Tone })[]
  sources: string[]
}
/** The texts of a plate, in the order in which its parts are listed. */
export type Words = Pick<Plate, "topic" | "title" | "lead" | "stats" | "method" | "credit"> & {
  marks: Record<string, Pick<Mark, "name" | "note" | "figure" | "text"> & { sources: string[] }>
  routes: string[]
  seas: string[]
  /** The title of the circles comes before the name of each size. */
  legend: string[][]
  sources: string[]
}

export const plateLink = (id: string, mark?: string) => "#lamina/" + id + (mark ? "/" + mark : "")
