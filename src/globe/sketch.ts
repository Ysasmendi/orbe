import { categories } from "../atlas.ts"
import { smooth } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import { lengths } from "../trace.ts"
import type { Exchange } from "../trace.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"
import type { Tracer } from "./tracer.ts"

export const gainColors = ["#c97a1e", "#5b8def"] as const
export const rivalColor = "#dcb8ff"

type Project = (points: Point[]) => { path: Path2D }
type Dot = (p: Position) => { x: number; y: number; visible: boolean }

function stroke(ctx: CanvasRenderingContext2D, path: Path2D, color: string, width: number, alpha = 1) {
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke(path)
  ctx.globalAlpha = 1
}

// One path per country: neighbouring rows share an edge, and filling them
// together leaves no seams.
function land({ strips }: Exchange, dot: Dot) {
  const path = new Path2D()
  for (const { lat, height, from, to } of strips) {
    const steps = Math.min(24, Math.max(1, Math.ceil((to - from) / 0.6)))
    const points = []
    for (let i = 0; i <= steps; i++)
      points.push(dot({ lon: from + ((to - from) * i) / steps, lat: lat + height / 2 }))
    for (let i = steps; i >= 0; i--)
      points.push(dot({ lon: from + ((to - from) * i) / steps, lat: lat - height / 2 }))
    if (points.some((p) => !p.visible)) continue
    points.forEach(({ x, y }, i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
    path.closePath()
  }
  return path
}

function upTo(points: Point[], km: number): Point[] {
  const at = lengths(points)
  const i = at.findIndex((d) => d > km)
  if (i < 0) return points
  const t = (km - at[i - 1]) / (at[i] - at[i - 1] || 1)
  const [x, y] = points[i - 1],
    [u, v] = points[i]
  return [...points.slice(0, i), [x + (u - x) * t, y + (v - y) * t]]
}

export function drawSketch(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  tracer: Tracer,
) {
  const { line, result, closed } = tracer.snapshot()
  const { route, rival } = tracer
  const scale = relief ? view.overlayScale : 0
  const dot: Dot = (p) => view.project(p.lon, p.lat, scale ? tiles.displayedElevation(p) * scale : 0)
  ctx.save()
  if (result) {
    const progress = tracer.progress()
    const fade = smooth(0.62, 1, progress)
    if (fade)
      result.gains.forEach((gain, i) => {
        ctx.globalAlpha = 0.46 * fade
        ctx.fillStyle = gainColors[i]
        ctx.fill(land(gain, dot))
      })
    ctx.globalAlpha = 1
    if (rival) {
      const { path } = project(rival)
      stroke(ctx, path, "#160b26", 4.4, 0.7)
      ctx.setLineDash([2, 6])
      stroke(ctx, path, rivalColor, 2.6)
      ctx.setLineDash([])
    }
    const drawn = project(line).path
    stroke(ctx, drawn, "#081425", 5, 0.8)
    ctx.setLineDash([9, 6])
    stroke(ctx, drawn, "#fff8e8", 2.7)
    ctx.setLineDash([])
    let left = route.km * smooth(0, 0.75, progress)
    const parts = []
    for (const { type, points } of route.parts) {
      if (left <= 0) break
      const km = lengths(points).at(-1)!
      parts.push({ type, path: project(left < km ? upTo(points, left) : points).path })
      left -= km
    }
    for (const { path } of parts) stroke(ctx, path, "#061222", 6.2, 0.75)
    for (const { path, type } of parts) stroke(ctx, path, categories[type].color, 3.8)
  } else if (line.length) {
    const { path } = project(line)
    stroke(ctx, path, "#081425", 6, 0.75)
    stroke(ctx, path, "#fff8e8", 3.2)
  }
  const [start, end] = tracer.ends
  const pin = ([lon, lat]: Point, waiting: boolean) => {
    const p = dot({ lon, lat })
    if (!p.visible) return
    if (waiting) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 17, 0, Math.PI * 2)
      ctx.fillStyle = "#ffda9330"
      ctx.fill()
      ctx.strokeStyle = "#ffda93b8"
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2)
    ctx.fillStyle = "#ffda93"
    ctx.fill()
    ctx.strokeStyle = "#0b1829"
    ctx.lineWidth = 2.2
    ctx.stroke()
  }
  pin(start, tracer.untouched)
  pin(end, !closed)
  if (line.length && !closed) {
    const [lon, lat] = tracer.tip
    const p = dot({ lon, lat })
    if (p.visible) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2)
      ctx.fillStyle = "#fff"
      ctx.fill()
      ctx.strokeStyle = "#0b1829"
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
  }
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.lineJoin = "round"
  for (const { name, place } of tracer.spots) {
    const p = dot(place)
    if (!p.visible) continue
    ctx.font = "500 " + (view.width < 730 ? 16 : 21) + "px 'Source Serif 4 Variable', Georgia, serif"
    ctx.strokeStyle = "#081425b8"
    ctx.lineWidth = 4.5
    ctx.strokeText(name, p.x, p.y)
    ctx.fillStyle = "#fcf4e2"
    ctx.fillText(name, p.x, p.y)
  }
  ctx.restore()
}
