import { categories, hasCountry, types } from "../atlas.ts"
import type { Areas, Atlas, Category, Segment, Selection } from "../atlas.ts"
import { angular, clamp, geographic, R, RAD, smooth, unit, wrap } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { Pixel, Projection, Viewport } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

import type { Discovery, Overlay } from "../layers.ts"
import { OverlayPainter, nearest } from "./overlays.ts"
import type { Projected, HitArea } from "./overlays.ts"
import { casing, chosen } from "../palette.ts"
import { drawSketch } from "./sketch.ts"
import type { Pilot } from "./pilot.ts"
import type { Signs } from "./signs.ts"
import type { Tracer } from "./tracer.ts"
import { drawWorld } from "./worldmap.ts"
import { drawAges, side } from "./ages.ts"
import type { Machine } from "../time/machine.ts"
import type { Lab } from "../worlds/lab.ts"
import { drawVeil } from "./veil.ts"
import { Veil } from "../invisible/veil.ts"
import { drawMosaic } from "./mosaic.ts"
import { Mosaic } from "../themes/mosaic.ts"
import { drawMarch } from "./campaign.ts"
import { March } from "../campaigns/march.ts"
import { drawQuest } from "./questmap.ts"
import type { Sketch } from "../quest/sketch.ts"
import { drawFilm } from "../films/paint.ts"
import type { Scenery } from "../films/director.ts"
import { drawBoard } from "./boardmap.ts"
import type { Board } from "../studio/board.ts"
import { drawSky } from "./skymarks.ts"
import type { SkyClock } from "../sky/clock.ts"

type Knot = [number, number, number, number, number]

export type BorderStyle = {
  enabled: boolean
  shown: Category[]
  byOrigin?: boolean
  selection?: Selection
  hover?: Segment
  overlay?: Overlay
  cursor?: Position
  hotspot?: Discovery
  tracer?: Tracer
  world?: Lab | Veil | Mosaic | March
  readingArea?: Viewport
  machine?: Machine
  quest?: Sketch
  film?: Scenery
  sky?: SkyClock
  relief: boolean
}

function prepare(points: Point[], tolerance: number) {
  const knots: Knot[] = []
  let x0 = 1,
    y0 = 1,
    z0 = 1,
    x1 = -1,
    y1 = -1,
    z1 = -1
  const add = (lon: number, lat: number) => {
    const [x, y, z] = unit(lon, lat)
    knots.push([lon, lat, x, y, z])
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    z0 = Math.min(z0, z)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
    z1 = Math.max(z1, z)
  }
  for (let i = 0; i < points.length; i++) {
    const [lon, lat] = points[i]
    if (knots.length) {
      const [x, y] = knots[knots.length - 1]
      const dx = wrap(lon - x),
        dy = lat - y
      if (i + 1 < points.length && dx * dx + dy * dy < tolerance * tolerance) continue
      const count = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / Math.max(0.05, tolerance * 5))
      for (let j = 1; j < count; j++) add(x + (dx * j) / count, y + (dy * j) / count)
    }
    add(lon, lat)
  }
  // Caching a three-dimensional bound avoids sampling the DEM for
  // thousands of off-screen vertices, even across the antimeridian.
  return {
    knots,
    x: (R * (x0 + x1)) / 2,
    y: (R * (y0 + y1)) / 2,
    z: (R * (z0 + z1)) / 2,
    radius: (R * Math.hypot(x1 - x0, y1 - y0, z1 - z0)) / 2,
  }
}

function drawPath(ctx: CanvasRenderingContext2D, path: Path2D, color: string, width: number, alpha: number) {
  if (alpha <= 0) return
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke(path)
}

export class Boundaries {
  private ctx: CanvasRenderingContext2D
  readonly overlays = new OverlayPainter()
  private visible: Projected<Segment>[] = []
  private skyline = -Infinity
  private geometry = new WeakMap<Point[], ReturnType<typeof prepare>>()
  private regional = new WeakMap<Point[], ReturnType<typeof prepare>>()
  private full = new WeakMap<Point[], ReturnType<typeof prepare>>()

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

