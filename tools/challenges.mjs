// Previews of the challenges for shared links, taken from Orbe itself.
// Run `npm run build` and `npm run preview -- --port 4173`, and then this.
// Add --world to renew only the picture of the simulated worlds.
import { mkdirSync, readFileSync } from "node:fs"
import { chromium } from "@playwright/test"

const pairs = [...readFileSync("src/trace.ts", "utf8").matchAll(/pair: "([A-Z]{3}-[A-Z]{3})"/g)].map(
  (m) => m[1],
)
mkdirSync("public/traza", { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--enable-unsafe-swiftshader"],
})
const shoot = async (pair) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" })
  await page.goto("http://127.0.0.1:4173/#traza/" + pair)
  await page.locator('.globe[data-loaded="true"]').waitFor()
  // Keep the credit of the imagery inside the picture.
  await page.addStyleTag({ content: ".interface, .toast { visibility: hidden !important }" })
  await page.waitForTimeout(6000)
  await page.screenshot({ path: `public/traza/${pair}.jpg`, type: "jpeg", quality: 84 })
  await page.close()
}
// The simulated world halfway, for its own page.
const world = async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" })
  await page.goto("http://127.0.0.1:4173/#mundo/210")
  await page.getByText("Todas las fronteras cerradas").waitFor({ timeout: 60000 })
  await page.getByLabel("Avance de los países").fill("0.5")
  await page.addStyleTag({ content: ".interface, .toast { visibility: hidden !important }" })
  await page.waitForTimeout(4000)
  await page.screenshot({ path: "public/mundo.jpg", type: "jpeg", quality: 84 })
  await page.close()
}
if (process.argv.includes("--world")) pairs.length = 0
await world()
for (let i = 0; i < pairs.length; i += 3) await Promise.all(pairs.slice(i, i + 3).map(shoot))
await browser.close()
