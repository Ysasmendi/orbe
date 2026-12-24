import { arc, smooth } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { Sketch } from "../quest/sketch.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

type Project = (points: Point[]) => { path: Path2D }

/** Lines, flags and names of the game, over the relief. */
export function drawQuest(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  { paths, flags, arcs, tags }: Sketch,
) {
  const scale = relief ? view.overlayScale : 0
  const dot = (p: Position) => view.project(p.lon, p.lat, scale ? tiles.displayedElevation(p) * scale : 0)
  const thin = 1 - 0.35 * smooth(2600, 20000, view.range)
  ctx.save()
  // Paths that share a style are one stroke. Old maps have hundreds.
  const groups = new Map<string, { path: Path2D; style: Sketch["paths"][number] }>()
  for (const style of paths) {
    const key = [style.color, style.width, style.alpha, style.dash, style.bare].join()
    let group = groups.get(key)
    if (!group) groups.set(key, (group = { path: new Path2D(), style }))
    group.path.addPath(project(style.points).path)
  }
  for (const { path, style } of groups.values()) {
    if (style.bare) continue
    ctx.globalAlpha = 0.72 * (style.alpha ?? 1)
    ctx.strokeStyle = "#071627"
    ctx.lineWidth = style.width * thin + 2
    ctx.stroke(path)
  }
  for (const { path, style } of groups.values()) {
    ctx.globalAlpha = style.alpha ?? 1
    ctx.setLineDash(style.dash ?? [])
    ctx.strokeStyle = style.color
    ctx.lineWidth = style.width * thin
    ctx.stroke(path)
  }
  ctx.globalAlpha = 1
  for (const { from, to, color } of arcs) {
    const steps = Array.from({ length: 61 }, (_, i): Point => {
      const { lon, lat } = arc(from, to, i / 60)
      return [lon, lat]
    })
    const { path } = project(steps)
    ctx.setLineDash([])
    ctx.strokeStyle = "#071627b0"
    ctx.lineWidth = 3.6
    ctx.stroke(path)
    ctx.setLineDash([3, 6])
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.stroke(path)
  }
  ctx.setLineDash([])
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.lineJoin = "round"
  for (const { place, text, small } of tags) {
    const p = dot(place)
    if (!p.visible) continue
    if (small) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2)
      ctx.fillStyle = "#fcf4e2"
      ctx.fill()
      ctx.strokeStyle = "#0b1829"
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.font = "750 14px 'Manrope Variable', sans-serif"
      ctx.fillStyle = "#13202f"
      ctx.fillText(text, p.x, p.y + 0.5)
      continue
    }
    ctx.font = "520 " + (view.width < 730 ? 16 : 20) + "px 'Source Serif 4 Variable', Georgia, serif"
    ctx.strokeStyle = "#081425c8"
    ctx.lineWidth = 4.5
    ctx.strokeText(text, p.x, p.y)
    ctx.fillStyle = "#fcf4e2"
    ctx.fillText(text, p.x, p.y)
  }
  for (const { place, color, label } of flags) {
    const { x, y, visible } = dot(place)
    if (!visible) continue
    ctx.beginPath()
    ctx.ellipse(x, y, 6, 3, 0, 0, Math.PI * 2)
    ctx.fillStyle = "#06101fb0"
    ctx.fill()
    ctx.lineCap = "round"
    for (const [style, width] of [
      ["#081425", 5],
      ["#fff8e8", 2.4],
    ] as const) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y - 34)
      ctx.strokeStyle = style
      ctx.lineWidth = width
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(x + 1, y - 34)
    ctx.lineTo(x + 24, y - 27.5)
    ctx.lineTo(x + 1, y - 19)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = "#081425"
    ctx.lineWidth = 1.5
    ctx.stroke()
    if (label) {
      ctx.font = "700 12px 'Manrope Variable', sans-serif"
      ctx.strokeStyle = "#081425d8"
      ctx.lineWidth = 4
      ctx.strokeText(label, x, y + 14)
      ctx.fillStyle = color
      ctx.fillText(label, x, y + 14)
    }
  }
  ctx.restore()
}
