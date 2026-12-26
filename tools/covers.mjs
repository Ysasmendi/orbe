// Take the 960 × 540 picture that a feature shows in the index.
//   npm run build && npm run preview
//   node tools/covers.mjs mundos "#mundo" [seconds] ["css"]
// LOCALE=es-ES writes the names on the map in Spanish.
// Without arguments it renews every picture in the list below.
import { chromium } from "@playwright/test"
import { writeFile } from "node:fs/promises"

const all = [
  ["panoramicas", "#relieve/europa", 7],
  ["amanecer", "#viaje/everest/amanecer", 9],
  ["capas", "#capas/active", 6],
  ["viajes", "#viaje/pirineos", 9],
  ["vuelos", "#vuelo/ESP-FRA/300", 9],
  ["fronteras", "#frontera/EGY-SDN", 8],
  ["historia", "#tiempo/100/42,14,3600,18,0", 7],
  ["mundos", "#mundo", 14],
  ["trazar", "#traza/CHN-NPL", 8],
  ["musica", "#viaje/fiordos/atardecer", 9],
]
const [, , id, hash, seconds, css = ""] = process.argv
const jobs = id ? [[id, hash, Number(seconds) || 7]] : all
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--enable-unsafe-swiftshader"],
})
async function shoot([name, link, wait]) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
    locale: process.env.LOCALE,
  })
  await page.addInitScript(() => localStorage.setItem("orbe:visited", "true"))
  await page.goto("http://127.0.0.1:4173/" + link)
  await page.waitForSelector(".globe[data-loaded]")
  await page.addStyleTag({
    content: ".interface, .reveal, .earth-credit, .toast { opacity: 0 !important }" + css,
  })
  await page.waitForTimeout(wait * 1000)
  const shot = (await page.screenshot({ type: "png" })).toString("base64")
  const picture = await page.evaluate(async (data) => {
    const image = new Image()
    image.src = "data:image/png;base64," + data
    await image.decode()
    const canvas = Object.assign(document.createElement("canvas"), { width: 960, height: 540 })
    const pen = canvas.getContext("2d")
    pen.imageSmoothingQuality = "high"
    pen.drawImage(image, 0, 0, 960, 540)
    return canvas.toDataURL("image/webp", 0.8).split(",")[1]
  }, shot)
  await writeFile(
    new URL("../public/discover/" + name + ".webp", import.meta.url),
    Buffer.from(picture, "base64"),
  )
  await page.close()
}
// Three at a time. Software rendering is slow.
const queue = [...jobs]
await Promise.all(
  [0, 1, 2].map(async () => {
    while (queue.length) await shoot(queue.shift())
  }),
)
await browser.close()
