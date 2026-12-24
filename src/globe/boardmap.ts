import { smooth } from "../geo.ts"
import type { Point } from "../geo.ts"
import { colors } from "../studio/format.ts"
import type { Mark } from "../studio/format.ts"
import { curve, middle, start } from "../studio/shape.ts"
import type { Board } from "../studio/board.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

type Project = (points: Point[]) => { path: Path2D; complete: boolean }
type Box = { x: number; y: number; w: number; h: number }
const dark = "#081425"
const serif = "'Source Serif 4 Variable', Georgia, serif"

export function drawBoard(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  board: Board,
) {
  const { draft, selected, tool } = board.snapshot()
  const progress = board.progress()
  const scale = relief ? view.overlayScale : 0
  const small = view.width < 730
  board.kmPerPixel = view.range / view.focal
  board.handles = []
  const dot = ([lon, lat]: Point) => {
    const p = view.project(lon, lat, scale ? tiles.displayedElevation({ lon, lat }) * scale : 0)
    return p.visible && p.facing > 0.03 ? p : undefined
  }
  const stroke = (path: Path2D, color: string, width: number, alpha = 1) => {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  const disc = (x: number, y: number, r: number, fill: string, edge = dark, width = 2) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = edge
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.save()
  ctx.lineJoin = ctx.lineCap = "round"

  const names: { mark: Mark; own: boolean; focus: boolean; alpha: number }[] = []
  const stops: { mark: Mark; own: boolean; focus: boolean; alpha: number }[] = []
  // Areas below lines, lines below stops, and the older marks below the new.
  const rank = { area: 0, pen: 1, route: 2, text: 3, place: 4 }
  const order = [...board.shown].sort(
    (a, b) => rank[a.mark.kind] - rank[b.mark.kind] || Number(a.own) - Number(b.own),
  )
  for (const { mark, own } of order) {
    const color = colors[mark.color].value
    const focus = mark.id === selected
    const time = own ? progress : 1
    const alpha = (own ? 1 : 0.62) * (mark.kind === "route" || mark.kind === "pen" ? 1 : smooth(0, 0.5, time))
    const thick = [2.2, 3.4, 5.4][mark.size]
    if (mark.kind === "area") {
      const line = curve(mark.points, true)
      const { path, complete } = project(line)
      if (complete) {
        ctx.globalAlpha = 0.27 * alpha
        ctx.fillStyle = color
        ctx.fill(path)
      }
      stroke(path, dark, thick + 1.6, 0.55 * alpha)
      stroke(path, color, focus ? thick : thick * 0.62, alpha)
    } else if (mark.kind === "route" || mark.kind === "pen") {
      const route = mark.kind === "route"
      const whole = route ? curve(mark.points) : mark.points
      const line = start(whole, smooth(0.05, 1, time))
      if (line.length > 1) {
        const { path } = project(line)
        stroke(path, dark, thick + (focus ? 5 : 2.6), 0.72 * alpha)
        if (focus) stroke(path, "#ffffff", thick + 2.4, 0.8)
        if (route) ctx.setLineDash([thick * 2.6, thick * 1.9])
        stroke(path, color, thick, alpha)
        ctx.setLineDash([])
        const tip = route ? dot(line[line.length - 1]) : undefined
        // Look back along the line for a point far enough to give a heading.
        let from: { x: number; y: number } | undefined
        for (let i = line.length - 2; tip && i >= 0 && !from; i--) {
          const p = dot(line[i])
          if (!p) break
          if (Math.hypot(p.x - tip.x, p.y - tip.y) > 7) from = p
        }
        if (tip && from) {
          const angle = Math.atan2(tip.y - from.y, tip.x - from.x)
          const size = 6 + thick * 1.7
          // Stop short of the circle that usually waits at the end.
          const gap = time < 1 ? 0 : 9
          ctx.save()
          ctx.globalAlpha = alpha
          ctx.translate(tip.x - Math.cos(angle) * gap, tip.y - Math.sin(angle) * gap)
          ctx.rotate(angle)
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(-size, -size * 0.52)
          ctx.lineTo(-size * 0.72, 0)
          ctx.lineTo(-size, size * 0.52)
          ctx.closePath()
          ctx.strokeStyle = dark
          ctx.lineWidth = 2.4
          ctx.stroke()
          ctx.fillStyle = color
          ctx.fill()
          ctx.restore()
        }
      }
    }
    ctx.globalAlpha = 1
    if (mark.kind === "place") stops.push({ mark, own, focus, alpha })
    if (mark.text) names.push({ mark, own, focus, alpha })
    if (board.editing && own && tool === "move" && mark.kind !== "place") {
      // Every few pixels of a line answer to a touch, not only its corners.
      const line = mark.kind === "area" ? curve(mark.points, true) : curve(mark.points)
      const step = Math.max(1, Math.floor(line.length / 80))
      if (mark.points.length > 1)
        for (let i = 0; i < line.length; i += step) {
          const p = dot(line[i])
          if (p) board.handles.push({ id: mark.id, x: p.x, y: p.y, reach: 9 })
        }
      if (focus && mark.points.length > 1 && mark.kind !== "pen")
        mark.points.forEach((point, index) => {
          const p = dot(point)
          if (!p) return
          disc(p.x, p.y, 5.5, "#ffffff")
          // Corners win over the line that joins them.
          board.handles.unshift({ id: mark.id, index, x: p.x, y: p.y, reach: 11 })
        })
    }
  }

  const taken: Box[] = []
  const seen: { x: number; y: number; r: number; mark: Mark }[] = []
  for (const { mark, own, focus, alpha } of stops) {
    const p = dot(mark.points[0])
    if (!p || p.x < -20 || p.y < -20 || p.x > view.width + 20 || p.y > view.height + 20) continue
    const r = [5, 7.5, 11][mark.size] * (own ? 1 : 0.8)
    ctx.globalAlpha = alpha
    if (focus) disc(p.x, p.y, r + 7, "#ffffff26", "#ffffffd9", 1.4)
    disc(p.x, p.y, r, colors[mark.color].value, dark, 2.4)
    if (mark.size === 2) disc(p.x, p.y, r * 0.42, dark, dark, 0)
    seen.push({ ...p, r, mark })
    taken.push({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r })
    if (tool === "move" ? own : true)
      board.handles.unshift({ id: mark.id, index: 0, x: p.x, y: p.y, reach: Math.max(13, r + 5) })
  }

  // The marks of this scene choose their place first.
  names.sort((a, b) => Number(b.focus) - Number(a.focus) || Number(b.own) - Number(a.own))
  ctx.textBaseline = "middle"
  for (const { mark, own, focus, alpha } of names) {
    const p = dot(middle(mark))
    if (!p || p.x < -40 || p.y < -20 || p.x > view.width + 40 || p.y > view.height + 20) continue
    const title = mark.kind === "text"
    const size = title
      ? [16, 23, 34][mark.size] * (small ? 0.85 : 1)
      : [14, 16, 20][mark.size] * (own ? 1 : 0.86) * (small ? 0.94 : 1)
    ctx.font = `${title ? "italic 500" : own ? 620 : 520} ${size}px ${serif}`
    const w = ctx.measureText(mark.text).width,
      h = size * 1.15
    const r = (seen.find((s) => s.mark === mark)?.r ?? 0) + 6
    const spots: Box[] =
      mark.kind === "place"
        ? [
            { x: p.x + r, y: p.y - h / 2, w, h },
            { x: p.x - r - w, y: p.y - h / 2, w, h },
            { x: p.x - w / 2, y: p.y - r - h, w, h },
            { x: p.x - w / 2, y: p.y + r, w, h },
          ]
        : title
          ? [{ x: p.x - w / 2, y: p.y - h / 2, w, h }]
          : [
              { x: p.x - w / 2, y: p.y - r - h, w, h },
              { x: p.x - w / 2, y: p.y + r, w, h },
              { x: p.x + r, y: p.y - h / 2, w, h },
            ]
    const free = spots.find(
      (a) =>
        a.x > 4 &&
        a.x + a.w < view.width - 4 &&
        !taken.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h),
    )
    // An older name may give way. One of this scene is always written.
    if (!free && !own) continue
    const box = free ?? spots[0]
    taken.push(box)
    ctx.globalAlpha = alpha
    ctx.strokeStyle = "#081425d9"
    ctx.lineWidth = title ? 5 : 4
    ctx.strokeText(mark.text, box.x, box.y + h / 2)
    ctx.fillStyle = title ? colors[mark.color].value : focus ? "#ffffff" : "#fcf4e2"
    ctx.fillText(mark.text, box.x, box.y + h / 2)
    if (title && own && board.editing && tool === "move") {
      if (focus) {
        ctx.strokeStyle = "#ffffffb0"
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.roundRect(box.x - 9, box.y - 5, w + 18, h + 10, 9)
        ctx.stroke()
      }
      for (let x = box.x; x <= box.x + w; x += 18)
        board.handles.unshift({ id: mark.id, index: 0, x, y: p.y, reach: h / 2 + 8 })
    }
  }

  if (draft.length) {
    ctx.globalAlpha = 1
    const line = tool === "pen" ? draft : curve(draft)
    if (line.length > 1) {
      const { path } = project(line)
      stroke(path, dark, 5.5, 0.7)
      stroke(path, board.ink, 3.2)
    }
    ctx.globalAlpha = 1
    if (tool !== "pen")
      for (const [i, point] of draft.entries()) {
        const p = dot(point)
        if (p) disc(p.x, p.y, i && i < draft.length - 1 ? 4 : 6, "#ffffff")
      }
  }
  ctx.restore()
}
