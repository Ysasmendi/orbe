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
const panel = (page: Page, name = "Mapas temáticos") => page.getByRole("article", { name })
async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
}

test("opens from the layers, changes map and goes to the closest date", async ({ page }) => {
  await start(page)
  await button(page, "Capas del atlas").click()
  await button(page, "Reinos").click()
  await expect(page).toHaveURL(/#tema\/reinos\/hoy$/)
  await expect(panel(page)).toContainText("Los más grandes de esta fecha, hoy")
  await expect(panel(page)).toContainText("Rusia")
  await button(page, "Religión").click()
  await expect(panel(page)).toContainText("La religión de más personas")
  await button(page, "Fecha anterior").click()
  await expect(page).toHaveURL(/#tema\/fe\/1815$/)
  await expect(panel(page)).toContainText("Lo que se rezaba en palacio")
  await button(page, "Gobierno").click()
  await expect(page).toHaveURL(/#tema\/gobierno\/1815$/)
  await button(page, "Terreno").click()
  await expect(page).toHaveURL(/#tema\/terreno\/hoy$/)
  await expect(page.getByLabel("Fecha del mapa")).toHaveCount(0)
  await button(page, "Volver al atlas").click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/tema/)
})

test("opens the card of a place and keeps it through maps and years", async ({ page }) => {
  await start(page, "#tema/casas/1530/Espa%C3%B1a")
  const card = page.getByRole("region", { name: "España" })
  await expect(card).toContainText("Habsburgo", { timeout: 25_000 })
  await expect(card).toContainText("Catolicismo")
  await card.getByRole("button", { name: /Religión/ }).click()
  await expect(page).toHaveURL(/#tema\/fe\/1530\/Espa%C3%B1a$/)
  await page.getByLabel("Fecha del mapa").press("ArrowRight")
  await expect(page).toHaveURL(/#tema\/fe\/1600\/Espa%C3%B1a$/)
  await page.keyboard.press("Escape")
  await expect(card).toHaveCount(0)
  await expect(page).toHaveURL(/#tema\/fe\/1600$/)
  await panel(page)
    .getByRole("button", { name: /Protestantismo/ })
    .click()
  await expect(panel(page).getByRole("button", { name: /Protestantismo/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  )
  const download = page.waitForEvent("download")
  await button(page, "Guardar imagen").click()
  expect((await download).suggestedFilename()).toBe("orbe-religión-1600.jpg")
})

test("paints the globe, and a touch in the middle opens the territory there", async ({ page }) => {
  await start(page, "#tema/imperios/1914")
  await expect(panel(page)).toContainText("Reino Unido", { timeout: 25_000 })
  await panel(page)
    .getByRole("button", { name: /El mundo repartido/ })
    .click()
  await expect(page).toHaveURL(/#tema\/imperios\/1914$/)
  // Every flight has an end. Wait until the globe stops answering with sea.
  const globe = page.locator(".globe")
  const box = (await globe.boundingBox())!
  await expect(async () => {
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.42)
    await expect(page.getByRole("button", { name: "Cerrar ficha" })).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 25_000 })
  await expect(page).toHaveURL(/#tema\/imperios\/1914\/.+/)
})

test("lets the years go by and stops at a touch", async ({ page }) => {
  await start(page, "#tema/reinos/1500")
  await expect(panel(page)).toContainText("en 1500", { timeout: 25_000 })
  await button(page, "Pasar los años").click()
  await expect(page).toHaveURL(/#tema\/reinos\/1530$/, { timeout: 15_000 })
  await button(page, "Parar los años").click()
  await expect(button(page, "Pasar los años")).toBeVisible()
})

test("fits a phone, and speaks English", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("./en.html#tema/riqueza/1900")
  const sheet = panel(page, "Map modes")
  await expect(sheet).toContainText("How much each person produces", { timeout: 25_000 })
  await expect(sheet).toContainText("2011 dollars per person per year, in 1900")
  const wide = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(wide).toBeLessThanOrEqual(390)
  const bar = (await page.locator(".theme-bar").boundingBox())!,
    box = (await sheet.boundingBox())!
  expect(bar.y + bar.height).toBeLessThan(box.y)
})
