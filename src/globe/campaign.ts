import { campaign, casing } from "../palette.ts"
import type { March, Road, Sign } from "../campaigns/march.ts"
import type { Side } from "../campaigns/model.ts"
import { clamp, smooth } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { Projection, Viewport } from "./camera.ts"
import { drawMosaic } from "./mosaic.ts"
import type { Box } from "./mosaic.ts"
import type { TileCache } from "./tiles.ts"

type Project = (points: Point[]) => { path: Path2D }
type Dot = { x: number; y: number }
const SERIF = "'Source Serif 4 Variable', Georgia, serif"
const SANS = "'Manrope Variable', system-ui, sans-serif"
const PAPER = "#fbf5e8"
const FULL = Math.PI * 2
const lineOf = (side: Side = "own") => campaign.line[side]
/** Width of the largest army, in pixels. */
const WIDEST = 24

/** The part of a road that is walked, in pieces that the horizon cuts. */
function pieces(road: Road, walked: number, dot: (p: Position) => Dot | undefined) {
  const parts: { at: Dot; people: number }[][] = []
  let part: (typeof parts)[number] | undefined
  let head: { at: Dot; angle: number } | undefined
  const { curve, along, people } = road
  for (let i = 0; i < curve.length; i++) {
    if (i && along[i - 1] >= walked) break
    let [lon, lat] = curve[i],
      crowd = people?.[i] ?? 0
    if (i && along[i] > walked) {
      const f = (walked - along[i - 1]) / (along[i] - along[i - 1])
      const [x, y] = curve[i - 1]
      lon = x + (lon - x) * f
      lat = y + (lat - y) * f
      if (people) crowd = people[i - 1] + (people[i] - people[i - 1]) * f
    }
    const at = dot({ lon, lat })
    if (!at) {
      part = undefined
      head = undefined
      continue
    }
    if (!part) parts.push((part = []))
    const last = part.at(-1)?.at
    if (last && Math.hypot(at.x - last.x, at.y - last.y) > 0.4)
      head = { at, angle: Math.atan2(at.y - last.y, at.x - last.x) }
    part.push({ at, people: crowd })
  }
  return { parts, head }
}

/** The road as a line, or as a band as wide as the army. */
function shape(parts: ReturnType<typeof pieces>["parts"], width?: (people: number) => number) {
  const path = new Path2D()
  for (const part of parts) {
    if (!width) {
      part.forEach(({ at }, i) => (i ? path.lineTo(at.x, at.y) : path.moveTo(at.x, at.y)))
      continue
    }
    part.forEach(({ at, people }, i) => {
      const r = width(people) / 2
      path.moveTo(at.x + r, at.y)
      // The same turn as the band, or one would cut a hole in the other.
      path.arc(at.x, at.y, r, 0, FULL, true)
      if (!i) return
      const { at: from, people: crowd } = part[i - 1]
      const long = Math.hypot(at.x - from.x, at.y - from.y)
      if (!long) return
      const nx = -(at.y - from.y) / long,
        ny = (at.x - from.x) / long,
        s = width(crowd) / 2
      path.moveTo(from.x + nx * s, from.y + ny * s)
      path.lineTo(at.x + nx * r, at.y + ny * r)
      path.lineTo(at.x - nx * r, at.y - ny * r)
      path.lineTo(from.x - nx * s, from.y - ny * s)
      path.closePath()
    })
  }
  return path
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  road: Road,
  walked: number,
  strength: number,
  dot: (p: Position) => Dot | undefined,
  widest: number,
) {
  const { parts, head } = pieces(road, walked, dot)
  if (!parts.length) return
  const colour = lineOf(road.side)
  ctx.save()
  if (road.people) {
    const width = (people: number) => Math.max(1.6, (people / widest) * WIDEST)
    ctx.globalAlpha = strength
    ctx.fillStyle = casing
    ctx.fill(shape(parts, (people) => width(people) + 2.4))
    ctx.fillStyle = colour
    ctx.fill(shape(parts, width))
  } else {
    const path = shape(parts)
    const width = road.rival ? 1.7 : 3
    if (road.loose) ctx.setLineDash(road.rival ? [2, 6] : [9, 7])
    ctx.strokeStyle = casing
    ctx.lineWidth = width + 2.8
    ctx.globalAlpha = strength * 0.72
    ctx.stroke(path)
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    ctx.globalAlpha = strength
    ctx.stroke(path)
  }
  if (head && strength > 0.8 && !(road.people && walked >= 1)) {
    ctx.setLineDash([])
    ctx.translate(head.at.x, head.at.y)
    ctx.rotate(head.angle)
    const size = road.rival ? 6 : 9
    ctx.beginPath()
    ctx.moveTo(size, 0)
    ctx.lineTo(-size * 0.75, size * 0.72)
    ctx.lineTo(-size * 0.35, 0)
    ctx.lineTo(-size * 0.75, -size * 0.72)
    ctx.closePath()
    ctx.lineWidth = 2.6
    ctx.strokeStyle = casing
    ctx.stroke()
    ctx.fillStyle = walked < 1 ? PAPER : colour
    ctx.fill()
  }
  ctx.restore()
}

