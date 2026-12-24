import { geographic } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { SkyClock } from "../sky/clock.ts"
import type { Projection } from "./camera.ts"

type Project = (points: Point[]) => { path: Path2D }

/** The place under the sun, the path of an eclipse and the chosen spot. */
export function drawSky(ctx: CanvasRenderingContext2D, view: Projection, project: Project, sky: SkyClock) {
  const at = (p: Position) => view.project(p.lon, p.lat)
  ctx.save()
  if (sky.line.length) {
    const { path } = project(sky.line)
    ctx.setLineDash([])
    ctx.strokeStyle = "#1a0f08b0"
    ctx.lineWidth = 4.4
    ctx.stroke(path)
    ctx.setLineDash([7, 5])
    ctx.strokeStyle = "#ffd58a"
    ctx.lineWidth = 1.8
    ctx.stroke(path)
    ctx.setLineDash([])
  }
  const shadow = sky.shadow()
  if (shadow) {
    const p = at(shadow)
    if (p.visible) {
      ctx.strokeStyle = "#ffe9bd"
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  const zenith = at(geographic(...sky.heavens().sun))
  if (zenith.visible && zenith.facing > 0.05) {
    const { x, y } = zenith
    ctx.strokeStyle = "#fff0c4"
    ctx.fillStyle = "#ffdf95"
    ctx.shadowColor = "#5b3a0a"
    ctx.shadowBlur = 5
    ctx.lineWidth = 1.7
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.arc(x, y, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const c = Math.cos((i * Math.PI) / 4),
        s = Math.sin((i * Math.PI) / 4)
      ctx.moveTo(x + c * 7.5, y + s * 7.5)
      ctx.lineTo(x + c * 11, y + s * 11)
    }
    ctx.stroke()
  }
  const { spot } = sky.snapshot()
  const p = spot && at(spot)
  if (p?.visible) {
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2)
    ctx.fillStyle = "#fff"
    ctx.fill()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = "#0b1829"
    ctx.stroke()
  }
  ctx.restore()
}
