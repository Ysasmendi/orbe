import { clamp } from "../geo.ts"
import type { Point } from "../geo.ts"
import { arrange, fit, latitudeAt, overlap, place, plane, unroll } from "./map.ts"
import type { Box, Frame, Label, Spot } from "./map.ts"
import type { Layers, Mark, Plate, Tone } from "./model.ts"
import type { Relief, Scenery } from "./scenery.ts"

export const tones: Record<Tone, string> = { gold: "#f0cb82", coral: "#e59a84", blue: "#8aa6c4" }
export const serif = "'Source Serif 4 Variable', Georgia, serif",
  sans = "'Manrope Variable', sans-serif"
const paper = "#0a121d",
  sea = "#0d1826",
  land = "#1f3247",
  halo = "#0a121de6"

/** Radius in pixels of a circle whose area follows the value. */
export function radius(plate: Plate, size: number | undefined, width: number) {
  const { circle } = plate
  if (!circle || size === undefined) return 0
  return circle.largest * width * Math.sqrt(size / circle.value)
}

type Paths = { land: Path2D; borders: Path2D; lines: { path: Path2D; tone: Tone; strong: boolean }[] }
const prepared = new WeakMap<Layers, Paths>()

/** Shapes in the units of the projection. Zooming only changes the pen. */
function shapes(plate: Plate, layers: Layers, scenery: Scenery): Paths {
  const known = prepared.get(layers)
  if (known) return known
  const { shape, west, east } = plate.view
  const middle = (west + east) / 2
  const draw = (path: Path2D, points: Point[], closed = false) => {
    const line = unroll(points, middle)
    const turns = [0]
    if (line.some(([x]) => x > 180)) turns.push(-360)
    if (line.some(([x]) => x < -180)) turns.push(360)
    for (const turn of turns) {
      for (const [i, [lon, lat]] of line.entries()) {
        const [x, y] = plane(shape, lon + turn, lat)
        if (i) path.lineTo(x, y)
        else path.moveTo(x, y)
      }
      if (closed) path.closePath()
    }
  }
  const ground = new Path2D(),
    borders = new Path2D()
  for (const { code, rings } of scenery.areas)
    if (code !== "ATA") for (const r of rings) draw(ground, r, true)
  for (const line of scenery.borders) draw(borders, line)
  const lines = layers.lines.map(({ points, tone, strong }) => {
    const path = new Path2D()
    draw(path, points)
    return { path, tone, strong }
  })
  const result = { land: ground, borders, lines }
  prepared.set(layers, result)
  return result
}

/** Points along the main lines, to keep the names off them. */
function tracks({ routes = [] }: Plate, { lines }: Layers, frame: Frame, size: number) {
  const result: { x: number; y: number }[] = []
  const all = [...lines.filter((l) => l.strong).map((l) => l.points), ...routes.map((r) => r.points)]
  for (const points of all) {
    let last: { x: number; y: number } | undefined
    for (const [lon, lat] of points) {
      const next = place(frame, lon, lat)
      const steps = last ? Math.floor(Math.hypot(next.x - last.x, next.y - last.y) / size) : 1
      if (!steps) continue
      // A longer jump is a line that leaves by one edge of the map.
      if (last && steps < 80)
        for (let i = 1; i < steps; i++)
          result.push({
            x: last.x + ((next.x - last.x) * i) / steps,
            y: last.y + ((next.y - last.y) * i) / steps,
          })
      result.push(next)
      last = next
    }
  }
  return result
}

