import { locale, same, t } from "./i18n"
import { percent } from "./atlas"
import type { Globe } from "./globe/engine"
import { gainColors } from "./globe/sketch"
import type { Tracer } from "./globe/tracer"
import type { Lab } from "./worlds/lab"

const W = 1200,
  H = 1350,
  MAP = 960

function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines = [""]
  for (const word of text.split(" ")) {
    const next = (lines.at(-1) + " " + word).trim()
    if (ctx.measureText(next).width > width && lines.at(-1)) lines.push(word)
    else lines[lines.length - 1] = next
  }
  return lines
}

/** A picture of the comparison to send or keep. The map is cut around the
 * border from the current view, so it matches what is on the screen. */
export async function postcard(globe: Globe, tracer: Tracer, credit: string) {
  const { result } = tracer.snapshot()
  if (!result) throw new Error("Falta el resultado")
  await document.fonts.ready
  const { border, points, frame } = tracer.route
  const { image, ratio, view } = globe.picture()
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const [lon, lat] of [...points, ...result.line]) {
    const { x, y, visible } = view.project(lon, lat)
    if (!visible) continue
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  if (left > right) {
    const { x, y } = view.project(frame.lon, frame.lat)
    left = right = x
    top = bottom = y
  }
  const shape = W / MAP
  let height = Math.max((bottom - top) * 1.35, ((right - left) * 1.22) / shape, 90)
  height = Math.min(height, view.height, view.width / shape)
  const width = height * shape
  const sx = Math.min(view.width - width, Math.max(0, (left + right - width) / 2))
  const sy = Math.min(view.height - height, Math.max(0, (top + bottom - height) / 2))

  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#0b1422"
  ctx.fillRect(0, 0, W, H)
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(image, sx * ratio, sy * ratio, width * ratio, height * ratio, 0, 0, W, MAP)
  const serif = "'Source Serif 4 Variable', Georgia, serif",
    sans = "'Manrope Variable', sans-serif"
  ctx.textBaseline = "alphabetic"
  ctx.fillStyle = "#fcf4e2"
  let size = 58
  do ctx.font = `500 ${size--}px ${serif}`
  while (ctx.measureText(border.title).width > W - 110 && size > 30)
  ctx.fillText(border.title, 54, MAP + 82)
  ctx.font = `500 108px ${serif}`
  ctx.fillStyle = "#efca91"
  const score = percent(result.share)
  ctx.fillText(score, 54, MAP + 205)
  const indent = 54 + ctx.measureText(score).width + 34
  ctx.font = `560 28px ${sans}`
  ctx.fillStyle = "#dbe3ee"
  wrapText(
    ctx,
    t(
      "de la frontera real coincide con la que he dibujado. ¿Por dónde la pondrías tú?",
      "of the real border matches the one I drew. Where would you put it?",
    ),
    W - indent - 54,
  ).forEach((line, i) => ctx.fillText(line, indent, MAP + 160 + i * 39))
  const number = new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 })
  let x = 54
  ctx.font = `600 25px ${sans}`
  result.gains.forEach(({ code, km2 }, i) => {
    const { name } = border.a.code === code ? border.a : border.b
    const text = name + (km2 < 1 ? " +0 km²" : " +" + number.format(km2) + " km²")
    ctx.fillStyle = gainColors[i]
    ctx.beginPath()
    ctx.roundRect(x, MAP + 249, 24, 24, 7)
    ctx.fill()
    ctx.fillStyle = "#dbe3ee"
    ctx.fillText(text, x + 36, MAP + 270)
    x += 36 + ctx.measureText(text).width + 44
  })
  ctx.font = `560 19px ${sans}`
  ctx.fillStyle = "#9eabc0"
  ctx.fillText(credit, 54, H - 40, W - 330)
  ctx.textAlign = "right"
  ctx.font = `600 25px ${sans}`
  ctx.fillStyle = "#efca91"
  ctx.fillText(location.host || same("Orbe"), W - 54, H - 40)
  return encode(canvas)
}

const encode = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(same("Empty image")))),
      "image/jpeg",
      0.92,
    ),
  )

/** The map as it is on the screen, with a heading and a few lines below. */
export async function mapcard(globe: Globe, title: string, text: string, credit: string) {
  await document.fonts.ready
  const { image, ratio, view } = globe.picture()
  const shape = W / MAP
  const height = Math.min(view.height, view.width / shape),
    width = height * shape
  const sx = Math.min(view.width - width, Math.max(0, view.cx - width / 2)),
    sy = Math.min(view.height - height, Math.max(0, view.cy - height / 2))
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#0b1422"
  ctx.fillRect(0, 0, W, H)
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(image, sx * ratio, sy * ratio, width * ratio, height * ratio, 0, 0, W, MAP)
  const serif = "'Source Serif 4 Variable', Georgia, serif",
    sans = "'Manrope Variable', sans-serif"
  ctx.textBaseline = "alphabetic"
  ctx.fillStyle = "#fcf4e2"
  const size = title.length > 34 ? 44 : 56
  ctx.font = `500 ${size}px ${serif}`
  ctx.fillText(title, 54, MAP + 86, W - 108)
  ctx.font = `560 28px ${sans}`
  ctx.fillStyle = "#dbe3ee"
  wrapText(ctx, text, W - 108)
    .slice(0, 5)
    .forEach((line, i) => ctx.fillText(line, 54, MAP + 142 + i * 40))
  ctx.font = `560 19px ${sans}`
  ctx.fillStyle = "#9eabc0"
  ctx.fillText(credit, 54, H - 40, W - 420)
  ctx.textAlign = "right"
  ctx.font = `600 25px ${sans}`
  ctx.fillStyle = "#efca91"
  ctx.fillText(location.host || same("Orbe"), W - 54, H - 40)
  return encode(canvas)
}

/** The simulated world, with its own rules below. */
export async function worldcard(globe: Globe, lab: Lab) {
  const { verdict, plan } = lab.snapshot()
  if (!verdict) throw new Error("Falta el resultado")
  const { mountains, rivers, sea } = plan.choice
  const names = plan.removed.map((code) => lab.atlas.countries[code]?.name ?? code)
  const list = new Intl.ListFormat(locale, { type: "conjunction" })
  const text = [
    [
      t("Sin montañas", "Without mountains"),
      t("Con montañas", "With mountains"),
      t("Con montañas como murallas", "With mountains as walls"),
    ][mountains] +
      [t(", sin ríos", ", without rivers"), t(", con ríos", ", with rivers")][rivers] +
      [
        t(" y con el mar como barrera.", " and with the sea as a barrier."),
        t(" y con el mar como camino.", " and with the sea as a highway."),
      ][sea],
    names.length ? t(`Sin ${list.format(names)}.`, `Without ${list.format(names)}.`) : "",
    plan.founded.length
      ? t(
          `Con ${list.format(plan.founded.map((f) => f.name))}.`,
          `With ${list.format(plan.founded.map((f) => f.name))}.`,
        )
      : "",
    t(
      `Reaparece el ${percent(verdict.share)} de las fronteras de hoy.`,
      `${percent(verdict.share)} of today’s borders reappear.`,
    ),
  ]
  return mapcard(
    globe,
    t("Un mundo posible", "A possible world"),
    text.filter(Boolean).join(" "),
    t(
      "Simulación de Orbe · Relieve NOAA ETOPO · NASA Blue Marble · Natural Earth",
      "Orbe simulation · NOAA ETOPO relief · NASA Blue Marble · Natural Earth",
    ),
  )
}