/** Every kind has its own shape, so that colour is never the only clue. */
function drawSign(ctx: CanvasRenderingContext2D, sign: Sign, { x, y }: Dot, alpha: number, radius: number) {
  const colour = sign.side ? lineOf(sign.side) : PAPER
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.lineJoin = "round"
  ctx.lineCap = "round"
  if (sign.size) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, FULL)
    ctx.globalAlpha = alpha * 0.62
    ctx.fillStyle = colour
    ctx.fill()
    ctx.globalAlpha = alpha
    ctx.lineWidth = 1.3
    ctx.strokeStyle = casing
    ctx.stroke()
    ctx.restore()
    return
  }
  if (sign.kind === "battle") {
    ctx.beginPath()
    ctx.arc(0, 0, 9.5, 0, FULL)
    ctx.fillStyle = casing
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = colour
    ctx.stroke()
    // Two crossed swords.
    ctx.beginPath()
    for (const s of [1, -1]) {
      ctx.moveTo(-4.4 * s, -4.4)
      ctx.lineTo(4 * s, 4)
      ctx.moveTo(1.1 * s, 4.3)
      ctx.lineTo(4.3 * s, 1.1)
    }
    ctx.lineWidth = 1.7
    ctx.stroke()
  } else if (sign.kind === "siege") {
    // A tower.
    ctx.beginPath()
    ctx.moveTo(-7, 7)
    for (const [u, v] of [
      [-7, -7],
      [-3.4, -7],
      [-3.4, -3.6],
      [-1.6, -3.6],
      [-1.6, -7],
      [1.6, -7],
      [1.6, -3.6],
      [3.4, -3.6],
      [3.4, -7],
      [7, -7],
      [7, 7],
    ])
      ctx.lineTo(u, v)
    ctx.closePath()
    ctx.lineWidth = 3
    ctx.strokeStyle = casing
    ctx.stroke()
    ctx.fillStyle = colour
    ctx.fill()
  } else if (sign.kind === "pass") {
    ctx.beginPath()
    ctx.moveTo(0, -7)
    ctx.lineTo(7, 5.4)
    ctx.lineTo(-7, 5.4)
    ctx.closePath()
    ctx.lineWidth = 3
    ctx.strokeStyle = casing
    ctx.stroke()
    ctx.fillStyle = colour
    ctx.fill()
  } else if (sign.kind === "event") {
    ctx.rotate(Math.PI / 4)
    ctx.beginPath()
    ctx.rect(-5, -5, 10, 10)
    ctx.lineWidth = 3
    ctx.strokeStyle = casing
    ctx.stroke()
    ctx.fillStyle = colour
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.arc(0, 0, 4.6, 0, FULL)
    ctx.lineWidth = 3
    ctx.strokeStyle = casing
    ctx.stroke()
    ctx.fillStyle = colour
    ctx.fill()
  }
  ctx.restore()
}

