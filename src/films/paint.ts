import type { Point } from "../geo.ts"
import { smooth } from "../geo.ts"
import type { Projection } from "../globe/camera.ts"
import type { TileCache } from "../globe/tiles.ts"
import type { Scenery } from "./director.ts"

type Project = (points: Point[]) => { path: Path2D; complete: boolean }

/** The lines and names of a film, over the borders of the atlas. */
export function drawFilm(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  { take, alpha, progress }: Scenery,
) {
  if (alpha <= 0) return
  const { shot, glow, reveal, fresh } = take
  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.globalAlpha = alpha
  const lit = new Path2D()
  for (const points of glow) lit.addPath(project(points).path)
  const shown = Math.ceil(progress * reveal.length)
  for (const points of reveal.slice(0, shown)) lit.addPath(project(points).path)
  const wide = smooth(1500, 9000, view.range)
  const stroke = (path: Path2D, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  if (glow.length || shown) {
    stroke(lit, "#1d1002b0", 8 - 3 * wide)
    stroke(lit, "#ffb84d66", 6.4 - 2.4 * wide)
    stroke(lit, "#ffe3a3", 2.7 - 0.7 * wide)
  }
  if (shot.tracks) {
    const path = new Path2D()
    for (const points of shot.tracks) path.addPath(project(points).path)
    ctx.setLineDash([3, 9])
    stroke(path, "#071320", 5)
    stroke(path, "#fff7e1", 2.4)
    ctx.setLineDash([])
  }
  const scale = relief ? view.overlayScale : 0
  const size = view.width < 730 ? 14 : 17
  ctx.textAlign = "center"
  ctx.font = `600 ${size}px 'Source Serif 4 Variable', Georgia, serif`
  const boxes: number[][] = []
  for (const place of shot.marks ?? []) {
    const { x, y, visible, facing } = view.project(
      place.lon,
      place.lat,
      scale ? tiles.displayedElevation(place) * scale : 0,
    )
    if (!visible || facing < 0.05) continue
    ctx.globalAlpha = fresh.has(place) ? alpha : 1
    ctx.beginPath()
    ctx.arc(x, y, 5.5, 0, Math.PI * 2)
    ctx.fillStyle = "#091d34d0"
    ctx.fill()
    ctx.strokeStyle = "#ffe9bd"
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 1.9, 0, Math.PI * 2)
    ctx.fillStyle = "#fff3d3"
    ctx.fill()
    const half = ctx.measureText(place.label).width / 2 + 4
    const cx = Math.min(view.width - half - 6, Math.max(half + 6, x))
    let cy = place.below ? y + size + 12 : y - 15
    // Two names that would touch: the second one goes to the other side.
    const touches = (v: number) =>
      boxes.some((b) => Math.abs(b[0] - cx) < b[2] + half && Math.abs(b[1] - v) < size + 3)
    if (touches(cy)) cy = place.below ? y - 15 : y + size + 12
    if (touches(cy)) continue
    boxes.push([cx, cy, half])
    ctx.lineWidth = 4
    ctx.strokeStyle = "#06101fd9"
    ctx.strokeText(place.label, cx, cy)
    ctx.fillStyle = "#fff5df"
    ctx.fillText(place.label, cx, cy)
  }
  ctx.restore()
}