/** Light from the north-west on the real relief, resampled row by row. */
const shaded = new WeakMap<Relief, Map<string, HTMLCanvasElement>>()
function hillshade(plate: Plate, relief: Relief) {
  let list = shaded.get(relief)
  if (!list) shaded.set(relief, (list = new Map()))
  const known = list.get(plate.id)
  if (known) return known
  const { shape, west, east, south, north } = plate.view
  const [left] = plane(shape, -Math.min(180, (east - west) * 1.5), 0)
  const top = plane(shape, 0, Math.min(shape === "region" ? 80 : 86, north + 30))[1],
    bottom = plane(shape, 0, Math.max(shape === "region" ? -80 : -86, south - 30))[1]
  const W = 1500,
    H = Math.min(1500, Math.round((W * (bottom - top)) / (-2 * left)))
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  const image = ctx.createImageData(W, H)
  const { w, h, height } = relief
  const middle = (west + east) / 2
  // Close up, the coarse relief should stay behind the lines.
  const soft = shape === "region" ? 0.6 : 1
  const at = (u: number, v: number) => {
    const x = Math.floor(u),
      y = clamp(Math.floor(v), 0, h - 2),
      a = u - x,
      b = clamp(v - y, 0, 1)
    const l = ((x % w) + w) % w,
      r = (l + 1) % w
    return (
      (height[y * w + l] * (1 - a) + height[y * w + r] * a) * (1 - b) +
      (height[(y + 1) * w + l] * (1 - a) + height[(y + 1) * w + r] * a) * b
    )
  }
  for (let j = 0; j < H; j++) {
    const y = top + ((j + 0.5) / H) * (bottom - top)
    const lat = latitudeAt(shape, y)
    const unit = plane(shape, 1, lat)[0]
    const v = ((90 - lat) / 180) * h - 0.5
    for (let i = 0; i < W; i++) {
      const lon = middle + (left * (1 - (2 * (i + 0.5)) / W)) / unit
      const u = ((lon + 180) / 360) * w - 0.5
      const slope = at(u + 0.7, v) - at(u - 0.7, v) + (at(u, v + 0.7) - at(u, v - 0.7))
      const high = at(u, v)
      const light = clamp(slope * -2.6, -90, 90)
      const o = (j * W + i) * 4
      const tone = light > 0 ? 255 : 0
      image.data[o] = tone
      image.data[o + 1] = tone
      image.data[o + 2] = tone ? 240 : 8
      image.data[o + 3] = Math.abs(light) * (light > 0 ? 0.62 : 0.95) * soft + (light > 0 ? high * 0.09 : 0)
    }
  }
  ctx.putImageData(image, 0, 0)
  canvas.dataset.box = [left, top, -2 * left, bottom - top].join()
  list.set(plate.id, canvas)
  return canvas
}

export type View = { zoom: number; x: number; y: number }
export type Drawing = {
  plate: Plate
  layers: Layers
  scenery: Scenery
  /** The part of the canvas that belongs to the map. */
  box: Box
  /** Where the view of the plate has to fit, clear of the legend. */
  focus?: Box
  /** Height of the type, in pixels of the canvas. */
  size: number
  view?: View
  active?: string
  blocked?: Box[]
  /** From 0 to 1 while the plate opens. */
  progress?: number
}
export type Drawn = { labels: Label[]; spots: Spot[]; frame: Frame }

export function frameOf({ plate, box, focus = box, view }: Drawing): Frame {
  const frame = fit(plate, focus)
  if (!view) return frame
  const cx = box.x + box.w / 2,
    cy = box.y + box.h / 2
  return {
    ...frame,
    scale: frame.scale * view.zoom,
    x: cx + (frame.x - cx) * view.zoom + view.x,
    y: cy + (frame.y - cy) * view.zoom + view.y,
  }
}

const fonts = (size: number) => ({
  date: `720 ${size * 0.92}px ${sans}`,
  name: `640 ${size * 1.06}px ${serif}`,
  note: `540 ${size * 0.8}px ${sans}`,
})

function written(ctx: CanvasRenderingContext2D, mark: Mark, size: number) {
  const font = fonts(size)
  ctx.font = font.date
  const date = ctx.measureText(mark.date + " ").width
  ctx.font = font.name
  const name = ctx.measureText(mark.name).width
  ctx.font = font.note
  return { date, name, note: ctx.measureText(mark.note).width }
}

