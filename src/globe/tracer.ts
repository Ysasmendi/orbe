import type { Areas, Atlas } from "../atlas.ts"
import type { Point, Position } from "../geo.ts"
import { closeness, compare, lengths, readTrace, writeTrace } from "../trace.ts"
import type { Comparison, Route } from "../trace.ts"

export type Drawing = {
  line: Point[]
  strokes: number
  km: number
  closed: boolean
  /** One finger draws, or moves the map. Two fingers always move it. */
  pen: boolean
  height?: number
  result?: Comparison
  rivalShare?: number
}

const REVEAL = 1700

/** The line a visitor is drawing between the two ends of a border. */
export class Tracer {
  readonly route: Route
  readonly rival?: Point[]
  spots: { code: string; name: string; place: Position }[] = []
  private strokes: Point[][] = []
  private reversed = false
  private started = 0
  private listeners = new Set<() => void>()
  private state: Drawing

  constructor(route: Route, rival?: Point[]) {
    this.route = route
    this.rival = rival
    this.state = { line: [], strokes: 0, km: 0, closed: false, pen: true }
  }

  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private report(change: Partial<Drawing>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  get drawing() {
    return this.state.pen && !this.state.closed && !this.state.result
  }
  get ends(): [Point, Point] {
    const { points } = this.route
    const ends: [Point, Point] = [points[0], points[points.length - 1]]
    return this.reversed ? [ends[1], ends[0]] : ends
  }
  /** Before the first stroke either end can be the beginning. */
  get untouched() {
    return !this.strokes.length
  }
  get tip() {
    return this.strokes.at(-1)?.at(-1) ?? this.ends[0]
  }

  private update() {
    const drawn = this.strokes.flat()
    const line = drawn.length ? [this.ends[0], ...drawn] : []
    const target = this.ends[1]
    const closed = drawn.at(-1) === target
    this.report({ line, closed, strokes: this.strokes.length, km: line.length ? lengths(line).at(-1)! : 0 })
  }
  startFrom(last: boolean) {
    if (this.untouched) this.reversed = last
  }
  begin({ lon, lat }: Position) {
    if (!this.drawing) return
    this.strokes.push([[lon, lat]])
    this.update()
  }
  extend({ lon, lat }: Position) {
    if (!this.drawing || !this.strokes.length) return
    this.strokes.at(-1)!.push([lon, lat])
    this.update()
  }
  /** Join the last point to the other end with a straight line. */
  finish = () => {
    if (this.state.closed || this.state.result) return
    this.strokes.push([this.ends[1]])
    this.update()
  }
  /** Reaching the far end while dragging belongs to the same stroke. */
  snap() {
    if (!this.drawing || !this.strokes.length) return
    this.strokes.at(-1)!.push(this.ends[1])
    this.update()
  }
  undo = () => {
    if (this.state.result || !this.strokes.length) return
    this.strokes.pop()
    this.update()
  }
  clear = () => {
    this.strokes = []
    this.reversed = false
    this.state = { ...this.state, result: undefined, rivalShare: undefined }
    this.update()
  }
  setPen = (pen: boolean) => this.report({ pen })
  measure(height?: number) {
    if (height !== this.state.height) this.report({ height })
  }

  /** Compare the line exactly as a link will store it, so that whoever
   * opens the link reads the same figures. */
  compare(atlas: Atlas, areas: Areas, height: (p: Position) => number, animate: boolean) {
    if (!this.state.closed) return
    const { line } = this.state
    this.resolve(this.reversed ? [...line].reverse() : line, atlas, areas, height, animate)
  }
  restore(line: Point[], atlas: Atlas, areas: Areas, height: (p: Position) => number) {
    this.strokes = [line.slice(1, -1), [this.ends[1]]].filter((s) => s.length)
    this.update()
    this.resolve(line, atlas, areas, height, false)
  }
  private resolve(
    line: Point[],
    atlas: Atlas,
    areas: Areas,
    height: (p: Position) => number,
    animate: boolean,
  ) {
    const saved = readTrace(this.route, writeTrace(this.route, line)) ?? line
    this.started = animate ? performance.now() : -REVEAL
    this.report({
      line: saved,
      closed: true,
      result: compare(this.route, saved, atlas, areas, height),
      rivalShare: this.rival && closeness(this.route, this.rival).share,
    })
  }
  progress(now = performance.now()) {
    return this.state.result ? Math.min(1, (now - this.started) / REVEAL) : 0
  }

  link() {
    const { result } = this.state
    return "#traza/" + this.route.border.pair + (result ? "/" + writeTrace(this.route, result.line) : "")
  }
}
