import type { Point, Position } from "../geo.ts"
import { locale, number } from "../i18n.ts"
import { casing, chosen as outline } from "../palette.ts"
import { label } from "../themes/mosaic.ts"
import type { Mosaic, Territory } from "../themes/mosaic.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"
import { split } from "./worldmap.ts"

type Project = (points: Point[]) => { path: Path2D }
export type Box = { x: number; y: number; w: number; h: number }
type Row = { text: string; size: number; gap: number; widths: number[]; shift: number }
const FONT = "'Source Serif 4 Variable', Georgia, serif"
const INK = "#1b2233"

/** The projected curve, and where each stretch of it starts. */
type Curve = { x: number[]; y: number[]; at: number[]; long: number }
function curve(points: { x: number; y: number }[]): Curve {
  const x = points.map((p) => p.x),
    y = points.map((p) => p.y),
    at = [0]
  for (let i = 1; i < x.length; i++) at.push(at[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]))
  return { x, y, at, long: at.at(-1)! }
}
function along({ x, y, at }: Curve, s: number) {
  let i = 1
  while (i < at.length - 1 && at[i] < s) i++
  const f = (s - at[i - 1]) / (at[i] - at[i - 1] || 1)
  return {
    x: x[i - 1] + (x[i] - x[i - 1]) * f,
    y: y[i - 1] + (y[i] - y[i - 1]) * f,
    angle: Math.atan2(y[i] - y[i - 1], x[i] - x[i - 1]),
  }
}

/** Lines between territories, names that follow the shape of each one and
 * the outline of the chosen place. The renderer paints the colours. */
export function drawMosaic(
  ctx: CanvasRenderingContext2D,
  view: Projection,
  tiles: TileCache,
  project: Project,
  relief: boolean,
  mosaic: Mosaic,
  /** Room that other words need, and the names that must not draw the eye. */
  { busy = [], quiet }: { busy?: Box[]; quiet?: (territory: number) => boolean } = {},
) {
  const { chart, sheet, shown: mode, selected, chosen } = mosaic.snapshot()
  if (!chart || !sheet || !mode) return
  const scale = relief ? view.overlayScale : 0
  const pixels = view.focal / view.range
  const dot = (p: Position) => view.project(p.lon, p.lat, scale ? tiles.displayedElevation(p) * scale : 0)
  const thin = view.range > 9000 ? 0.75 : 1
  const kind = (i: number) => (i < 0 ? 0 : mode === "terreno" || mode === "reinos" ? i + 1 : sheet.ids[i])

  ctx.save()
  ctx.lineJoin = "round"
  const inner = new Path2D(),
    outer = new Path2D()
  for (const { points, frame, a, b } of chart.edges) {
    if (frame.span * pixels < 2 || !mosaic.reached(frame)) continue
    ;(kind(a) === kind(b) ? inner : outer).addPath(project(points).path)
  }
  const stroke = (path: Path2D, colour: string, width: number, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  // The same colour on both sides asks for a line that hardly shows.
  stroke(inner, INK, 0.9 * thin, 0.42)
  stroke(outer, "#fffaf0", 3.4 * thin, 0.3)
  stroke(outer, INK, 1.5 * thin, 0.85)

  if (selected !== undefined) {
    const shape = new Path2D()
    for (const { rings } of chart.territories[selected].polygons)
      for (const ring of rings) shape.addPath(project(ring).path)
    stroke(shape, casing, 5.4 * thin, 0.7)
    stroke(shape, outline.line, 2.6 * thin, 1)
  }

  const names = chart.territories
    .map((territory, i) => ({ territory, i }))
    .filter(({ territory, i }) => {
      if (!territory.spine || (territory.spine.length * pixels < 26 && i !== selected)) return false
      return !(chosen && mode !== "terreno" && sheet.ids[i] !== chosen)
    })
    .sort((a, b) => Number(b.i === selected) - Number(a.i === selected) || b.territory.km2 - a.territory.km2)
  // Boxes already written on, in cells of 24 pixels.
  const taken = new Set<string>()
  let written = 0
  for (const { territory, i } of names) {
    if (written >= 110) break
    const { spine, frame } = territory
    const alpha = mosaic.reached(frame) * (quiet?.(i) ? 0.45 : 1)
    if (!alpha) continue
    const dots = spine!.points.map(([lon, lat]) => dot({ lon, lat }))
    if (dots.some((p) => !p.visible || p.facing < 0.24)) continue
    if (dots.every((p) => p.x < 0 || p.x > view.width || p.y < 0 || p.y > view.height)) continue
    if (dots[0].x > dots.at(-1)!.x) dots.reverse()
    const line = curve(dots)
    // Seen from the side, the land looks thinner than it is.
    const room = spine!.width * pixels * Math.min(1, dots[8].facing + 0.15)
    const text = label(mode, territory, mosaic.realm(territory.key))
    if (!text) continue
    const rows = compose(
      ctx,
      text.toLocaleUpperCase(locale),
      line.long,
      room,
      value(mosaic, mode, territory),
      i === selected,
    )
    if (!rows) continue
    const letters = rows.flatMap((row) => place(row, line))
    const cells = new Set(letters.map(({ x, y }) => Math.round(x / 15) + "," + Math.round(y / 13)))
    if ([...cells].some((c) => taken.has(c))) continue
    if (
      letters.some((l) =>
        busy.some((b) => l.x > b.x - 7 && l.x < b.x + b.w + 7 && l.y > b.y - 7 && l.y < b.y + b.h + 7),
      )
    )
      continue
    for (const c of cells) {
      const [x, y] = c.split(",").map(Number)
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) taken.add(x + dx + "," + (y + dy))
    }
    written++
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.globalAlpha = alpha * 0.9
    // Dark ink on pastel, light ink on the darkest steps.
    const [red, green, blue, cover] = sheet.classes[sheet.ids[i] - 1].tint
    const dark =
      mode !== "terreno" && (red * 0.3 + green * 0.59 + blue * 0.11) * (0.4 + (0.6 * cover) / 255) < 132
    ctx.fillStyle = dark ? "#fffaf0" : INK
    ctx.strokeStyle = dark ? "#0b1829" : "#fff8e8"
    for (const pass of ["halo", "ink"] as const)
      for (const { char, x, y, angle, size } of letters) {
        ctx.font = `620 ${size}px ${FONT}`
        ctx.lineWidth = Math.max(1.4, size * 0.09)
        ctx.translate(x, y)
        ctx.rotate(angle)
        if (pass === "ink") ctx.fillText(char, 0, 0)
        else {
          ctx.globalAlpha = alpha * 0.42
          ctx.strokeText(char, 0, 0)
          ctx.globalAlpha = alpha * 0.9
        }
        ctx.rotate(-angle)
        ctx.translate(-x, -y)
      }
  }
  ctx.restore()
}

