import type { Atlas } from "../atlas.ts"
import type { Discovery, Group, Overlay, Trace } from "../layers.ts"
import { groups } from "../layers.ts"
import { angular, clamp, R, smooth } from "../geo.ts"
import type { Point } from "../geo.ts"
import { reliefScale } from "./camera.ts"
import type { Pixel, Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

export type HitArea = { coordinates: number[]; box: number[] }
export type Projected<T> = HitArea & { section: T }
type Pin = Pixel & { item: Discovery; radius: number }
type Project = (points: Point[], hit?: HitArea) => { path: Path2D; complete: boolean }

export function nearest<T>(visible: Projected<T>[], { x, y }: Pixel, radius: number) {
  let candidate: T | undefined
  let best = radius * radius
  for (const { coordinates: pts, box, section } of visible) {
    if (x < box[0] - radius || y < box[1] - radius || x > box[2] + radius || y > box[3] + radius) continue
    for (let i = 0; i < pts.length; i += 4) {
      const u = x - pts[i],
        v = y - pts[i + 1],
        dx = pts[i + 2] - pts[i],
        dy = pts[i + 3] - pts[i + 1]
      const t = clamp((u * dx + v * dy) / (dx * dx + dy * dy || 1), 0, 1)
      const d2 = (u - t * dx) ** 2 + (v - t * dy) ** 2
      if (d2 < best) {
        best = d2
        candidate = section
      }
    }
  }
  return candidate
}

function pen(ctx: CanvasRenderingContext2D, path: Path2D, color: string, width: number) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke(path)
}

const icons: Record<Group, string> = {
  active: "M-7 5 L-1 -5 L1 -5 L7 5 Z M-3 -.5 L0 1.2 L3 -.5",
  extinct: "M-7 5 L-2 -5 L2 -5 L7 5 Z",
  battle: "M-5 -6 L5 5 M-6 -4 L-6 -6 L-4 -6 M1 5 L5 1 M5 -6 L-5 5 M6 -4 L6 -6 L4 -6 M-1 5 L-5 1",
  impact: "M0 -4 A4 4 0 1 0 0 4 A4 4 0 1 0 0 -4 M1 -4 L5 -8 M4 0 L8 -4",
  quake: "M-7 0 H-4 L-1 -5 L1 5 L4 0 H7",
  fault: "",
}
const paths = new Map<Group, Path2D>()
function glyph(ctx: CanvasRenderingContext2D, p: Pin, focus: boolean) {
  const { item, x, y, radius: r } = p,
    group = item.group,
    color = groups[group].color
  const dot = r < 8 && !focus
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fillStyle = focus || dot ? color : "#0a1728ed"
  ctx.fill()
  ctx.strokeStyle = dot ? "#091727" : focus ? "#fff6e2" : color
  ctx.lineWidth = dot ? 1.5 : 1.6
  ctx.stroke()
  if (!dot) {
    if (focus) {
      ctx.beginPath()
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2)
      ctx.strokeStyle = "#fffbe0cf"
      ctx.lineWidth = 1
      ctx.stroke()
    }
    const scale = r / 12
    ctx.scale(scale, scale)
    if (!paths.has(group)) paths.set(group, new Path2D(icons[group]))
    pen(ctx, paths.get(group)!, focus ? "#131a26" : color, 1.9)
  }
  ctx.restore()
}

export class OverlayPainter {
  private pins: Pin[] = []
  private lines: Projected<Discovery>[] = []

  near(point: Pixel, radius: number) {
    let candidate: Discovery | undefined,
      distance = Infinity
    for (const pin of this.pins) {
      const d = Math.hypot(pin.x - point.x, pin.y - point.y)
      if (d <= pin.radius + radius && d < distance) {
        candidate = pin.item
        distance = d
      }
    }
    return candidate ?? nearest(this.lines, point, radius)
  }

