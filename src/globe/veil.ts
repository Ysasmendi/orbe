import { angular, smooth } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { Line } from "../invisible/model.ts"
import { zoneName } from "../invisible/names.ts"
import type { Veil } from "../invisible/veil.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"
import { casing, missed, present, repeated } from "../palette.ts"
import { split } from "./worldmap.ts"

type Project = (points: Point[]) => { path: Path2D }
type Box = [number, number, number, number]
const cross = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** Lines, names, stories and the map laid on top. The renderer paints the
 * territories themselves. */
export function drawVeil(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  veil: Veil,
) {
  const { sheet, match, over, selected, story } = veil.snapshot()
  veil.pins = []
  if (!sheet) return
  const now = veil.progress()
  const scale = relief ? view.overlayScale : 0
  const pixels = view.focal / view.range
  const dot = (p: Position) => view.project(p.lon, p.lat, scale ? tiles.displayedElevation(p) * scale : 0)
  /** Lines and names wait until the colours have reached them. */
  const reached = (p: Position) =>
    now >= 1 ? 1 : smooth(0, 0.05, now - (1 - Math.cos(angular(veil.origin, p))) / 2)
  const thin = 1 - 0.36 * smooth(3000, 20000, view.range)
  const faint = over ? 0.62 : 1

  ctx.save()
  const firm = new Path2D(),
    doubtful = new Path2D()
  const disputed = ({ a, b }: Line) => [a, b].some((i) => sheet.zones[i - 1].state === "disputed")
  for (const line of sheet.lines) {
    if (line.frame.span * pixels < 3 || !reached(line.frame)) continue
    const target = sheet.theme === "mares" && disputed(line) ? doubtful : firm
    target.addPath(project(line.points).path)
  }
  const stroke = (path: Path2D, colour: string, width: number, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  stroke(firm, casing, 3.4 * thin, 0.55 * faint)
  stroke(firm, repeated, 1.35 * thin, 0.92 * faint)
  ctx.setLineDash([5, 4])
  stroke(doubtful, casing, 3.6 * thin, 0.6)
  stroke(doubtful, repeated, 1.6 * thin, 0.95)
  ctx.setLineDash([])

  if (match) {
    const hit = new Path2D(),
      miss = new Path2D()
    for (const stretch of match.stretches) (stretch.hit ? hit : miss).addPath(project(stretch.points).path)
    stroke(miss, casing, 3 * thin, 0.5)
    ctx.setLineDash([3, 4])
    stroke(miss, present.line, 1.5 * thin, 0.85)
    ctx.setLineDash([])
    stroke(hit, missed, 6.2 * thin, 0.9)
    stroke(hit, repeated, 3.6 * thin, 1)
  }

  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const boxes: Box[] = []
  // The numbers go on top, but the names have to leave them room.
  const pins = veil.stories.flatMap((s, index) => {
    const p = dot(s)
    if (!p.visible || p.facing < 0.12) return []
    boxes.push([p.x - 15, p.y - 15, p.x + 15, p.y + 15])
    return [{ x: p.x, y: p.y, index }]
  })
  const order = sheet.zones
    .map((zone, i) => ({ zone, i: i + 1, at: { lon: zone.spot[0], lat: zone.spot[1] }, room: zone.spot[2] }))
    .filter(({ room }) => room > 0)
    .sort((a, b) => Number(b.i === selected) - Number(a.i === selected) || b.room - a.room)
  for (const { zone, i, at, room } of order) {
    const chosen = i === selected
    if (!chosen && room * pixels < 13) continue
    const shown = reached(at)
    const p = dot(at)
    if (!shown || !p.visible || p.facing < 0.34) continue
    const size = Math.min(view.width < 730 ? 16 : 20, Math.max(11, room * pixels * 0.34))
    ctx.font = `${chosen ? 650 : 540} ${size}px 'Source Serif 4 Variable', Georgia, serif`
    const limit = room * pixels * 3.1
    const lines = split(ctx, zoneName(veil.atlas, sheet.theme, zone), limit)
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
    if (!chosen && width > limit) continue
    const half = (lines.length * size * 1.1) / 2 + size * 0.15
    const box: Box = [p.x - width / 2 - 4, p.y - half, p.x + width / 2 + 4, p.y + half]
    if (boxes.some((b) => cross(box, b))) continue
    boxes.push(box)
    ctx.globalAlpha = shown
    ctx.strokeStyle = "#081425c4"
    ctx.lineWidth = size * 0.2
    ctx.fillStyle = "#fffaf0"
    const row = (i: number) => p.y + (i - (lines.length - 1) / 2) * size * 1.1
    lines.forEach((line, i) => ctx.strokeText(line, p.x, row(i)))
    lines.forEach((line, i) => ctx.fillText(line, p.x, row(i)))
  }

  ctx.font = "700 12px 'Manrope Variable', sans-serif"
  for (const pin of pins) {
    const current = pin.index === story
    ctx.globalAlpha = now
    ctx.beginPath()
    ctx.arc(pin.x, pin.y, current ? 13 : 11, 0, Math.PI * 2)
    ctx.fillStyle = current ? "#ffe2a3" : "#0b1829"
    ctx.fill()
    ctx.strokeStyle = current ? "#0b1829" : "#ffda93"
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.fillStyle = current ? "#0b1829" : "#ffe9c0"
    ctx.fillText(String(pin.index + 1), pin.x, pin.y + 0.5)
  }
  veil.pins = pins

  const { address } = veil.snapshot()
  const p = address && dot(address)
  if (p?.visible) {
    ctx.globalAlpha = 1
    for (const [colour, width] of [
      ["#0b1829", 5],
      ["#fff", 2.2],
    ] as const) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
      ctx.strokeStyle = colour
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  ctx.restore()
}
