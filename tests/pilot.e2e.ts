import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true })
const cockpit = (page: Page) => page.getByRole("region", { name: "Mandos del avión" })
const heading = async (page: Page) => parseInt(await page.locator("[data-dial=heading]").innerText())

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) =>
    route.request().url().startsWith("http://127.0.0.1") || !route.request().url().startsWith("http")
      ? route.continue()
      : route.fulfill({ status: 503 }),
  )
})

test("a visitor chooses a flight, takes the controls, hands them back and leaves", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  // A shader that does not compile only shows up here.
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text())
  })
  await page.goto("./")
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
  await button(page, "Explorar").click()
  await button(page, "Pilota tú").click()
  await button(page, "El Cervino y el hielo que mueve la raya").click()
  await expect(cockpit(page)).toBeVisible({ timeout: 25000 })
  await expect(page).toHaveURL(/#volar\/cervino/)
  const auto = button(page, "Piloto automático")
  await expect(auto).toHaveAttribute("aria-pressed", "true")
  const before = await heading(page)
  await page.keyboard.down("d")
  await expect(auto).toHaveAttribute("aria-pressed", "false")
  await expect
    .poll(async () => Math.abs((((await heading(page)) - before + 540) % 360) - 180), { timeout: 20000 })
    .toBeGreaterThan(20)
  await page.keyboard.up("d")
  await auto.click()
  await expect(auto).toHaveAttribute("aria-pressed", "true")
  await page.keyboard.press("Escape")
  await expect(cockpit(page)).toHaveCount(0)
  await expect(button(page, "Explorar")).toBeVisible()
  expect(errors).toEqual([])
})

test("dragging the landscape on a phone steers the aircraft", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("./#volar/victoria")
  await expect(cockpit(page)).toBeVisible({ timeout: 25000 })
  const box = (await cockpit(page).boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)
  await page.mouse.move(195, 420)
  await page.mouse.down()
  await page.mouse.move(290, 400, { steps: 4 })
  await expect(button(page, "Piloto automático")).toHaveAttribute("aria-pressed", "false")
  await page.mouse.up()
})

test("any border can be flown from its link", async ({ page }) => {
  await page.goto("./#volar/ESP-FRA")
  await expect(cockpit(page)).toBeVisible({ timeout: 25000 })
  await expect(page).toHaveURL(/#volar\/ESP-FRA/)
})
