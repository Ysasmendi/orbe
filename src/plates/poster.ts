import { same, t } from "../i18n.ts"
import { clamp } from "../geo.ts"
import { colors, drawMap, radius, sans, serif, tones } from "./draw.ts"
import { plane } from "./map.ts"
import type { Box } from "./map.ts"
import type { Layers, Plate } from "./model.ts"
import type { Scenery } from "./scenery.ts"

const W = 2048,
  EDGE = 68

export function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines = [""]
  for (const word of text.split(" ")) {
    const next = (lines.at(-1) + " " + word).trim()
    if (ctx.measureText(next).width > width && lines.at(-1)) lines.push(word)
    else lines[lines.length - 1] = next
  }
  return lines
}

/** The legend of the printed plate. It returns the room that it takes. */
function legend(ctx: CanvasRenderingContext2D, plate: Plate, bottom: number, width: number): Box {
  const circles = plate.legend.find((l) => l.kind === "circles")
  const rows = plate.legend.filter((l) => l.kind !== "circles")
  const radii = circles?.values.map(([size]) => Math.max(4, radius(plate, size, width))) ?? []
  const tall = Math.max(0, ...radii) * 2
  const h = 34 + (circles ? 52 + tall + 40 : 0) + rows.length * 38 + (rows.length ? 4 : 0)
  ctx.font = `600 21px ${sans}`
  const across = radii.reduce((sum, r) => sum + Math.max(2 * r, 96) + 26, 0)
  const w = Math.max(across + 36, ...rows.map((r) => ctx.measureText(r.label).width + 126), 330)
  const box = { x: 44, y: bottom - h - 40, w, h }
  ctx.beginPath()
  ctx.roundRect(box.x, box.y, w, h, 14)
  ctx.fillStyle = "#0a121deb"
  ctx.fill()
  ctx.strokeStyle = "#8fb4dc3d"
  ctx.lineWidth = 1.5
  ctx.stroke()
  let y = box.y + 44
  const x = box.x + 28
  ctx.textBaseline = "alphabetic"
  if (circles) {
    ctx.textAlign = "left"
    ctx.font = `700 18px ${sans}`
    ctx.letterSpacing = "2.4px"
    ctx.fillStyle = "#a9b8ca"
    ctx.fillText(circles.title.toUpperCase(), x, y)
    ctx.letterSpacing = "0px"
    let left = x
    const floor = y + 26 + tall
    for (const [i, [, label]] of circles.values.entries()) {
      const r = radii[i],
        room = Math.max(2 * r, 96)
      ctx.beginPath()
      ctx.arc(left + room / 2, floor - r, r, 0, Math.PI * 2)
      ctx.fillStyle = "#f0cb823a"
      ctx.fill()
      ctx.strokeStyle = tones.gold
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.textAlign = "center"
      ctx.font = `560 18px ${sans}`
      ctx.fillStyle = "#c4d0de"
      ctx.fillText(label, left + room / 2, floor + 30)
      left += room + 26
    }
    y = floor + 74
  }
  ctx.textAlign = "left"
  for (const row of rows) {
    ctx.strokeStyle = ctx.fillStyle = tones[row.tone]
    ctx.lineWidth = row.kind === "line" ? 4.5 : 2.6
    ctx.setLineDash(row.kind === "dash" ? [9, 7] : [])
    ctx.beginPath()
    if (row.kind === "dot" || row.kind === "ring") ctx.arc(x + 20, y - 7, row.kind === "dot" ? 5 : 8, 0, 7)
    else {
      ctx.moveTo(x, y - 7)
      ctx.lineTo(x + 42, y - 7)
    }
    if (row.kind === "dot") ctx.fill()
    else ctx.stroke()
    ctx.setLineDash([])
    ctx.font = `600 21px ${sans}`
    ctx.fillStyle = "#e6ebf2"
    ctx.fillText(row.label, x + 62, y)
    y += 38
  }
  return box
}

