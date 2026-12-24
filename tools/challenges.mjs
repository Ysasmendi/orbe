// Previews of the challenges for shared links, taken from Orbe itself.
// Run `npm run build` and `npm run preview -- --port 4173`, and then this.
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
for (let i = 0; i < pairs.length; i += 3) await Promise.all(pairs.slice(i, i + 3).map(shoot))
await browser.close()
