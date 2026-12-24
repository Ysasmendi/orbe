// Take the pictures of the studio and its examples.
//   npm run build && npm run preview
//   node tools/studio.mjs
import { chromium } from "@playwright/test"
import { writeFile } from "node:fs/promises"

const jobs = [
  ["studio/vuelta-al-mundo.webp", "vuelta-al-mundo", 9, 800, 500, true],
  ["studio/danubio.webp", "danubio", 3, 800, 500],
  ["studio/bisabuela.webp", "bisabuela", 3, 800, 500, true],
  ["studio/historia.jpg", "vuelta-al-mundo", 9, 1200, 630, true],
  ["discover/crear.webp", "vuelta-al-mundo", 2, 960, 540, true],
]
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--enable-unsafe-swiftshader"],
})
async function shoot([file, id, step, width, height, closer]) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" })
  await page.addInitScript(() => localStorage.setItem("orbe:visited", "true"))
  await page.goto("http://127.0.0.1:4173/#crear/ejemplo-" + id)
  await page.waitForSelector(".show-cover")
  // Without the panels, the globe takes the centre of the picture.
  await page.addStyleTag({
    content: ".show-card { display: none } .interface { opacity: 0 !important }",
  })
  await page
    .locator(".show-steps button")
    .nth(step - 1)
    .click()
  await page.waitForTimeout(2500)
  // A scene with the whole globe can come a little closer.
  if (closer) await page.keyboard.press("+")
  await page.waitForTimeout(3000)
  const shot = (await page.screenshot({ type: "png" })).toString("base64")
  const picture = await page.evaluate(
    async ([data, type]) => {
      const image = new Image()
      image.src = "data:image/png;base64," + data
      await image.decode()
      const canvas = Object.assign(document.createElement("canvas"), {
        width: image.width,
        height: image.height,
      })
      canvas.getContext("2d").drawImage(image, 0, 0)
      return canvas.toDataURL(type, 0.82).split(",")[1]
    },
    [shot, file.endsWith("jpg") ? "image/jpeg" : "image/webp"],
  )
  await writeFile(new URL("../public/" + file, import.meta.url), Buffer.from(picture, "base64"))
  await page.close()
}
await Promise.all(
  [0, 1, 2].map(async () => {
    while (jobs.length) await shoot(jobs.shift())
  }),
)
await browser.close()
