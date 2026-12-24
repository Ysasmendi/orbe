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

const room = (page: Page) => page.getByRole("dialog")
const button = (page: Page, name: string) => room(page).getByRole("button", { name, exact: true })
const map = (page: Page) => room(page).locator(".plate-map canvas[data-ready]")

async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
}

test("opens a plate from the gallery and reads its places", async ({ page }) => {
  await start(page)
  await page.getByRole("button", { name: "Explorar", exact: true }).click()
  await page.getByRole("button", { name: "Láminas con historia", exact: true }).click()
  await expect(room(page).getByRole("listitem")).toHaveCount(6)
  await room(page)
    .getByRole("button", { name: /La plata que dio/ })
    .click()
  await expect(page).toHaveURL(/#lamina\/plata$/)
  await expect(map(page)).toBeVisible()

  await page.goto("./#lamina/plata/manila")
  const card = room(page).getByRole("region", { name: "Manila" })
  await expect(card).toContainText("Unas 50 t")
  await expect(map(page)).toBeVisible()
  await button(page, "Lugar siguiente").click()
  await expect(page).toHaveURL(/#lamina\/plata\/canton$/)
  await expect(room(page).getByRole("region", { name: "Cantón" })).toBeVisible()

  // Escape steps back: the card, the plate and the gallery.
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/#lamina\/plata$/)
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/#laminas$/)
  await page.keyboard.press("Escape")
  await expect(room(page)).toHaveCount(0)
})

test("selects a place on the map and zooms", async ({ page }) => {
  await start(page, "#lamina/sacudida")
  await expect(map(page)).toBeVisible()
  const box = (await room(page).locator(".plate-map").boundingBox())!
  // The circle of Kamchatka, on the upper edge.
  await page.mouse.move(box.x + box.width * 0.378, box.y + box.height * 0.12)
  await page.mouse.down()
  await page.mouse.up()
  await expect(room(page).getByRole("region", { name: "Kamchatka" })).toContainText(/M\s9,0/)
  await button(page, "Cerrar la ficha").click()
  await expect(button(page, "Alejar")).toBeDisabled()
  await button(page, "Acercar").click()
  await expect(button(page, "Alejar")).toBeEnabled()
})

test("visits a place on the globe and comes back", async ({ page }) => {
  await start(page, "#lamina/telon/berlin")
  await button(page, "Ver en el globo").click()
  await expect(room(page)).toHaveCount(0)
  await expect(page.getByLabel("Coordenadas del centro")).toContainText("52.5", { timeout: 20_000 })
  await page.getByRole("button", { name: "Volver a la lámina" }).click()
  await expect(page).toHaveURL(/#lamina\/telon\/berlin$/)
  await room(page)
    .getByRole("link", { name: /Chronik der Mauer/ })
    .focus()
  await button(page, "Volver al globo").click()
  await expect(room(page)).toHaveCount(0)
})

test("follows a place to its sheet in the atlas", async ({ page }) => {
  await start(page, "#lamina/muros/corea")
  await room(page).getByRole("link", { name: "Historia de esta frontera" }).click()
  await expect(room(page)).toHaveCount(0)
  await expect(page).toHaveURL(/#frontera\/KOR-PRK/)
})

test("downloads the poster and shares a page with its own preview", async ({ page }) => {
  await start(page, "#lamina/telon")
  await expect(map(page)).toBeVisible()
  const download = page.waitForEvent("download")
  await button(page, "Descargar póster").click()
  expect((await download).suggestedFilename()).toBe("orbe-lamina-telon.png")

  const reply = await page.request.get("./lamina/telon.html")
  expect(await reply.text()).toContain('plates/telon.jpg"')
  await page.goto("./lamina/telon.html#berlin")
  await expect(page).toHaveURL(/\?lang=es#lamina\/telon\/berlin$/)
  await expect(room(page).getByRole("region", { name: "Berlín" })).toBeVisible({ timeout: 25_000 })
})

test("fits a phone and lists every place under the map", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await start(page, "#lamina/suspiro")
  await expect(map(page)).toBeVisible()
  const list = room(page).getByRole("navigation", { name: "Lugares de la lámina" })
  await expect(list.getByRole("button")).toHaveCount(12)
  await list.getByRole("button", { name: /Biafra/ }).click()
  await expect(room(page).getByRole("region", { name: "Biafra" })).toBeInViewport()
  await expect(map(page)).toBeInViewport()
  const wide = await room(page).evaluate((e) => e.scrollWidth - e.clientWidth)
  expect(wide).toBeLessThanOrEqual(0)
})

test("speaks English, also in the poster and the shared page", async ({ page }) => {
  await page.goto("./lamina/en/telon.html#berlin")
  await expect(page).toHaveURL(/en\.html#lamina\/telon\/berlin$/)
  await expect(room(page).getByRole("heading", { name: "The curtain that split Europe in two" })).toBeVisible(
    {
      timeout: 25_000,
    },
  )
  await expect(room(page).getByRole("region", { name: "Berlin" })).toContainText("On 13 August 1961")
  await expect(map(page)).toBeVisible()
  const download = page.waitForEvent("download")
  await button(page, "Download poster").click()
  expect((await download).suggestedFilename()).toBe("orbe-plate-telon.png")
})