/** Two of the maps also write their number under the name. */
function value(mosaic: Mosaic, mode: string, { key }: Territory) {
  const realm = mosaic.realm(key)
  if (mode === "riqueza" && realm?.y) return "$" + number(realm.y[0])
  if (mode === "poblacion" && realm?.p)
    return number(realm.p[1], { maximumSignificantDigits: realm.p[1] < 10 ? 2 : 3 }) + "/km²"
  return undefined
}

/** One or two lines, as large as the territory allows. The letters spread
 * out until the name crosses it. */
function compose(
  ctx: CanvasRenderingContext2D,
  text: string,
  long: number,
  room: number,
  extra: string | undefined,
  selected: boolean,
): Row[] | undefined {
  const base = 40
  ctx.font = `620 ${base}px ${FONT}`
  const wide = (line: string) => ctx.measureText(line).width / base
  const fit = (lines: string[]) => {
    const height = lines.length * 1.15 + (extra ? 0.75 : 0)
    return Math.min(46, (room * 0.86) / height, (long * 0.92) / Math.max(...lines.map(wide)))
  }
  const halves = split(ctx, text, 0)
  const one = fit([text]),
    two = halves.length > 1 ? fit(halves) : 0
  const lines = two > one * 1.18 ? halves : [text]
  let size = Math.max(one, two > one * 1.18 ? two : 0)
  if (selected) size = Math.max(size, 11)
  if (size < 8.5) return undefined
  const all = extra ? [...lines, extra] : lines
  const sizes = all.map((_, i) => (i < lines.length ? size : Math.max(8, size * 0.62)))
  const total = sizes.reduce((sum, s) => sum + s * 1.15, 0)
  let top = -total / 2
  return all.map((line, i) => {
    const own = sizes[i]
    ctx.font = `620 ${base}px ${FONT}`
    const widths = [...line].map((char) => (ctx.measureText(char).width / base) * own)
    const sum = widths.reduce((a, b) => a + b, 0)
    const count = Math.max(1, widths.length - 1)
    const gap = i < lines.length ? Math.min(own * 1.1, Math.max(0, (long * 0.74 - sum) / count)) : own * 0.04
    const shift = top + own * 0.575
    top += own * 1.15
    return { text: line, size: own, gap, widths, shift }
  })
}

function place({ text, size, gap, widths, shift }: Row, line: Curve) {
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)
  let s = (line.long - total) / 2
  return [...text].map((char, i) => {
    const p = along(line, s + widths[i] / 2)
    s += widths[i] + gap
    return {
      char,
      size,
      angle: p.angle,
      x: p.x - Math.sin(p.angle) * shift,
      y: p.y + Math.cos(p.angle) * shift,
    }
  })
}