  private path(points: Point[], v: Projection, tiles: TileCache, relief: boolean, hit?: HitArea) {
    const overview = v.range > 8500
    const regional = v.range > 1200
    const map = overview ? this.geometry : regional ? this.regional : this.full
    let prepared = map.get(points)
    if (!prepared) {
      prepared = prepare(points, overview ? 0.107 : regional ? 0.014 : 0)
      map.set(points, prepared)
    }
    const path = new Path2D()
    const scale = relief ? v.overlayScale : 0
    const { knots, x, y, z, radius } = prepared
    const margin = 9 * scale + (28 * v.range) / v.focal
    if (v.visibleDepth(x, y, z, radius + margin) === undefined) return { path, complete: false }
    let active = false,
      complete = true,
      px = 0,
      py = 0
    const visibility = v.range < 1600 ? (v.range / R) * 2.7 + 0.018 : Math.PI
    const minimum = Math.cos(visibility)
    const [nx, ny, nz] = v.normal
    const vertex = (lon: number, lat: number, x: number, y: number, z: number) => {
      const km = scale ? tiles.displayedElevation({ lon, lat }) * scale : 0
      const projected = v.projectUnit(x, y, z, km)
      if (!projected.visible || projected.facing < 0.026 || (tiles.sight && !tiles.sight(lon, lat, km))) {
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
    const step = scale && v.range < 5200 ? Math.max(0.00038, (v.range * 5) / (v.focal * R * RAD)) : Infinity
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
        const dx = wrap(lon - u),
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

  /** From the air the lines stand on the ground and only names are drawn. */
  sign(signs: Signs, view: Projection, pilot: Pilot, ground: (p: Position) => number) {
    this.visible = []
    signs.draw(this.ctx, view, pilot, ground)
  }

  draw(atlas: Atlas | undefined, areas: Areas, view: Projection, tiles: TileCache, style: BorderStyle) {
    this.drawBorders(atlas, areas, view, tiles, style)
    const project = (points: Point[]) => this.path(points, view, tiles, style.relief)
    if (style.sky) drawSky(this.ctx, view, project, style.sky)
    if (style.film) drawFilm(this.ctx, view, tiles, project, style.relief, style.film)
  }

  private drawBorders(
    atlas: Atlas | undefined,
    areas: Areas,
    view: Projection,
    tiles: TileCache,
    style: BorderStyle,
  ) {
    const ctx = this.ctx
    const { enabled, shown, selection, hover, relief } = style
    ctx.clearRect(0, 0, view.width, view.height)
    this.visible = []
    if (style.tracer) {
      const project = (points: Point[]) => this.path(points, view, tiles, relief)
      return drawSketch(ctx, view, tiles, project, relief, style.tracer)
    }
    if (style.quest) {
      const project = (points: Point[]) => this.path(points, view, tiles, relief)
      return drawQuest(ctx, view, tiles, project, relief, style.quest)
    }
    if (style.world) {
      const project = (points: Point[]) => this.path(points, view, tiles, relief)
      const { world } = style
      if (world instanceof Veil) return drawVeil(ctx, view, tiles, project, relief, world)
      if (world instanceof March)
        return drawMarch(ctx, view, tiles, project, relief, world, style.readingArea)
      if (world instanceof Mosaic) return drawMosaic(ctx, view, tiles, project, relief, world)
      return drawWorld(ctx, view, tiles, project, relief, world)
    }
    const extras = (overlay = style.overlay) =>
      this.overlays.draw(
        ctx,
        view,
        tiles,
        atlas,
        (points, hit) => this.path(points, view, tiles, relief, hit),
        relief,
        overlay,
        style.hotspot,
      )
    const { overlay, machine } = style
    if (overlay?.epoch?.year && machine && !overlay.scene) {
      const { right, split, ruler } = machine.labels() ?? {}
      if (right && split !== undefined) {
        const { epoch } = overlay
        ctx.save()
        side(ctx, view, split, false)
        extras()
        ctx.restore()
        ctx.save()
        side(ctx, view, split, true)
        extras({ ...overlay, epoch: { ...epoch, year: right.year }, snapshot: right, territory: ruler })
        ctx.restore()
      } else extras()
      return drawAges(ctx, view, tiles, relief, machine)
    }
    if (!atlas || !enabled || style.overlay?.epoch?.year) return extras()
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
    const close = 1 - smooth(24, 480, view.range)
    const lineWidth = (2.65 - far * 0.82 - close * 0.71) * clamp(view.width / 680, 0.76, 1)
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
      ctx.fillStyle = chosen.fill
      ctx.fill(fill, "evenodd")
      const shown = smooth(180, 1100, view.range)
      drawPath(ctx, exterior, casing, 2.9, 0.5 * shown)
      drawPath(ctx, exterior, chosen.line, 1.3, 0.85 * shown)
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
      const hit: Projected<Segment> = {
        section,
        coordinates: [],
        box: [Infinity, Infinity, -Infinity, -Infinity],
      }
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
      const width = lineWidth + (rank === 2 ? 1.3 + 0.35 * close : 0)
      const opacity =
        (rank === 0 ? 0.34 : rank === 1 && contrast ? 0.64 : 1) *
        (style.overlay?.faults.length || style.overlay?.points.length ? 0.65 : 1) *
        (style.film ? 0.5 : 1)
      const backing = new Path2D()
      for (const g of group) backing.addPath(g.path)
      // The wide pass quietens bright snow and sand around the line. The
      // narrow one gives it an edge.
      drawPath(ctx, backing, casing, width + 5 - 1.5 * close, opacity * 0.2)
      drawPath(ctx, backing, casing, width + 2 - 0.5 * close, opacity * (0.7 + 0.12 * close))
      for (const { path, type } of group) {
        drawPath(ctx, path, categories[type].color, width, opacity)
      }
    }
    if (hovered && hover) {
      const type = style.byOrigin ? atlas.borders[hover.pair].origin : hover.type
      drawPath(ctx, hovered, casing, lineWidth + 4, 0.7)
      drawPath(ctx, hovered, categories[type].color, lineWidth + 2, 1)
      drawPath(ctx, hovered, "#fff", 0.8, 0.85)
    }
    ctx.globalAlpha = 1
    // A ground overlay should vanish into the atmospheric perspective, not
    // project bright, full-width lines over the peaks on a grazing pass.
    this.skyline = -Infinity
    if (view.range < 1500) {
      const cosine = view.normal.reduce((a, b, i) => a + b * view.back[i], 0)
      const span = (view.focal * cosine) / Math.sqrt(Math.max(0.0001, 1 - cosine * cosine))
      this.skyline = view.cy - span * 0.68
      if (this.skyline < view.height && view.cy - span * 0.12 > 0) {
        const fade = ctx.createLinearGradient(0, this.skyline, 0, view.cy - span * 0.12)
        fade.addColorStop(0, "#0000")
        fade.addColorStop(0.52, "#0006")
        fade.addColorStop(1, "#000")
        ctx.save()
        ctx.globalCompositeOperation = "destination-in"
        ctx.fillStyle = fade
        ctx.fillRect(0, 0, view.width, view.height)
        ctx.restore()
      }
    }
    extras()
    if (style.cursor) {
      const p = style.cursor
      const { x, y, visible } = view.project(
        p.lon,
        p.lat,
        relief ? tiles.displayedElevation(p) * view.overlayScale : 0,
      )
      if (visible) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(x, y, 7, 0, Math.PI * 2)
        ctx.fillStyle = "#091d34cc"
        ctx.fill()
        ctx.lineWidth = 1.5
        ctx.strokeStyle = "#fffbe0"
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(x, y, 3.2, 0, Math.PI * 2)
        ctx.fillStyle = "#ffd78c"
        ctx.fill()
        ctx.restore()
      }
    }
  }
  /** The marks of a visitor's story, over whichever map is below. */
  sketch(view: Projection, tiles: TileCache, relief: boolean, board: Board) {
    const project = (points: Point[]) => this.path(points, view, tiles, relief)
    drawBoard(this.ctx, view, tiles, project, relief, board)
  }
  near(point: Pixel, radius = 7) {
    return point.y < this.skyline ? undefined : nearest(this.visible, point, radius)
  }
}