export function drawMap(ctx: CanvasRenderingContext2D, drawing: Drawing): Drawn {
  const { plate, layers, scenery, box, size, active, blocked = [], progress = 1 } = drawing
  const frame = frameOf(drawing)
  const { scale } = frame
  const paths = shapes(plate, layers, scenery)
  const unit = size / 15
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.x, box.y, box.w, box.h)
  ctx.clip()
  ctx.fillStyle = sea
  ctx.fillRect(box.x, box.y, box.w, box.h)

  ctx.save()
  ctx.translate(frame.x, frame.y)
  ctx.scale(scale, scale)
  ctx.lineJoin = "round"
  // A faint grid every ten or twenty degrees.
  const step = plate.view.shape === "region" ? 5 : 20
  const grid = new Path2D()
  const first = Math.ceil((frame.middle - 180) / step) * step
  for (let lon = first; lon <= frame.middle + 180; lon += step)
    for (let lat = -80; lat <= 80; lat += 4) {
      const [x, y] = plane(frame.shape, lon - frame.middle, lat)
      if (lat === -80) grid.moveTo(x, y)
      else grid.lineTo(x, y)
    }
  for (let lat = -80; lat <= 80; lat += step) {
    grid.moveTo(...plane(frame.shape, -180, lat))
    grid.lineTo(...plane(frame.shape, 180, lat))
  }
  ctx.strokeStyle = "#8fb4dc12"
  ctx.lineWidth = unit / scale
  ctx.stroke(grid)

  ctx.shadowColor = "#04080f"
  ctx.shadowBlur = 14 * unit
  ctx.fillStyle = land
  ctx.fill(paths.land, "evenodd")
  ctx.shadowBlur = 0
  ctx.save()
  ctx.clip(paths.land, "evenodd")
  const light = hillshade(plate, scenery.relief)
  const [x, y, w, h] = light.dataset.box!.split(",").map(Number)
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(light, x, y, w, h)
  ctx.restore()
  ctx.strokeStyle = "#7fa3c83d"
  ctx.lineWidth = (0.8 * unit) / scale
  ctx.stroke(paths.land)
  ctx.strokeStyle = "#a3c0df42"
  ctx.lineWidth = (0.75 * unit) / scale
  ctx.stroke(paths.borders)
  ctx.lineCap = "round"
  for (const strong of [false, true])
    for (const line of paths.lines) {
      if (line.strong !== strong) continue
      ctx.strokeStyle = "#0a121dcc"
      ctx.lineWidth = ((strong ? 6.4 : 3.6) * unit) / scale
      ctx.stroke(line.path)
    }
  for (const strong of [false, true])
    for (const line of paths.lines) {
      if (line.strong !== strong) continue
      ctx.globalAlpha = strong ? clamp(progress * 1.6, 0, 1) : line.tone === "blue" ? 0.6 : 0.85
      ctx.strokeStyle = tones[line.tone]
      ctx.lineWidth = ((strong ? 3 : 1.5) * unit) / scale
      ctx.stroke(line.path)
    }
  ctx.restore()

  drawRoutes(ctx, plate, frame, size, progress)

  const width = Math.min(box.w, (drawing.focus ?? box).w) * Math.sqrt(drawing.view?.zoom ?? 1)
  for (const dot of layers.dots) {
    const { x, y } = place(frame, dot.lon, dot.lat)
    const r = Math.max(1.7 * unit, radius(plate, dot.size, width)) * clamp(progress * 1.5, 0, 1)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = r > 3 * unit ? "#e59a8438" : "#e59a84cc"
    ctx.fill()
    if (r <= 3 * unit) continue
    ctx.strokeStyle = "#e59a84b8"
    ctx.lineWidth = unit
    ctx.stroke()
  }

  const spots = plate.marks.map((mark, i): Spot => {
    const { x, y } = place(frame, mark.lon, mark.lat)
    const own = clamp(progress * (1 + plate.marks.length * 0.12) - i * 0.12, 0, 1)
    const full = Math.max(5.5 * unit, radius(plate, mark.size, width))
    const text = written(ctx, mark, size)
    return {
      mark,
      x,
      y,
      r: full * (1 - (1 - own) ** 3),
      wide: Math.max(text.date + text.name, text.note),
      brief: text.date + text.name,
    }
  })
  for (const { mark, x, y, r } of spots) {
    if (r < 0.5) continue
    const on = mark.id === active
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = on ? "#f0cb8280" : r > 8 * unit ? "#f0cb823a" : "#0a121dd9"
    ctx.fill()
    ctx.lineWidth = (on ? 2.6 : 1.7) * unit
    ctx.strokeStyle = on ? "#fff4d8" : tones.gold
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, 2.1 * unit, 0, Math.PI * 2)
    ctx.fillStyle = "#ffe9bd"
    ctx.fill()
  }
  let labels: Label[] = []
  if (progress > 0.55) {
    // The chosen place always keeps its name.
    const order = active
      ? [...spots].sort((a, b) => +(b.mark.id === active) - +(a.mark.id === active))
      : spots
    labels = arrange(order, box, size, blocked, tracks(plate, layers, frame, size))
    ctx.globalAlpha = clamp((progress - 0.55) * 2.5, 0, 1)
    for (const label of labels) write(ctx, label, size, unit, spots)
  }
  ctx.globalAlpha = 1
  nameSeas(ctx, drawing, frame, [...blocked, ...labels.map((l) => l.box)], spots)
  ctx.restore()
  return { labels, spots, frame }
}

