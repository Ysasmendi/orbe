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
const panel = (page: Page, name: string) => page.getByRole("article", { name, exact: true })
async function start(page: Page, hash: string) {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
}

test("chooses a campaign, follows it and compares the maps at the end", async ({ page }) => {
  await start(page, "#campanas")
  const shelf = page.getByRole("dialog", { name: "Grandes campañas" })
  await expect(shelf.locator(".campaign-shelf button")).toHaveCount(13)
  await button(page, "México").click()
  await expect(shelf).toHaveCount(0)
  const story = panel(page, "México")
  await expect(story).toContainText("La caída de Tenochtitlan")
  await expect(page).toHaveURL(/#campana\/mexico$/)
  await button(page, "Etapa siguiente").click()
  await expect(story).toContainText("Salir sin permiso")
  await expect(page).toHaveURL(/#campana\/mexico\/[a-z]+$/)
  await page.locator(".campaign-ruler button").last().click()
  await expect(story).toContainText("Nueva España")
  await expect(story).toContainText("mapa de 1530")
  await expect(button(page, "Etapa siguiente")).toBeDisabled()
  await button(page, "Antes").click()
  await expect(story).toContainText("mapa de 1500")
  // One step out at a time: the cover first, and then the atlas.
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/#campana\/mexico$/)
  await page.keyboard.press("Escape")
  await expect(story).toHaveCount(0)
  await expect(page).not.toHaveURL(/campana/)
})

test("sees the same war from the other side, and a battle in three moves", async ({ page }) => {
  await start(page, "#campana/anibal/cannas")
  const story = panel(page, "Aníbal")
  await expect(story).toContainText("El abrazo", { timeout: 25_000 })
  await expect(story).toContainText("Se discute")
  const plan = page.getByRole("region", { name: "Cómo fue la batalla" })
  await expect(plan).toContainText("El cebo")
  await plan.getByRole("button", { name: "3", exact: true }).click()
  await expect(plan).toContainText("La bolsa se cierra")
  await story.getByRole("button", { name: /Míralo desde el otro bando/ }).click()
  await expect(panel(page, "Escipión")).toBeVisible()
  await expect(page).toHaveURL(/#campana\/escipion\/[a-z]+$/)
})

test("plays by itself until somebody takes hold of the globe", async ({ page }) => {
  await start(page, "#campana/rusia")
  await expect(panel(page, "Rusia, 1812")).toBeVisible({ timeout: 25_000 })
  await button(page, "Empezar la campaña").click()
  await expect(page).toHaveURL(/#campana\/rusia\/[a-z]+$/)
  await expect(button(page, "Parar la campaña")).toBeVisible()
  await page.locator(".globe").focus()
  await page.keyboard.press("ArrowLeft")
  await expect(button(page, "Seguir la campaña")).toBeVisible()
})

test("an unknown campaign opens the shelf", async ({ page }) => {
  await start(page, "#campana/atlantida")
  await expect(page.getByRole("dialog", { name: "Grandes campañas" })).toBeVisible({ timeout: 25_000 })
})

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test("the text, the stages and the map fit together", async ({ page }) => {
    await start(page, "#campana/lepanto")
    const story = panel(page, "Lepanto")
    await expect(story).toBeVisible({ timeout: 25_000 })
    await button(page, "Etapa siguiente").click()
    await expect(story).toContainText("La isla que lo empezó todo")
    const bar = (await page.locator(".campaign-bar").boundingBox())!,
      sheet = (await story.boundingBox())!
    expect(sheet.y - (bar.y + bar.height)).toBeGreaterThan(250)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })
})