type Label = { box: Box; sign: Sign; alpha: number; note?: string; faint: boolean }
const covered = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const nameFont = (faint: boolean) => (faint ? `600 11.5px ${SANS}` : `650 15px ${SERIF}`)
const noteFont = `620 11.5px ${SANS}`

/** The territories, the roads and places of every stage until now, and the
 * march of the one that is open. */
export function drawMarch(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  march: March,
  area?: Viewport,
) {
  const { stage, before } = march.snapshot()
  const { roads, signs, walked, terrain, campaign: tale } = march
  const scale = relief ? view.overlayScale : 0
  const dot = (p: Position) => {
    const at = view.project(p.lon, p.lat, scale ? tiles.displayedElevation(p) * scale : 0)
    return at.visible && at.facing > 0.04 ? at : undefined
  }
  const widest = tale.widest ?? 1
  const cover = !stage
  const biggest = Math.max(1, ...signs.flat().map(({ size = 0 }) => size))
  const radius = ({ size }: Sign) =>
    size ? Math.sqrt(size / biggest) * clamp(Math.min(view.width, view.height) / 30, 15, 26) : 9

  // What is on the map, the newest first. A place appears only once.
  type Seen = { sign: Sign; at: Dot; alpha: number; now: boolean }
  const seen: Seen[] = []
  const known = new Set<string>()
  for (let i = cover ? signs.length - 1 : stage - 1; i >= 0; i--) {
    const now = i === stage - 1
    for (const sign of signs[i]) {
      if (before && !now) continue
      if (cover && sign.size && signs[i].length > 12 && i) continue
      const key = sign.at.map((n) => n.toFixed(1)).join()
      if (known.has(key)) continue
      const alpha = now ? smooth(sign.reached, sign.reached + 0.04, walked + (sign.reached ? 0 : 0.04)) : 1
      if (!alpha) continue
      const at = dot({ lon: sign.at[0], lat: sign.at[1] })
      if (!at || at.x < -20 || at.y < -20 || at.x > view.width + 20 || at.y > view.height + 20) continue
      known.add(key)
      seen.push({ sign, at, alpha: now || cover ? alpha : 0.5, now: now || cover })
    }
  }

  // Names go first, because those of the territories make room for them.
  const taken: Box[] = seen
    .filter(({ sign, now }) => now && !sign.size)
    .map(({ at }) => ({ x: at.x - 9, y: at.y - 9, w: 18, h: 18 }))
  const labels: Label[] = []
  // Fit names between the story, playback controls and the compass. When the
  // controls are hidden the whole canvas is available again.
  const leftEdge = area ? area.x - area.width / 2 : 4
  const rightEdge = area ? area.x + area.width / 2 : view.width - 4
  const topEdge = area ? area.y - area.height / 2 : 4
  const bottomEdge = area ? area.y + area.height / 2 : view.height - 4
  ctx.save()
  const rank = ({ sign: { kind }, now }: Seen) =>
    (now ? 0 : 10) + (kind === "battle" || kind === "siege" ? 0 : kind === "city" ? 2 : 1)
  for (const { sign, at, alpha, now } of [...seen].sort((a, b) => rank(a) - rank(b))) {
    if (!sign.name || (cover && labels.some((l) => l.sign.name === sign.name))) continue
    const faint = !now
    ctx.font = nameFont(faint)
    const wide = ctx.measureText(sign.name).width
    const r = (faint ? 6 : radius(sign)) + 5
    const fit = (note?: string) => {
      ctx.font = noteFont
      const w = Math.max(wide, note ? ctx.measureText(note).width : 0) + 4,
        h = (faint ? 14 : 18) + (note ? 15 : 0)
      const { x, y } = at
      const spots = [
        [x + r, y - h / 2],
        [x - r - w, y - h / 2],
        [x - w / 2, y - r - h],
        [x - w / 2, y + r],
        [x + r * 0.7, y - r * 0.6 - h],
        [x + r * 0.7, y + r * 0.6],
        [x - r * 0.7 - w, y - r * 0.6 - h],
        [x - r * 0.7 - w, y + r * 0.6],
      ]
      return spots
        .map(([left, top], order) => {
          const box = { x: left, y: top, w, h }
          const own = taken.reduce((sum, other) => sum + covered(box, other), 0)
          const out = left < leftEdge || top < topEdge || left + w > rightEdge || top + h > bottomEdge
          return { box, cost: out ? Infinity : own + order * 0.01, free: !out && own === 0 }
        })
        .sort((a, b) => a.cost - b.cost)[0]
    }
    let note = faint || cover ? undefined : sign.note
    let best = fit(note)
    if (!best.free && note) {
      const short = fit()
      if (short.free || short.cost < best.cost) {
        best = short
        note = undefined
      }
    }
    // Only the battles of the open stage may write over something else.
    if (!Number.isFinite(best.cost) || (!best.free && (faint || cover || rank({ sign, at, alpha, now }) > 0)))
      continue
    taken.push(best.box)
    labels.push({ box: best.box, sign, alpha, note, faint })
  }

  // Territory names are curved. Keep every letter clear of the same edges.
  if (area)
    taken.push(
      { x: 0, y: 0, w: view.width, h: topEdge },
      { x: 0, y: bottomEdge, w: view.width, h: view.height - bottomEdge },
      { x: 0, y: 0, w: leftEdge, h: view.height },
      { x: rightEdge, y: 0, w: view.width - rightEdge, h: view.height },
    )
  drawMosaic(ctx, view, tiles, project, relief, terrain, {
    busy: taken,
    quiet: terrain.quiet,
  })

  ctx.lineJoin = "round"
  ctx.lineCap = "round"
  if (!before) {
    for (let i = 0; i < (cover ? roads.length : stage - 1); i++)
      for (const road of roads[i]) {
        if (road.rival && !cover) continue
        drawRoad(ctx, road, 1, cover ? 0.92 : 0.46, dot, widest)
      }
    if (!cover)
      for (const road of [...roads[stage - 1]].sort((a, b) => Number(!!b.rival) - Number(!!a.rival))) {
        const part = clamp((walked - road.start) / (road.end - road.start || 1), 0, 1)
        if (part) drawRoad(ctx, road, part, 1, dot, widest)
      }
  }
  for (const { sign, at, alpha } of [...seen].reverse()) drawSign(ctx, sign, at, alpha, radius(sign))

  ctx.textBaseline = "alphabetic"
  for (const { box, sign, alpha, note, faint } of labels) {
    // Text on the right hand of its place starts there, and the other way round.
    const at = dot({ lon: sign.at[0], lat: sign.at[1] })!
    const centred = box.x < at.x && box.x + box.w > at.x
    const left = box.x + box.w <= at.x
    ctx.textAlign = centred ? "center" : left ? "right" : "left"
    const x = centred ? box.x + box.w / 2 : left ? box.x + box.w - 2 : box.x + 2
    const write = (text: string, font: string, y: number, colour: string) => {
      ctx.font = font
      ctx.lineWidth = 3.6
      ctx.strokeStyle = casing
      ctx.globalAlpha = alpha * 0.82
      ctx.strokeText(text, x, y)
      ctx.globalAlpha = faint ? alpha * 1.5 : alpha
      ctx.fillStyle = colour
      ctx.fillText(text, x, y)
    }
    write(sign.name, nameFont(faint), box.y + (faint ? 11 : 14), PAPER)
    if (note) write(note, noteFont, box.y + 29, "#efe6d3")
  }
  ctx.restore()
}
