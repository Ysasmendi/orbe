import { smooth } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { Lab } from "../worlds/lab.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

/** Real borders that the simulated world repeats, and those it does not. */
export const repeatedColor = "#fff3c4"
export const missedColor = "#0c1424"

type Project = (points: Point[]) => { path: Path2D }
type Box = [number, number, number, number]

/** Break a long name in two, as evenly as its words allow. */
export function split(ctx: CanvasRenderingContext2D, name: string, limit: number) {
  if (ctx.measureText(name).width <= limit) return [name]
  const words = name.split(" ")
  let best = [name],
    least = ctx.measureText(name).width
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")]
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
    if (width < least) {
      best = lines
      least = width
    }
  }
  return best
}

/** Names, capitals and the comparison with today's borders. The renderer
 * paints the territories themselves. */
export function drawWorld(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  lab: Lab,
) {
  const { nations, verdict, compare, selected } = lab.snapshot()
  const now = lab.progress()
  const scale = relief ? view.overlayScale : 0
  const dot = (p: Position) => view.project(p.lon, p.lat, scale ? tiles.displayedElevation(p) * scale : 0)
  ctx.save()
  if (compare && verdict) {
    const hit = new Path2D(),
      miss = new Path2D()
    for (const stretch of verdict.stretches) (stretch.hit ? hit : miss).addPath(project(stretch.points).path)
    const width = 1 - 0.3 * smooth(3000, 20000, view.range)
    ctx.setLineDash([3, 5])
    ctx.globalAlpha = 0.8
    ctx.strokeStyle = "#fff"
    ctx.lineWidth = 1.5 * width
    ctx.stroke(miss)
    ctx.setLineDash([])
    ctx.globalAlpha = 1
    ctx.strokeStyle = missedColor
    ctx.lineWidth = 6.4 * width
    ctx.stroke(hit)
    ctx.strokeStyle = repeatedColor
    ctx.lineWidth = 3.6 * width
    ctx.stroke(hit)
  }
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  const pixels = view.focal / view.range
  const boxes: Box[] = []
  const order = nations
    .map((nation, i) => ({ nation, i }))
    .sort((a, b) => Number(b.i === selected) - Number(a.i === selected) || b.nation.room - a.nation.room)
  for (const { nation, i } of order) {
    const city = dot(nation)
    const alive = smooth(0, 0.012, now - nation.born)
    const chosen = i === selected
    if (city.visible && alive && (chosen || nation.room * pixels > 7 || !nation.code)) {
      ctx.globalAlpha = alive
      ctx.beginPath()
      ctx.arc(city.x, city.y, chosen || !nation.code ? 4.6 : 2.6, 0, Math.PI * 2)
      ctx.fillStyle = nation.code ? "#fff8e8" : "#ffda93"
      ctx.fill()
      ctx.strokeStyle = "#0b1829"
      ctx.lineWidth = 1.3
      ctx.stroke()
    }
    if (!nation.km2) continue
    const shown = smooth(0, 0.03, now - nation.named)
    if (!shown) continue
    const p = dot(nation.spot)
    if (!p.visible || p.facing < 0.34) continue
    const size = Math.min(view.width < 730 ? 17 : 21, Math.max(11, nation.room * pixels * 0.42))
    ctx.font = `${chosen ? 650 : 540} ${size}px 'Source Serif 4 Variable', Georgia, serif`
    const limit = nation.room * pixels * 3.1
    const lines = split(ctx, nation.name, limit)
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
    if (!chosen && width > limit) continue
    const half = (lines.length * size * 1.1) / 2 + size * 0.15
    const box: Box = [p.x - width / 2 - 4, p.y - half, p.x + width / 2 + 4, p.y + half]
    if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue
    boxes.push(box)
    ctx.globalAlpha = shown
    ctx.strokeStyle = "#081425c4"
    ctx.lineWidth = size * 0.2
    ctx.fillStyle = "#fffaf0"
    const row = (i: number) => p.y + (i - (lines.length - 1) / 2) * size * 1.1
    lines.forEach((line, i) => ctx.strokeText(line, p.x, row(i)))
    lines.forEach((line, i) => ctx.fillText(line, p.x, row(i)))
  }
  ctx.restore()
}
