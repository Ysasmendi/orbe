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
const panel = (page: Page) => page.getByRole("article", { name: "Mundos posibles" })
const share = (page: Page) => page.locator(".realm-result .trace-match strong")

async function settled(page: Page) {
  await expect(page.locator(".realm-clock span")).toHaveText("Todas las fronteras cerradas", {
    timeout: 45_000,
  })
}
async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
}

test("simulates a world, changes its rules and compares it with today", async ({ page }) => {
  await start(page)
  await button(page, "Explorar").click()
  await button(page, "Mundos posibles").click()
  await expect(page).toHaveURL(/#mundo\/210$/)
  await settled(page)
  await expect(share(page)).toHaveText(/^\d+ %$/)
  await button(page, "Comparar con las fronteras de hoy").click()
  await expect(page.getByRole("switch", { name: "Fronteras de hoy" })).toBeChecked()
  await expect(panel(page)).toContainText("No reaparece")
  await panel(page).getByRole("group", { name: "Montañas" }).getByText("No cuentan").click()
  await expect(page).toHaveURL(/#mundo\/010$/)
  await settled(page)
  await panel(page)
    .getByRole("button", { name: /¿Y si Francia no existiera\?/ })
    .click()
  await expect(page).toHaveURL(/#mundo\/210\/sin-FRA$/)
  await settled(page)
  const before = await share(page).innerText()
  await page.reload()
  await settled(page)
  await expect(share(page)).toHaveText(before)
  const download = page.waitForEvent("download")
  await button(page, "Guardar imagen").click()
  expect((await download).suggestedFilename()).toBe("orbe-mundo-posible.jpg")
  await button(page, "Devolver Francia").click()
  await expect(page).toHaveURL(/#mundo\/210$/)
  await settled(page)
  await page.keyboard.press("Escape")
  await expect(page.locator(".legend")).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test("founds a country with the keyboard, selects it and removes it", async ({ page }) => {
  await start(page, "#mundo/210")
  await settled(page)
  // The centre of the initial view lies in Chad.
  await button(page, "Fundar un país").click()
  await expect(panel(page)).toContainText("Toca un lugar en tierra firme")
  await page.locator(".globe").focus()
  await page.keyboard.press("Enter")
  await page.getByLabel("¿Cómo se llama tu país?").fill("Oasis")
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/\/con_2400_1800_Oasis$/)
  await settled(page)
  await page.locator(".globe").focus()
  await page.keyboard.press("Enter")
  const card = page.getByRole("region", { name: "Oasis" })
  await expect(card).toContainText("Tiene frontera con")
  await card.getByRole("button", { name: "Quitar del mundo" }).click()
  await expect(page).toHaveURL(/#mundo\/210$/)
  await settled(page)
  await page.locator(".realm-borders button").first().click()
  await panel(page).getByRole("button", { name: "Abrir la ficha" }).click()
  await expect(page).toHaveURL(/#frontera\//)
  await button(page, "Volver").click()
  await expect(page).toHaveURL(/#mundo\/210$/)
})

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "no-preference" })
  test("plays the growth and leaves the globe free", async ({ page }) => {
    // A link can open the simulation before the relief has arrived.
    await page.route("**/earth/height.webp", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500))
      await route.continue()
    })
    await start(page, "#mundo/210")
    await expect(button(page, "Pausar")).toBeVisible({ timeout: 45_000 })
    await button(page, "Pausar").click()
    await expect(button(page, "Reproducir")).toBeVisible()
    await page.getByRole("slider", { name: "Avance de los países" }).press("End")
    await settled(page)
    const bar = (await page.locator(".realm-bar").boundingBox())!,
      sheet = (await panel(page).boundingBox())!
    expect(sheet.y - bar.y - bar.height).toBeGreaterThan(300)
    expect(sheet.x + sheet.width).toBeLessThanOrEqual(390)
  })
})
