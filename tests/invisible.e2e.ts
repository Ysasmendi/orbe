import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"

const messages = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  messages.set(page, errors)
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text())
  })
  await page.addInitScript(() => {
    const network = window.fetch
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      if (url.origin !== location.origin) return new Response(null, { status: 503 })
      return network(input, init)
    }
  })
})
test.afterEach(async ({ page }) => {
  expect(messages.get(page)).toEqual([])
})

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const panel = (page: Page, name = "Fronteras invisibles") => page.getByRole("article", { name })
async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
}

test("opens from the index, changes map and lays the countries on top", async ({ page }) => {
  await start(page)
  await button(page, "Explorar").click()
  await button(page, "Fronteras invisibles").click()
  await expect(page).toHaveURL(/#invisible\/vida$/)
  await expect(panel(page)).toContainText("Las fronteras de los animales y las plantas")
  await button(page, "Horas").click()
  await expect(panel(page).locator(".trace-match strong")).toHaveText(/^44\s%$/, { timeout: 25_000 })
  await page.getByLabel("Poner otro mapa encima").selectOption("paises")
  await expect(page).toHaveURL(/#invisible\/horas\/con-paises$/)
  await expect(panel(page)).toContainText("Las que más coinciden")
  await page.reload()
  await expect(panel(page)).toContainText("Las que más coinciden", { timeout: 25_000 })
  await panel(page).locator(".realm-borders button").first().click()
  await expect(page).toHaveURL(/#frontera\//)
  await button(page, "Volver").click()
  await expect(page).toHaveURL(/#invisible\/horas\/con-paises$/)
})

test("tells stories and leaves one step at a time", async ({ page }) => {
  await start(page, "#invisible/mares/mar-de-china")
  await expect(panel(page)).toContainText("El mar que varios quieren a la vez")
  await button(page, "Historia siguiente").click()
  await expect(page).toHaveURL(/#invisible\/mares\/atolones$/)
  await expect(panel(page)).toContainText("811 km²")
  const download = page.waitForEvent("download")
  await button(page, "Guardar imagen").click()
  expect((await download).suggestedFilename()).toBe("orbe-invisible-mares.jpg")
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/#invisible\/mares$/)
  await page.keyboard.press("Escape")
  await expect(page.locator(".legend")).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test("reads the invisible address of a place on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page, "#invisible/lenguas/47.5,19")
  const card = page.getByRole("region", { name: "Dirección invisible" })
  await expect(card).toContainText("Hungría", { timeout: 25_000 })
  for (const name of ["Euroasiática", "Paleártico", "Danubio", "Urálica", "UTC+1", "Tierra firme"])
    await expect(card).toContainText(name)
  await page.locator(".globe").focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Enter")
  await expect(card).toContainText("con el lugar que tocaste antes")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await button(page, "Cerrar dirección").click()
  await expect(page).toHaveURL(/#invisible\/lenguas$/)
})

test("speaks English", async ({ page }) => {
  await start(page, "en.html#invisible/vida/wallace")
  await expect(panel(page, "Invisible borders")).toContainText("35 kilometres between two worlds")
  await expect(button(page, "Climates")).toBeVisible()
})