  draw(
    ctx: CanvasRenderingContext2D,
    view: Projection,
    tiles: TileCache,
    atlas: Atlas | undefined,
    project: Project,
    relief: boolean,
    overlay?: Overlay,
    hover?: Discovery,
  ) {
    this.pins = []
    this.lines = []
    if (!overlay) return
    const { epoch, snapshot, compare, selected, territory, faults, points } = overlay
    const scope = Math.min(Math.PI, (view.range / R) * 2.8 + 0.078)
    const kmPixel = view.range / view.focal
    const inScope = (trace: Trace) =>
      trace.length > kmPixel * 0.52 &&
      (scope >= Math.PI || angular(trace, view.origin) < scope + trace.span / R)
    ctx.save()
    ctx.globalAlpha = 1
    if (epoch?.year) {
      if (compare && atlas) {
        const now = new Path2D()
        for (const s of atlas.sections) {
          if (s.km < kmPixel * 0.7 || angular(s.frame, view.origin) > scope + s.frame.span / R) continue
          now.addPath(project(s.points).path)
        }
        ctx.setLineDash([4, 4])
        pen(ctx, now, "#031227c0", 3)
        pen(ctx, now, "#72edff", 1.65)
        ctx.setLineDash([])
      }
      if (snapshot?.year === epoch.year) {
        const border = new Path2D()
        for (const t of snapshot.borders) if (inScope(t)) border.addPath(project(t.points).path)
        // The early reconstructions can have unassigned areas. An outline
        // distinguishes those edges from the shared borders in gold.
        if (territory || epoch.year < 1886) {
          const edges = new Path2D(),
            focus = new Path2D(),
            fill = new Path2D()
          for (const polygon of snapshot.areas) {
            const active = polygon.code === territory
            if (!active && epoch.year >= 1886) continue
            if (!active && (polygon.maxY - polygon.minY) * 111 < kmPixel * 2) continue
            for (const ring of polygon.rings) {
              const { path, complete } = project(ring)
              if (active && complete) fill.addPath(path)
              if (active) focus.addPath(path)
              else edges.addPath(path)
            }
          }
          pen(ctx, edges, "#ffdd9e7a", 0.9)
          ctx.fillStyle = "#fada8d35"
          ctx.fill(fill, "evenodd")
          pen(ctx, focus, "#fff8dd", 2.3)
        }
        const w = 2.2 - 0.7 * smooth(1800, 17000, view.range)
        pen(ctx, border, "#221605ce", w + 1.85)
        pen(ctx, border, "#ffda87", w)
      }
    }

    if (faults.length) {
      const path = new Path2D(),
        focus = new Path2D()
      for (const item of faults) {
        const t = item.trace!
        const on = item === selected || item === hover
        if (!on && !inScope(t)) continue
        const hit = { section: item, coordinates: [], box: [Infinity, Infinity, -Infinity, -Infinity] }
        const result = project(t.points, hit)
        if (!hit.coordinates.length) continue
        this.lines.push(hit)
        if (on) focus.addPath(result.path)
        else path.addPath(result.path)
      }
      const w = 1.86 - 0.75 * smooth(260, 9600, view.range)
      pen(ctx, path, "#40121eaa", w + 1.15)
      pen(ctx, path, "#ffa579ed", w)
      pen(ctx, focus, "#76283d", 5)
      pen(ctx, focus, "#fff0a9", 3.3)
    }
    if (points.length) {
      const ratio = smooth(900, 12500, view.range)
      const radius = 11.6 - 7.3 * ratio
      const scale = relief ? reliefScale(view.range) * (1 - smooth(3900, 9500, view.range)) : 0
      const cell = radius * 2.7
      const taken = new Map<number, Pin>()
      const add = (item: Discovery) => {
        if (item.trace) return
        const focus = selected === item
        const { lon, lat } = item
        if (scope < Math.PI && angular(item, view.origin) > scope) return
        const { x, y, facing, visible } = view.project(lon, lat, scale ? tiles.elevation(item) * scale : 0)
        if (!visible || facing < 0.045 || x < -12 || y < -12 || x > view.width + 12 || y > view.height + 12)
          return
        const key = Math.floor(x / cell) + 65536 * Math.floor(y / cell)
        const r = focus ? 14 : radius
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const other = taken.get(key + i + 65536 * j)
            if (other && Math.hypot(other.x - x, other.y - y) < r + other.radius + 3) return
          }
        const pin = { x, y, radius: r, item }
        taken.set(key, pin)
        this.pins.push(pin)
        const hot = hover === item
        glyph(ctx, hot ? { ...pin, radius: Math.max(12, r) } : pin, focus || hot)
      }
      if (selected) add(selected)
      for (const item of points) if (item !== selected) add(item)
    }
    ctx.restore()
  }
}
