import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"

const ready = (page: Page) => expect(page.locator(".loader")).toHaveCount(0, { timeout: 60_000 })

test("the switch keeps the place and the choice", async ({ page }) => {
  await page.goto("./#frontera/ESP-FRA")
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await ready(page)
  await page.getByRole("link", { name: "View Orbe in English" }).click()
  await expect(page).toHaveURL(/en\.html#frontera\/ESP-FRA$/)
  await expect(page).toHaveTitle("Orbe — An atlas of borders")
  await expect(page.locator(".details")).toContainText("Pyrenees")
  // The browser is Spanish, but the visitor has just chosen English.
  await page.goto("./#frontera/ESP-FRA")
  await expect(page).toHaveURL(/en\.html#frontera\/ESP-FRA$/)
  await ready(page)
  await page.getByRole("link", { name: "Ver Orbe en español" }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await expect(page).toHaveURL(/#frontera\/ESP-FRA$/)
})

test("search answers to both names of a country in English", async ({ page }) => {
  await page.goto("./en.html")
  await ready(page)
  for (const name of ["Germany", "Alemania"]) {
    await page.getByRole("combobox").fill(name)
    await expect(page.getByRole("option").first()).toContainText("Germany")
  }
})

test.describe("in an English browser", () => {
  test.use({ locale: "en-GB" })
  test("Orbe opens in English and a Spanish link stays Spanish", async ({ page }) => {
    await page.goto("./#frontera/ESP-FRA")
    await expect(page).toHaveURL(/en\.html#frontera\/ESP-FRA$/)
    await page.goto("./?lang=es#frontera/ESP-FRA")
    await expect(page.locator("html")).toHaveAttribute("lang", "es")
    await page.goto("./traza/ESP-FRA.html")
    await expect(page).toHaveURL(/\?lang=es#traza\/ESP-FRA/)
    await page.goto("./traza/en/ESP-FRA.html")
    await expect(page).toHaveURL(/en\.html#traza\/ESP-FRA/)
  })
})
