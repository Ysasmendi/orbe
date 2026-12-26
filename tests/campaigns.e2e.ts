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
  await expect(shelf.getByRole("status")).toHaveText("13 campañas · 113 etapas")
  await button(page, "Antigüedad").click()
  await expect(shelf.locator(".campaign-shelf button")).toHaveCount(6)
  await expect(button(page, "México")).toHaveCount(0)
  await button(page, "Siglos XVI–XVII").click()
  await expect(shelf.getByRole("status")).toHaveText("4 campañas · 30 etapas")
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
  await button(page, "Ampliar plano").click()
  const enlarged = page.getByRole("dialog", { name: "Cannas" })
  await expect(enlarged).toContainText("La bolsa se cierra")
  await expect(enlarged.getByRole("listitem")).toHaveText(["Aníbal y Cartago", "Roma"])
  await enlarged.getByRole("button", { name: "1", exact: true }).click()
  await expect(enlarged).toContainText("El cebo")
  await page.keyboard.press("Escape")
  await expect(enlarged).toHaveCount(0)
  await expect(page).toHaveURL(/#campana\/anibal\/cannas$/)
  await expect(plan).toContainText("El cebo")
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

test("the campaign track leaves the footer controls accessible on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page, "#campana/anibal/cannas")
  const bar = page.locator(".campaign-bar")
  const hide = button(page, "Ocultar controles")
  await expect(bar).toBeVisible({ timeout: 25_000 })
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1221, 2000]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(hide).toBeVisible()
    const track = (await bar.boundingBox())!
    const controls = (await hide.boundingBox())!
    expect(controls.x - (track.x + track.width)).toBeGreaterThanOrEqual(12)
    await hide.click({ trial: true })
  }
})

test("the index pauses playback, remembers the current stage and works in English", async ({ page }) => {
  await start(page, "en.html#campana/napoleon")
  await button(page, "Start the campaign").click()
  const open = button(page, "Campaign stages")
  await open.click()
  const index = page.getByRole("dialog", { name: "Campaign stages" })
  await expect(index.locator("[aria-current]")).toContainText("Italy makes him famous")
  await index.getByRole("button", { name: /Pretending to be weak/ }).click()
  await expect(page).toHaveURL(/#campana\/napoleon\/austerlitz$/)
  await expect(button(page, "Play the campaign")).toBeVisible()
  await open.click()
  await expect(index.locator("[aria-current]")).toContainText("Pretending to be weak")
  await page.keyboard.press("Escape")
  await expect(index).toHaveCount(0)
  await expect(open).toBeFocused()
  const markers = page.locator(".campaign-ruler button")
  await markers.nth(4).focus()
  await page.keyboard.press("ArrowRight")
  await expect(markers.nth(5)).toBeFocused()
  await expect(page).toHaveURL(/#campana\/napoleon\/austerlitz$/)
  await page.keyboard.press("End")
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/#campana\/napoleon\/despues$/)
  await page.keyboard.press("Home")
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/#campana\/napoleon\/italia$/)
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

  test("all twelve markers fit and the map is usable with the story folded", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await start(page, "#campana/napoleon")
    const story = panel(page, "Napoleón")
    const track = page.locator(".campaign-ruler")
    await expect(track.locator("button")).toHaveCount(12)
    const boxes = await track.locator("button").evaluateAll((buttons) =>
      buttons.map((b) => {
        const { left, right, width, height } = b.getBoundingClientRect()
        return { left, right, width, height }
      }),
    )
    for (const [i, box] of boxes.entries()) {
      expect(box.width).toBeGreaterThanOrEqual(24)
      expect(box.height).toBeGreaterThanOrEqual(24)
      if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right - 0.1)
    }
    const top = (await story.boundingBox())!.y
    await button(page, "Plegar la ficha").tap()
    await expect(story.locator(".sheet-body")).toBeHidden()
    expect((await story.boundingBox())!.y).toBeGreaterThan(top + 100)
    await track.locator("button").nth(4).tap()
    await expect(page).toHaveURL(/#campana\/napoleon\/austerlitz$/)
    await expect(story.locator(".campaign-resume")).toHaveText("Fingir debilidad")
    const date = page.locator(".campaign-index-open small")
    await expect(date).toHaveText("2 de diciembre de 1805")
    expect(await date.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await button(page, "Mostrar la ficha").tap()
    await expect(story.locator("h2")).toHaveText("Fingir debilidad")
    await button(page, "Índice de etapas").tap()
    const index = page.getByRole("dialog", { name: "Índice de etapas" })
    await index.getByRole("button", { name: /Cien días más/ }).tap()
    await expect(page).toHaveURL(/#campana\/napoleon\/waterloo$/)
    await button(page, "Índice de etapas").tap()
    await expect(index.locator("[aria-current]")).toBeInViewport({ ratio: 0.9 })
  })
})
