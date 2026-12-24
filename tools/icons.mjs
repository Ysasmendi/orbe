/** Draw the icons of the installed app from public/orbe.svg. */
import { chromium } from "@playwright/test"
import { readFileSync } from "node:fs"

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const svg = "data:image/svg+xml;base64," + readFileSync("public/orbe.svg").toString("base64")
// Android may crop a maskable icon to a circle of 80 % of its width.
for (const [name, size, share] of [
  ["icon-180", 180, 0.8],
  ["icon-192", 192, 0.82],
  ["icon-512", 512, 0.82],
  ["icon-maskable-512", 512, 0.62],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(
    `<body style="margin:0;height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,#1c2c48,#0a1222 72%)"><img src="${svg}" style="width:${share * 100}%">`,
  )
  await page.locator("img").evaluate((img) => img.decode())
  await page.screenshot({ path: `public/app/${name}.png` })
  await page.close()
}
await browser.close()
