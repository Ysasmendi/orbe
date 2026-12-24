import { test, expect } from "@playwright/test"
import type { Page, TestInfo } from "@playwright/test"
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const toggle = (page: Page, name: string) => page.getByRole("switch", { name, exact: true })
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.ORBE_CAPTURES) return
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(900)
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector<HTMLCanvasElement>(".globe canvas")
      return canvas && canvas.width >= canvas.clientWidth
    },
    undefined,
    { timeout: 45000 },
  )
  await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 95 })
}
const issues = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  issues.set(page, errors)
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text())
  })
  await page.addInitScript(() => {
    const network = window.fetch
    window.fetch = async (input, init) => {
      if (new URL(input instanceof Request ? input.url : input, location.href).origin !== location.origin)
        return new Response(null, { status: 503 })
      return network(input, init)
    }
  })
})
test.afterEach(async ({ page }) => expect(issues.get(page)).toEqual([]))

test("the solar clock changes illumination, Ultra changes resolution and an offline journey uses natural textures", async ({
  page,
}, info) => {
  test.setTimeout(process.env.ORBE_CAPTURES ? 240000 : 180000)
  await page.goto("./#viaje/everest")
  const canvas = page.locator(".globe canvas").first()
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 30000 })
  const width = () => canvas.evaluate((c: HTMLCanvasElement) => c.width)
  const viewport = await canvas.evaluate((el: HTMLCanvasElement) => el.clientWidth)
  const credit = page.locator(".earth-credit")
  await expect(credit).toContainText("Sentinel-2", { timeout: 45000 })
  await expect(credit).toContainText("Copernicus 2024")
  // Software renderers use a reduced preview while tiles arrive. Compare
  // the two *settled* framebuffers, including after a shared view reload.
  await expect.poll(width, { timeout: 45000 }).toBeGreaterThanOrEqual(viewport)
  const initial = await width()
  await page.waitForLoadState("networkidle")
  await shot(page, info, "alpine")
  await button(page, "Ajustes del mapa").click()
  await shot(page, info, "settings")
  await toggle(page, "Textura satelital").click()
  await expect(credit).not.toBeVisible()
  await toggle(page, "Textura satelital").click()
  await expect(credit).toBeVisible()
  await button(page, "Amanecer").click()
  await expect(page.locator(".solar-head time")).toHaveText("06:15")
  await button(page, "Volar al amanecer").click()
  await expect(page.getByText("81°", { exact: true }).first()).toBeVisible()
  await page.waitForLoadState("networkidle")
  await expect(page).toHaveURL(/#viaje\/everest\/amanecer$/)
  await shot(page, info, "dawn")
  await page.reload()
  await expect(credit).toContainText("Copernicus 2024", { timeout: 45000 })
  await button(page, "Ajustes del mapa").click()
  await expect(page.locator(".solar-head time")).toHaveText("06:03")
  await expect.poll(width, { timeout: 45000 }).toBe(initial)
  await page.getByRole("button", { name: "Ultra", exact: true }).click()
  await expect.poll(width, { timeout: 45000 }).toBeGreaterThan(initial)
  // The Ultra density can be fractional. A one-pixel viewport overrun
  // shifts the topographic image relative to the projected boundary.
  expect(
    await canvas.evaluate((el: HTMLCanvasElement) => {
      const gl = el.getContext("webgl2")!
      const [x, y, w, h] = gl.getParameter(gl.VIEWPORT)
      return [x, y, w - gl.drawingBufferWidth, h - gl.drawingBufferHeight]
    }),
  ).toEqual([0, 0, 0, 0])
  await button(page, "Mediodía").click()
  await expect(page.locator(".solar-head time")).toHaveText("12:00")
  await page.keyboard.press("Escape")
  await page.waitForLoadState("networkidle")
  await shot(page, info, "alpine-ultra")
  await button(page, "Ajustes del mapa").click()
  await button(page, "Noche").click()
  await shot(page, info, "night")
  await button(page, "Reproducir el día").click()
  await expect(page.locator(".solar-head time")).not.toHaveText("00:00")
  await button(page, "Pausar el día").click()
  await button(page, "Atardecer").click()
  await button(page, "Volar al atardecer").click()
  await page.waitForLoadState("networkidle")
  await expect(page).toHaveURL(/#viaje\/everest\/atardecer$/)
  await shot(page, info, "sunset")
})
