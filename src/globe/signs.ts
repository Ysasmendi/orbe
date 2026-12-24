import { R, RAD, unit, wrap } from "../geo.ts"
import type { Position } from "../geo.ts"
import { apart } from "../flights/track.ts"
import { number } from "../i18n.ts"
import type { Projection } from "./camera.ts"
import type { Pilot } from "./pilot.ts"

export type Named = Position & { name: string; reach: number }
type Mark = Named & { gold: boolean; alpha: number; seen: boolean }

/** Names that stand on the ground around a pilot, and the way ahead. */
export class Signs {
  private marks: Mark[] = []
  private turn = 0
  constructor(pilot: Pilot, places: Named[]) {
    const mark = (gold: boolean) => (p: Named) => ({ ...p, gold, alpha: 0, seen: false })
    const taken = pilot.stops
    this.marks = [
      ...pilot.stops.map((s) => mark(true)({ ...s, reach: 16 })),
      ...places.filter((p) => !taken.some((s) => apart(s, p) < 0.7)).map(mark(false)),
    ]
  }

  draw(ctx: CanvasRenderingContext2D, view: Projection, pilot: Pilot, ground: (p: Position) => number) {
    const scale = view.verticalScale
    const here = pilot.snapshot()
    ctx.clearRect(0, 0, view.width, view.height)
    const guide = pilot.guide()
    guide.forEach(({ lon, lat, altitude }, i) => {
      const p = view.project(lon, lat, altitude * scale)
      if (!p.visible) return
      const size = 5.5 - i * 0.42
      ctx.globalAlpha = 0.9 - i * 0.085
      ctx.beginPath()
      ctx.moveTo(p.x, p.y - size)
      ctx.lineTo(p.x + size, p.y)
      ctx.lineTo(p.x, p.y + size)
      ctx.lineTo(p.x - size, p.y)
      ctx.closePath()
      ctx.fillStyle = "#ffd890"
      ctx.strokeStyle = "#1a2230"
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fill()
    })
    const near = this.marks
      .map((mark, i) => ({ mark, i, d: apart(here, mark) }))
      .filter(({ mark, d }) => d < mark.reach)
      .sort((a, b) => Number(b.mark.gold) - Number(a.mark.gold) || a.d - b.d)
      .slice(0, 12)
    this.turn++
    const boxes: [number, number, number, number][] = []
    for (const { mark, i, d } of near) {
      const km = ground(mark) * scale
      const foot = view.project(mark.lon, mark.lat, km)
      if ((i + this.turn) % 6 === 0 || !mark.alpha) mark.seen = clear(view, mark, km, ground, scale)
      const inside = foot.visible && foot.x > -60 && foot.x < view.width + 60 && foot.y > 40
      const wanted = mark.seen && inside && d > 0.22 ? 1 : 0
      mark.alpha += (wanted - mark.alpha) * 0.14
      if (mark.alpha < 0.03 || !foot.visible) continue
      const size = mark.gold ? 14 : 12.5
      const rise = mark.gold ? 46 : 26
      ctx.font = (mark.gold ? 650 : 560) + " " + size + 'px "Manrope Variable", system-ui, sans-serif'
      const far = number(d, { maximumFractionDigits: d < 10 ? 1 : 0 }) + " km"
      const width = Math.max(ctx.measureText(mark.name).width, mark.gold ? 34 : 0)
      const left = foot.x - width / 2,
        top = foot.y - rise - (mark.gold ? 30 : 16)
      const box: [number, number, number, number] = [left - 6, top - 4, left + width + 6, foot.y - rise + 6]
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue
      boxes.push(box)
      ctx.globalAlpha = mark.alpha * (mark.gold ? 1 : 0.92)
      ctx.strokeStyle = mark.gold ? "#ffd890" : "#ffffffb0"
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(foot.x, foot.y)
      ctx.lineTo(foot.x, foot.y - rise + 5)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(foot.x, foot.y, mark.gold ? 3.2 : 2, 0, 7)
      ctx.fillStyle = mark.gold ? "#ffd890" : "#fff"
      ctx.fill()
      ctx.textAlign = "center"
      ctx.textBaseline = "alphabetic"
      ctx.lineWidth = 3.5
      ctx.strokeStyle = "#0b1420c8"
      const write = (text: string, y: number, color: string) => {
        ctx.strokeText(text, foot.x, y)
        ctx.fillStyle = color
        ctx.fillText(text, foot.x, y)
      }
      write(mark.name, foot.y - rise - (mark.gold ? 14 : 0), mark.gold ? "#ffe6b8" : "#fff")
      if (mark.gold) {
        ctx.font = '560 11.5px "Manrope Variable", system-ui, sans-serif'
        write(far, foot.y - rise, "#fff")
      }
    }
    ctx.globalAlpha = 1
    ctx.textAlign = "start"
  }
}

// Walk from the eye to the place and stop at the first ridge in between.
function clear(view: Projection, to: Position, km: number, ground: (p: Position) => number, scale: number) {
  const { eye } = view
  const u = unit(to.lon, to.lat)
  const end = u.map((v) => v * (R + km + 0.05))
  for (let i = 1; i < 22; i++) {
    const f = (i / 22) ** 1.4
    const x = eye[0] + (end[0] - eye[0]) * f,
      y = eye[1] + (end[1] - eye[1]) * f,
      z = eye[2] + (end[2] - eye[2]) * f
    const p = { lon: wrap(Math.atan2(x, z) / RAD), lat: Math.atan2(y, Math.hypot(x, z)) / RAD }
    if (ground(p) * scale > Math.hypot(x, y, z) - R + 0.02) return false
  }
  return true
}
