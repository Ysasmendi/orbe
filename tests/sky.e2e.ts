import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true })
const panel = (page: Page) => page.getByRole("article", { name: "Luz y cielo de la Tierra" })
const issues = new WeakMap<Page, string[]>()

test.use({ timezoneId: "Europe/Madrid" })
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  issues.set(page, errors)
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text())
  })
})
test.afterEach(async ({ page }) => expect(issues.get(page)).toEqual([]))

test("the sky follows the real clock, can be moved and returns to the present", async ({ page }) => {
  await page.goto("./")
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 30000 })
  await button(page, "La Tierra ahora mismo").click()
  await expect(panel(page)).toBeVisible()
  await expect(page).toHaveURL(/#cielo$/)
  const time = panel(page).locator("time")
  const shown = async () => Date.parse((await time.getAttribute("datetime"))!)
  expect(Math.abs((await shown()) - Date.now())).toBeLessThan(15000)

  await button(page, "1 h/s").click()
  await button(page, "Reproducir").click()
  await expect.poll(async () => (await shown()) - Date.now(), { timeout: 20000 }).toBeGreaterThan(1800000)
  await button(page, "Pausar").click()
  await slider(page, "Hora del día").fill("720")
  await expect(time).toHaveText("12:00")
  await expect(button(page, "Ahora")).toHaveAttribute("aria-pressed", "false")
  await button(page, "Ahora").click()
  await expect(button(page, "En directo")).toHaveAttribute("aria-pressed", "true")
  expect(Math.abs((await shown()) - Date.now())).toBeLessThan(15000)

  await button(page, "Volver al atlas").click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/#cielo/)
})

test("a shared eclipse opens over its path and tells how much of the sun is covered", async ({ page }) => {
  await page.goto("./#cielo/2027-08-02T10:06Z/25.50,33.20,12000")
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 30000 })
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Eclipse total")
  await expect(panel(page).locator("time")).toHaveText("12:06")
  await page.waitForTimeout(1500)
  // The centre of the free part of the map is the point of greatest eclipse.
  const box = (await panel(page).boundingBox())!
  await page.mouse.click(box.x / 2, 400)
  const spot = panel(page).locator(".sky-spot")
  await expect(spot).toContainText("Egipto")
  await expect(spot).toContainText("Sol tapado")
  await button(page, "Quitar la marca").click()
  await expect(spot).toHaveCount(0)
  await panel(page)
    .getByRole("button", { name: /Solsticio de junio/ })
    .click()
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Solsticio de junio")
})

test("the light quality level lasts between visits", async ({ page }) => {
  await page.goto("./#cielo")
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 30000 })
  await button(page, "Ajustes del mapa").click()
  const light = page.getByRole("group", { name: "Calidad" }).getByRole("button", { name: "Ligera" })
  await light.click()
  await expect(light).toHaveAttribute("aria-pressed", "true")
  await page.reload()
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 30000 })
  await expect(page.getByRole("switch", { name: "Auroras" })).toBeDisabled()
})
