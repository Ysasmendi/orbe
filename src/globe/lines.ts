import { categories, hasCountry, types } from "../atlas.ts"
import type { Areas, Atlas, Category, Segment, Selection } from "../atlas.ts"
import { angular, clamp, geographic, R, RAD, smooth, unit } from "../geo.ts"
import type { Point } from "../geo.ts"
import { reliefScale } from "./camera.ts"
import type { Pixel, Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

type Knot = [number, number, number, number, number]
type Projected = { section: Segment; coordinates: number[]; box: number[] }
export type BorderStyle = {
  enabled: boolean
  shown: Category[]
  byOrigin?: boolean
  selection?: Selection
  hover?: Segment
  relief: boolean
}

function prepare(points: Point[], tolerance: number) {
  const knots: Knot[] = []
  const add = (lon: number, lat: number) => knots.push([lon, lat, ...unit(lon, lat)])
  for (let i = 0; i < points.length; i++) {
    const [lon, lat] = points[i]
    if (knots.length) {
      const [x, y] = knots[knots.length - 1]
      const dx = lon - x,
        dy = lat - y
      if (i + 1 < points.length && dx * dx + dy * dy < tolerance * tolerance) continue
      const count = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / Math.max(0.05, tolerance * 5))
      for (let j = 1; j < count; j++) add(x + (dx * j) / count, y + (dy * j) / count)
    }
    add(lon, lat)
  }
  return knots
}

function drawPath(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  color: string,
  width: number,
  alpha: number,
  glow = false,
) {
  if (alpha <= 0) return
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  if (glow) {
    ctx.shadowColor = color
    ctx.shadowBlur = 6
  }
  ctx.stroke(path)
  if (glow) ctx.shadowBlur = 0
}

export class Boundaries {
  private ctx: CanvasRenderingContext2D
  private visible: Projected[] = []
  private geometry = new WeakMap<Point[], Knot[]>()
  private regional = new WeakMap<Point[], Knot[]>()
  private full = new WeakMap<Point[], Knot[]>()

  constructor(canvas: HTMLCanvasElement, software = false) {
    // Software WebGL drivers are very slow at tessellating thousands of
    // tiny path segments. Prefer the CPU rasterizer on those systems.
    this.ctx = canvas.getContext("2d", { willReadFrequently: software })!
  }