/** The whole plate in one picture, at the size of a printed page. */
export async function poster(plate: Plate, layers: Layers, scenery: Scenery, address: string) {
  await document.fonts.ready
  // Canvas text does not trigger the download of a face on its own.
  await Promise.all(
    [`italic 500 40px ${serif}`, `500 40px ${serif}`, `600 20px ${sans}`].map((f) =>
      document.fonts.load(f, same("áñ")),
    ),
  )
  const canvas = document.createElement("canvas")
  canvas.width = W
  const ctx = canvas.getContext("2d")!
  const inner = W - 2 * EDGE
  ctx.font = `520 19px ${sans}`
  const foot = wrapText(ctx, plate.method + " " + plate.credit, inner - 400)
  // Set the head first. Its lines decide how much room the map gets.
  ctx.font = `560 19px ${sans}`
  let right = W - EDGE
  const stats = [...plate.stats].reverse().map(([value, label]) => {
    ctx.font = `560 19px ${sans}`
    const words = wrapText(ctx, label, 210)
    const longest = Math.max(...words.map((l) => ctx.measureText(l).width))
    ctx.font = `480 52px ${serif}`
    const w = Math.max(ctx.measureText(value).width, longest)
    right -= w
    const x = right
    right -= 48
    return { value, words, x }
  })
  const room = right - EDGE - 10
  ctx.font = `430 27px ${serif}`
  const lead = wrapText(ctx, plate.lead, room)
  const head = 212 + lead.length * 37 + 26,
    tail = foot.length * 27 + 62
  const { shape, west, east, south, north } = plate.view
  const wide = 2 * plane(shape, (east - west) / 2, south < 0 && north > 0 ? 0 : south)[0]
  const tall = plane(shape, 0, south)[1] - plane(shape, 0, north)[1]
  // A flat world leaves no empty polar band above and below.
  const map = Math.round(clamp((tall / wide) * (W - 60) * 1.13, 1060, 1330))
  canvas.height = head + map + tail
  ctx.fillStyle = colors.paper
  ctx.fillRect(0, 0, W, canvas.height)

  const box = { x: 0, y: head, w: W, h: map }
  const reserved = legend(ctx, plate, head + map, W)
  drawMap(ctx, {
    plate,
    layers,
    scenery,
    box,
    size: 23,
    blocked: [reserved],
    focus: { x: 30, y: head + 24, w: W - 60, h: map - 48 },
  })
  legend(ctx, plate, head + map, W)

  ctx.textAlign = "left"
  ctx.textBaseline = "alphabetic"
  ctx.fillStyle = tones.gold
  ctx.font = `720 20px ${sans}`
  ctx.letterSpacing = "3.6px"
  ctx.fillText((t("Atlas de fronteras", "An atlas of borders") + " · " + plate.topic).toUpperCase(), EDGE, 76)
  ctx.letterSpacing = "0px"
  const [plain, accent] = plate.title
  for (const { value, words, x } of stats) {
    ctx.font = `560 19px ${sans}`
    ctx.fillStyle = "#a9b8ca"
    words.forEach((l, i) => ctx.fillText(l, x, 172 + i * 25))
    ctx.font = `480 52px ${serif}`
    ctx.fillStyle = tones.gold
    ctx.fillText(value, x, 136)
  }
  let size = 86,
    first = 0
  do {
    size -= 2
    ctx.font = `500 ${size}px ${serif}`
    first = ctx.measureText(plain + " ").width
    ctx.font = `italic 480 ${size}px ${serif}`
  } while (first + ctx.measureText(accent).width > room && size > 40)
  ctx.fillStyle = tones.gold
  ctx.fillText(accent, EDGE + first, 158)
  ctx.font = `500 ${size}px ${serif}`
  ctx.fillStyle = "#fcf4e2"
  ctx.fillText(plain, EDGE, 158)
  ctx.font = `430 27px ${serif}`
  ctx.fillStyle = "#c4d0de"
  lead.forEach((line, i) => ctx.fillText(line, EDGE, 212 + i * 37))

  ctx.font = `520 19px ${sans}`
  ctx.fillStyle = "#8495aa"
  foot.forEach((line, i) => ctx.fillText(line, EDGE, head + map + 46 + i * 27))
  ctx.textAlign = "right"
  ctx.font = `500 46px ${serif}`
  ctx.fillStyle = "#fcf4e2"
  ctx.fillText(same("Orbe"), W - EDGE, head + map + 62)
  ctx.font = `640 20px ${sans}`
  ctx.fillStyle = tones.gold
  ctx.fillText(address, W - EDGE, head + map + 94)
  return canvas
}