/** The names of the seas are only printed where nothing else is. */
function nameSeas(
  ctx: CanvasRenderingContext2D,
  { plate, box, size }: Drawing,
  frame: Frame,
  taken: Box[],
  spots: Spot[],
) {
  ctx.textBaseline = "middle"
  ctx.textAlign = "center"
  ctx.font = `italic 430 ${size * 1.12}px ${serif}`
  ctx.fillStyle = "#6f93b98f"
  ctx.letterSpacing = size * 0.16 + "px"
  for (const s of plate.seas) {
    const { x, y } = place(frame, s.lon, s.lat)
    const half = ctx.measureText(s.name).width / 2 + size * 0.5
    const own = { x: x - half, y: y - size, w: 2 * half, h: 2 * size }
    if (own.x < box.x || own.x + own.w > box.x + box.w || own.y < box.y || own.y + own.h > box.y + box.h)
      continue
    if (taken.some((b) => overlap(own, b))) continue
    if (spots.some((p) => overlap(own, { x: p.x - p.r, y: p.y - p.r, w: 2 * p.r, h: 2 * p.r }))) continue
    ctx.fillText(s.name, x, y)
  }
  ctx.letterSpacing = "0px"
}

function write(ctx: CanvasRenderingContext2D, label: Label, size: number, unit: number, spots: Spot[]) {
  const { mark, box, align, brief } = label
  const font = fonts(size)
  const text = written(ctx, mark, size)
  const start = (width: number) =>
    align === "left" ? label.tx : align === "right" ? label.tx - width : label.tx - width / 2
  if (label.leader) {
    const near = {
      x: clamp(label.x, box.x, box.x + box.w),
      y: clamp(label.y, box.y + size * 0.3, box.y + box.h - size * 0.3),
    }
    const r = spots.find((s) => s.mark === mark)!.r,
      d = Math.hypot(near.x - label.x, near.y - label.y) || 1
    ctx.beginPath()
    ctx.moveTo(label.x + ((near.x - label.x) * r) / d, label.y + ((near.y - label.y) * r) / d)
    const gap = Math.max(r, d - 4 * unit)
    ctx.lineTo(label.x + ((near.x - label.x) * gap) / d, label.y + ((near.y - label.y) * gap) / d)
    ctx.strokeStyle = "#cfdcebaa"
    ctx.lineWidth = unit
    ctx.stroke()
  }
  ctx.textAlign = "left"
  ctx.textBaseline = "alphabetic"
  ctx.lineJoin = "round"
  ctx.strokeStyle = halo
  const print = (words: string, x: number, y: number, face: string, color: string) => {
    ctx.font = face
    ctx.lineWidth = 4.4 * unit
    ctx.strokeText(words, x, y)
    ctx.fillStyle = color
    ctx.fillText(words, x, y)
  }
  const x = start(text.date + text.name),
    y = label.ty + size
  print(mark.date, x, y, font.date, tones.gold)
  print(mark.name, x + text.date, y, font.name, "#f8f2e4")
  if (!brief) print(mark.note, start(text.note), y + size * 1.15, font.note, "#a9b8ca")
}