  resize(w: number, h: number, ratio: number) {
    this.ctx.canvas.width = Math.round(w * ratio)
    this.ctx.canvas.height = Math.round(h * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.ctx.lineJoin = "round"
    this.ctx.lineCap = "round"
  }

  private path(points: Point[], v: Projection, tiles: TileCache, relief: boolean, hit?: Projected) {
    const overview = v.range > 8500
    const regional = v.range > 1200
    const map = overview ? this.geometry : regional ? this.regional : this.full
    let knots = map.get(points)
    if (!knots) {
      knots = prepare(points, overview ? 0.107 : regional ? 0.014 : 0)
      map.set(points, knots)
    }
    const path = new Path2D()
    const scale = relief ? reliefScale(v.range) : 0
    let active = false,
      complete = true,
      px = 0,
      py = 0
    const sampling = smooth(3900, 9500, v.range)
    const visibility = v.range < 1600 ? (v.range / R) * 2.7 + 0.018 : Math.PI
    const minimum = Math.cos(visibility)
    const [nx, ny, nz] = v.normal
    const vertex = (lon: number, lat: number, x: number, y: number, z: number) => {
      const km = scale && sampling < 1 ? tiles.elevation({ lon, lat }) * scale * (1 - sampling) : 0
      const projected = v.projectUnit(x, y, z, km)
      if (!projected.visible || projected.facing < 0.026) {
        active = false
        complete = false
        return
      }
      const u = projected.x,
        w = projected.y
      if (!active) {
        path.moveTo(u, w)
        active = true
      } else {
        path.lineTo(u, w)
        if (
          hit &&
          Math.min(px, u) < v.width + 14 &&
          Math.max(px, u) > -14 &&
          Math.min(py, w) < v.height + 14 &&
          Math.max(py, w) > -14
        ) {
          const b = hit.box
          b[0] = Math.min(b[0], px, u)
          b[1] = Math.min(b[1], py, w)
          b[2] = Math.max(b[2], px, u)
          b[3] = Math.max(b[3], py, w)
          hit.coordinates.push(px, py, u, w)
        }
      }
      px = u
      py = w
    }
    // At low altitude a single source edge may span the whole screen. Trace
    // the surface every few pixels to follow the valleys between vertices.
    const step = scale && v.range < 1200 ? Math.max(0.00038, (v.range * 5) / (v.focal * R * RAD)) : Infinity
    const nearby = Math.cos((v.range / R) * 2.8 + 0.002)
    for (let i = 0; i < knots.length; i++) {
      const [lon, lat, x, y, z] = knots[i]
      const dot = x * nx + y * ny + z * nz
      if (dot < minimum) {
        active = false
        complete = false
        continue
      }
      if (i && step < Infinity && dot > nearby) {
        const [u, w] = knots[i - 1]
        const dx = lon - u,
          dy = lat - w
        const n = Math.ceil(Math.hypot(dx * Math.cos(lat * RAD), dy) / step)
        for (let j = 1; j < n; j++) {
          const a = u + (dx * j) / n,
            b = w + (dy * j) / n
          vertex(a, b, ...unit(a, b))
        }
      }
      vertex(lon, lat, x, y, z)
    }
    return { path, complete }
  }

  draw(atlas: Atlas | undefined, areas: Areas, view: Projection, tiles: TileCache, style: BorderStyle) {
    const ctx = this.ctx
    const { enabled, shown, selection, hover, relief } = style
    ctx.clearRect(0, 0, view.width, view.height)
    this.visible = []
    if (!atlas || !enabled) return
    const far = smooth(1300, 22000, view.range)
    const selectedCountry = selection?.kind === "country" ? selection.id : undefined
    const selectedPair = selection?.kind === "border" ? selection.id : undefined
    const sectionIndex = selection?.kind === "border" ? selection.section : undefined
    const contrast = selection !== undefined
    const horizon = Math.acos(Math.min(1, R / Math.hypot(...view.eye)))
    const maxAngle = Math.min(
      (view.range / R) * 2.7 + 0.08,
      horizon + angular(view.origin, geographic(...view.eye)) + 0.04,
    )
    const lineWidth = (2.65 - far * 0.82) * clamp(view.width / 680, 0.76, 1)
    if (selectedCountry) {
      const exterior = new Path2D(),
        fill = new Path2D()
      for (const polygon of areas)
        if (polygon.code === selectedCountry) {
          for (const ring of polygon.rings) {
            const { path, complete } = this.path(ring, view, tiles, relief)
            if (complete) fill.addPath(path)
            exterior.addPath(path)
          }
        }
      ctx.fillStyle = "rgba(255,215,130,0.11)"
      ctx.fill(fill, "evenodd")
      drawPath(ctx, exterior, "#ffe1a0", 1.3, 0.88 * smooth(180, 1100, view.range), true)
    }
    const groups = new Map<string, { path: Path2D; type: Category; rank: number }>()
    let hovered: Path2D | undefined
    for (const section of atlas.sections) {
      const { frame, pair } = section
      const type = style.byOrigin ? atlas.borders[pair].origin : section.type
      if (!shown.includes(type)) continue
      const focused =
        (selectedCountry && hasCountry(atlas.borders[pair], selectedCountry)) ||
        (selectedPair === pair && (sectionIndex === undefined || section.index === sectionIndex))
      if (!focused && (section.km * view.focal) / view.range < 0.7) continue
      if (maxAngle < Math.PI && angular(frame, view.origin) > maxAngle + frame.span / R) continue
      const hit: Projected = { section, coordinates: [], box: [Infinity, Infinity, -Infinity, -Infinity] }
      const { path } = this.path(section.points, view, tiles, relief, hit)
      if (!hit.coordinates.length) continue
      this.visible.push(hit)
      const rank = focused ? 2 : contrast && selectedPair !== pair ? 0 : 1
      const key = type + rank
      let group = groups.get(key)
      if (!group) {
        group = { type, path: new Path2D(), rank }
        groups.set(key, group)
      }
      group.path.addPath(path)
      if (hover === section) hovered = path
    }
    for (const rank of [0, 1, 2]) {
      const group = types.map((t) => groups.get(t + rank)).filter((g) => g !== undefined)
      if (!group.length) continue
      const width = lineWidth + (rank === 2 ? 1.15 : 0)
      const opacity = rank === 0 ? 0.34 : rank === 1 && contrast ? 0.64 : 1
      const backing = new Path2D()
      for (const g of group) backing.addPath(g.path)
      drawPath(ctx, backing, "#071627", width + 1.6, opacity * 0.65)
      for (const { path, type } of group) {
        drawPath(ctx, path, categories[type].color, width, opacity, rank === 2)
      }
    }
    if (hovered && hover) {
      const type = style.byOrigin ? atlas.borders[hover.pair].origin : hover.type
      drawPath(ctx, hovered, categories[type].color, lineWidth + 2, 1, true)
      drawPath(ctx, hovered, "#fff", 0.8, 0.85)
    }
    ctx.globalAlpha = 1
  }

  near({ x, y }: Pixel, radius = 7) {
    let candidate: Segment | undefined
    let best = radius * radius
    for (const { coordinates: pts, box, section } of this.visible) {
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
}
