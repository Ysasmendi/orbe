// Pictures of the plates for the gallery and for shared links.
// npm run build && npm run preview, and then: node --experimental-strip-types tools/plate-covers.mjs http://127.0.0.1:4173/
import { readFile, writeFile } from "node:fs/promises"
import { mkdirSync } from "node:fs"
import { chromium } from "@playwright/test"
import { plates } from "../src/plates/plates.ts"

const site = process.argv[2] ?? "http://127.0.0.1:4173/"
const jobs = plates.flatMap(({ id }) => [
  { id, folder: "", page: "", save: "Descargar póster" },
  { id, folder: "en/", page: "en.html", save: "Download poster" },
])
mkdirSync("public/plates/en", { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--enable-unsafe-swiftshader"],
})
await Promise.all(
  jobs.map(async ({ id, folder, page: file, save }) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" })
    await page.goto(site + file + "#lamina/" + id)
    await page.locator(".plate-map canvas[data-ready]").waitFor({ timeout: 60_000 })
    const waiting = page.waitForEvent("download")
    await page.getByRole("button", { name: save }).click()
    const poster = await readFile(await (await waiting).path(), "base64")
    // Leave out the head, which the page already prints next to the picture.
    const cover = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = "data:image/png;base64," + data
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = 1200
      canvas.height = 622
      const ctx = canvas.getContext("2d")
      ctx.drawImage(image, 0, 0)
      let top = 0
      while (ctx.getImageData(1, top, 1, 1).data[2] < 33) top++
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(image, 0, top, 2048, 1060, 0, 0, 1200, 622)
      return canvas.toDataURL("image/jpeg", 0.84).split(",")[1]
    }, poster)
    await writeFile("public/plates/" + folder + id + ".jpg", Buffer.from(cover, "base64"))
    await page.close()
  }),
)
await browser.close()
