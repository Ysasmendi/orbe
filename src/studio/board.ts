import { angular, clamp, R } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import { colors, limits, newMark } from "./format.ts"
import type { Kind, Mark } from "./format.ts"
import { place, simplify, tidy } from "./shape.ts"

export type Tool = "move" | Kind
/** A place on the screen that answers to the pointer. */
export type Handle = { id: string; index?: number; x: number; y: number; reach: number }
export type Shown = { mark: Mark; own: boolean }
type Events = {
  add: (mark: Mark) => void
  change: (mark: Mark) => void
}
export type BoardState = { tool: Tool; draft: Point[]; selected?: string }

const REVEAL = 1500

/** Whatever a visitor puts on the globe, between the map that draws it and
 * the panels that edit it. Without events the board is only for looking. */
export class Board {
  shown: Shown[] = []
  /** Set by the painter, so that touches match what is on the screen. */
  handles: Handle[] = []
  kmPerPixel = 1
  private readonly events?: Events
  private state: BoardState = { tool: "move", draft: [] }
  private listeners = new Set<() => void>()
  private moving?: { mark: Mark; index: number; moved?: boolean }
  private started = -REVEAL
  private color?: number

  constructor(events?: Events) {
    this.events = events
  }
  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private report(change: Partial<BoardState> = {}) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }

  get editing() {
    return !!this.events
  }
  /** One finger draws a line instead of moving the map. */
  get drawing() {
    return this.editing && this.state.tool === "pen"
  }
  /** Each touch puts something on the map. */
  get tapping() {
    return this.editing && this.state.tool !== "move" && this.state.tool !== "pen"
  }

  show(shown: Shown[], animate = false) {
    this.shown = shown
    if (animate) this.started = performance.now()
    this.report()
  }
  choose(tool: Tool, color?: number) {
    this.color = color
    this.report({ tool, draft: [], selected: undefined })
  }
  /** A touch on a mark, or beside all of them. */
  pick(id?: string) {
    if (!this.editing || (id && !this.own(id))) return
    this.select(id)
  }
  select(selected?: string) {
    if (selected !== this.state.selected) this.report({ selected })
  }

  /** From 0 to 1 while the marks of a new scene appear. */
  progress(now = performance.now()) {
    return clamp((now - this.started) / REVEAL, 0, 1)
  }
  finishReveal() {
    this.started = -REVEAL
  }

  near({ x, y }: { x: number; y: number }, extra = 0, fits?: (handle: Handle) => boolean) {
    let best: Handle | undefined,
      least = Infinity
    for (const handle of this.handles) {
      const d = Math.hypot(handle.x - x, handle.y - y)
      if (d <= handle.reach + extra && d < least && (!fits || fits(handle))) {
        best = handle
        least = d
      }
    }
    return best
  }
  private own(id?: string) {
    return this.shown.find(({ mark, own }) => own && mark.id === id)?.mark
  }
  /** The point under the pointer, ready to be moved. A stop or a label can be
   * pulled at once. Lines have to be selected first, to see their points. */
  grip(point: { x: number; y: number }, extra = 0) {
    if (!this.editing || this.state.tool !== "move") return false
    const { selected } = this.state
    const handle =
      this.near(point, extra, (h) => h.id === selected && h.index !== undefined) ??
      this.near(point, 0, (h) => this.own(h.id)?.points.length === 1)
    const mark = this.own(handle?.id)
    if (!mark) return false
    this.moving = { mark, index: handle?.index ?? 0 }
    return true
  }
  drag({ lon, lat }: Position) {
    if (!this.moving) return
    const { mark, index } = this.moving
    const points = mark.points.map((p, i) => (i === index ? tidy([lon, lat], this.kmPerPixel) : p))
    const next = { ...mark, points }
    this.moving = { mark: next, index, moved: true }
    this.shown = this.shown.map((s) => (s.mark.id === mark.id ? { ...s, mark: next } : s))
    this.report()
  }
  drop() {
    const { moving } = this
    this.moving = undefined
    if (moving?.moved && this.own(moving.mark.id) === moving.mark) this.events?.change(moving.mark)
  }

  private add(kind: Kind, points: Point[]) {
    const mark = newMark(kind, points, this.color === undefined ? {} : { color: this.color })
    this.events?.add(mark)
    // With the pencil still in hand, the next line matters more.
    if (kind !== "pen") this.report({ selected: mark.id })
  }
  /** A touch on the map with a tool in hand. */
  tap(at: Position, touched?: Handle) {
    if (!this.tapping) return
    const { tool, draft } = this.state
    // Routes begin and end exactly on the stops they join.
    const stop = this.shown.find((s) => s.mark.id === touched?.id && s.mark.points.length === 1)
    const point = stop ? stop.mark.points[0] : tidy([at.lon, at.lat], this.kmPerPixel)
    if (tool === "place" || tool === "text") {
      this.report({ tool: "move" })
      this.add(tool, [point])
      return
    }
    const near = (p?: Point) => !!p && angular(place(p), at) * R < this.kmPerPixel * 14
    if (draft.length > 1 && (near(draft.at(-1)) || (tool === "area" && near(draft[0])))) return this.finish()
    if (draft.length < limits.points) this.report({ draft: [...draft, point] })
  }
  get ready() {
    const { tool, draft } = this.state
    return draft.length >= (tool === "area" ? 3 : 2)
  }
  /** Turn the points put so far into a route or an area. */
  finish = () => {
    const { tool, draft } = this.state
    if (tool !== "route" && tool !== "area") return
    const { ready } = this
    this.report({ tool: "move", draft: [] })
    if (ready) this.add(tool, draft)
  }
  /** Take back the last point. */
  back = () => {
    const { draft } = this.state
    if (!draft.length) return false
    this.report({ draft: draft.slice(0, -1) })
    return true
  }

  begin({ lon, lat }: Position) {
    if (this.drawing) this.report({ draft: [[lon, lat]] })
  }
  extend({ lon, lat }: Position) {
    if (this.drawing && this.state.draft.length) this.report({ draft: [...this.state.draft, [lon, lat]] })
  }
  abort() {
    this.moving = undefined
    if (this.drawing) this.report({ draft: [] })
  }
  end() {
    if (!this.drawing || !this.state.draft.length) return
    const { draft } = this.state
    this.report({ draft: [] })
    let km = this.kmPerPixel * 0.7
    let line = simplify(draft, km)
    while (line.length > limits.points) line = simplify(draft, (km *= 1.6))
    if (line.length < 2) return
    this.add(
      "pen",
      line.map((p) => tidy(p, this.kmPerPixel)),
    )
  }

  get ink() {
    return colors[this.color ?? (this.state.tool === "area" ? 1 : 0)].value
  }
}