/** Smooth, dashed and with an arrow, as on a printed chart. */
function drawRoutes(
  ctx: CanvasRenderingContext2D,
  plate: Plate,
  frame: Frame,
  size: number,
  progress: number,
) {
  const unit = size / 15
  for (const { points, label, at = 0.5 } of plate.routes ?? []) {
    const raw = unroll(points, frame.middle)
    if (raw.some(([x]) => x > 180)) for (const p of raw) p[0] -= 360
    const p = raw.map(([lon, lat]) => {
      const [x, y] = plane(frame.shape, lon, lat)
      return [frame.x + x * frame.scale, frame.y + y * frame.scale] as Point
    })
    const curve: Point[] = [p[0]]
    for (let i = 1; i < p.length; i++) {
      const [a, b, c, d] = [p[i - 2] ?? p[i - 1], p[i - 1], p[i], p[i + 1] ?? p[i]]
      for (let k = 1; k <= 16; k++) {
        const t = k / 16
        curve.push(
          [0, 1].map(
            (n) =>
              0.5 *
              (2 * b[n] +
                (c[n] - a[n]) * t +
                (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
                (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3),
          ) as Point,
        )
      }
    }
    const shown = curve.slice(0, Math.max(2, Math.ceil(curve.length * clamp(progress * 1.3, 0, 1))))
    ctx.beginPath()
    for (const [i, [x, y]] of shown.entries()) {
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.setLineDash([7 * unit, 6 * unit])
    ctx.strokeStyle = "#0a121dcc"
    ctx.lineWidth = 4.5 * unit
    ctx.stroke()
    ctx.strokeStyle = "#f0cb82d9"
    ctx.lineWidth = 1.9 * unit
    ctx.stroke()
    ctx.setLineDash([])
    if (progress < 1) continue
    const tip = Math.floor(curve.length * 0.72)
    const [x, y] = curve[tip],
      [u, v] = curve[tip - 2]
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(y - v, x - u))
    ctx.beginPath()
    ctx.moveTo(8 * unit, 0)
    ctx.lineTo(-5 * unit, 5.5 * unit)
    ctx.lineTo(-5 * unit, -5.5 * unit)
    ctx.closePath()
    ctx.fillStyle = tones.gold
    ctx.fill()
    ctx.restore()
    if (!label) continue
    const i = clamp(Math.floor(curve.length * at), 3, curve.length - 4)
    const [lx, ly] = curve[i]
    let angle = Math.atan2(curve[i + 3][1] - curve[i - 3][1], curve[i + 3][0] - curve[i - 3][0])
    if (Math.abs(angle) > Math.PI / 2) angle += Math.PI
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(angle)
    ctx.font = `italic 520 ${size * 0.98}px ${serif}`
    ctx.textAlign = "center"
    ctx.textBaseline = "alphabetic"
    ctx.lineWidth = 4.4 * unit
    ctx.strokeStyle = halo
    ctx.strokeText(label, 0, -8 * unit)
    ctx.fillStyle = "#e6c583"
    ctx.fillText(label, 0, -8 * unit)
    ctx.restore()
  }
}

export const colors = { paper, sea, land }
