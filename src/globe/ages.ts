import { clamp, smooth } from "../geo.ts"
import type { Snapshot } from "../layers.ts"
import { nameOf } from "../time/names.ts"
import type { Machine } from "../time/machine.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"
import { split } from "./worldmap.ts"

type Box = [number, number, number, number]
type Labels = NonNullable<ReturnType<Machine["labels"]>>

/** Limit what is drawn to one side of the curtain. */
export function side(ctx: CanvasRenderingContext2D, view: Projection, line: number, right: boolean) {
  const x = line * view.width
  ctx.beginPath()
  ctx.rect(right ? x : 0, 0, right ? view.width - x : x, view.height)
  ctx.clip()
}

function names(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  relief: boolean,
  { ledger, subject, fade }: Labels,
  { year }: Snapshot,
  low: number,
  high: number,
) {
  const pixels = view.focal / view.range
  const scale = relief ? view.overlayScale : 0
  const boxes: Box[] = []
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  for (const { name, lon, lat, room, region } of ledger.on(year)) {
    // The list runs from the roomiest territory to the tightest one.
    if (room * pixels < 15) break
    if (lon === undefined || lat === undefined) continue
    const lit = !subject || ledger.belongs(subject, name, year)
    if (region && (!lit || room * pixels < 34)) continue
    if (!lit && room * pixels < 26) continue
    const p = view.project(lon, lat, scale ? tiles.displayedElevation({ lon, lat }) * scale : 0)
    if (!p.visible || p.facing < 0.36 || p.x < low || p.x > high) continue
    const most = region ? 13 : view.width < 730 ? 16 : 20
    const size = Math.min(most, Math.max(11, room * pixels * 0.36))
    ctx.font = `${region ? "italic 450" : "560"} ${size}px 'Source Serif 4 Variable', Georgia, serif`
    const limit = Math.max(room * pixels * 2.7, 62)
    // What follows the dot explains the name and only fits in the panels.
    const text = nameOf(name).split(" · ")[0]
    const lines = split(ctx, text, limit)
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
    if (width > limit * 1.15) continue
    const half = (lines.length * size * 1.1) / 2 + 2
    const box: Box = [p.x - width / 2 - 5, p.y - half, p.x + width / 2 + 5, p.y + half]
    if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue
    boxes.push(box)
    ctx.globalAlpha = smooth(0.35, 1, fade) * (lit ? (region ? 0.72 : 1) : 0.5)
    ctx.strokeStyle = "#071322c9"
    ctx.lineWidth = size * 0.2
    ctx.fillStyle = region ? "#dfe5ec" : "#fffaf0"
    const row = (i: number) => p.y + (i - (lines.length - 1) / 2) * size * 1.1
    lines.forEach((line, i) => ctx.strokeText(line, p.x, row(i)))
    lines.forEach((line, i) => ctx.fillText(line, p.x, row(i)))
  }
}

/** Names of the states on the open map, and a ring where an event happens. */
export function drawAges(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  relief: boolean,
  machine: Machine,
) {
  const labels = machine.labels()
  if (!labels) return
  ctx.save()
  ctx.lineJoin = "round"
  const { left, right, split: line } = labels
  if (right && line !== undefined) {
    const x = line * view.width
    ctx.save()
    side(ctx, view, line, false)
    names(ctx, view, tiles, relief, labels, left, 0, x)
    ctx.restore()
    ctx.save()
    side(ctx, view, line, true)
    names(ctx, view, tiles, relief, labels, right, x, view.width)
    ctx.restore()
  } else names(ctx, view, tiles, relief, labels, left, 0, view.width)
  if (labels.spot) {
    const km = relief ? tiles.displayedElevation(labels.spot) * view.overlayScale : 0
    const p = view.project(labels.spot.lon, labels.spot.lat, km)
    if (p.visible) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
      ctx.strokeStyle = "#071322"
      ctx.lineWidth = 6
      ctx.stroke()
      ctx.strokeStyle = "#fffaf0"
      ctx.lineWidth = 2.6
      ctx.stroke()
    }
  }
  const mark = machine.mark()
  if (mark) {
    const { color, share } = mark
    const km = relief ? tiles.displayedElevation(mark) * view.overlayScale : 0
    const p = view.project(mark.lon, mark.lat, km)
    if (p.visible) {
      for (const delay of [0, 0.22, 0.44]) {
        const wave = clamp((share - delay) / 0.56, 0, 1)
        if (!wave || wave === 1) continue
        ctx.globalAlpha = (1 - wave) ** 1.4
        ctx.beginPath()
        ctx.arc(p.x, p.y, 7 + 58 * wave, 0, Math.PI * 2)
        ctx.strokeStyle = color
        ctx.lineWidth = 3 * (1 - wave) + 1
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = "#071322"
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
  ctx.restore()
}
