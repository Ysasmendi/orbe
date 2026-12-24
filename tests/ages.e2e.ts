import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" })
const panel = (page: Page, name: string) => page.getByRole("article", { name, exact: true })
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

async function start(page: Page, hash: string, mode = "3d") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 30000 })
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", mode)
}

test("the film goes past events and changes the map on its date", async ({ page }) => {
  await start(page, "#tiempo/1914")
  await button(page, "Película").click()
  const film = panel(page, "La película de los siglos")
  await expect(film.locator(".age-clock strong")).toHaveText("1914")
  await expect(film).toContainText("Catálogo con fechas")
  const next = film.getByRole("button", { name: "Pasar a lo siguiente" })
  await next.click()
  await expect(film.locator(".age-event strong")).toHaveText("Empieza la Gran Guerra")
  await expect(film.getByRole("link", { name: /^Fuente de/ }).first()).toHaveAttribute("href", /World_War_I$/)
  for (let i = 0; i < 4; i++) await next.click()
  await expect(page.locator(".map-select strong")).toHaveText("1919")
  await expect(page).toHaveURL(/#pelicula\/1919\//)
  // The clock follows a date picked by hand, and the space bar plays.
  await button(page, "Mapa de 1815").click()
  await expect(film.locator(".age-clock strong")).toHaveText("1815")
  await page.locator(".globe").focus()
  await page.keyboard.press("Space")
  await expect(button(page, "Pausar")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(film).toHaveCount(0)
  await expect(page).toHaveURL(/#tiempo\//)
})

test("a place lists its states and opens the life of one", async ({ page }) => {
  await start(page, "#lugar/49.8400,24.0300")
  const place = panel(page, "Quién mandó aquí")
  await expect(place.getByRole("heading", { name: "Leópolis" })).toBeVisible()
  await expect(place.locator(".age-reigns")).toContainText("Ucrania", { timeout: 30000 })
  await expect(place.locator(".age-reigns")).toContainText("Austria-Hungría")
  await place.getByRole("button", { name: "Seguir la vida de Austria-Hungría" }).click()
  const life = panel(page, "Vidas de los estados")
  await expect(life.getByRole("heading", { name: "Los Habsburgo y Austria" })).toBeVisible()
  await expect(page).toHaveURL(/#vida\/austria\//)
  await life.getByRole("button", { name: /^1700: / }).click()
  await expect(page.locator(".map-select strong")).toHaveText("1700")
  await life.getByRole("button", { name: "Ver todas las vidas" }).click()
  await life.getByRole("searchbox").fill("venec")
  await life.getByRole("button", { name: /Venecia/ }).click()
  await expect(life.getByRole("heading", { name: "Venecia" })).toBeVisible()
})

test("two dates share the globe on each side of a line", async ({ page }) => {
  await start(page, "#fechas/1914/1919")
  const dates = panel(page, "Dos fechas, un mapa")
  await expect(dates.locator(".age-flows")).toContainText("Finlandia", { timeout: 30000 })
  const line = page.getByRole("slider", { name: "Línea entre las dos fechas" })
  await line.focus()
  await page.keyboard.press("ArrowLeft")
  await expect(line).toHaveAttribute("aria-valuenow", "47")
  const box = (await line.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, 400)
  await page.mouse.down()
  await page.mouse.move(700, 400, { steps: 4 })
  await page.mouse.up()
  await expect(line).toHaveAttribute("aria-valuenow", "59")
  await dates.getByLabel("A la derecha").selectOption("1815")
  await expect(dates).toContainText("Cada fecha viene de una colección distinta")
  await expect(page).toHaveURL(/#fechas\/1914\/1815\//)
})

test("the tools fit on a phone and read in English", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto("./en.html#pelicula/1492")
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 30000 })
  const film = panel(page, "The film of the centuries")
  await film.getByRole("button", { name: "Go to the next moment" }).click()
  await expect(film.locator(".age-event strong")).toHaveText("Tordesillas divides the ocean")
  const [a, b] = [await film.boundingBox(), await page.locator(".time-machine").boundingBox()]
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y)
  expect(b!.y + b!.height).toBeLessThanOrEqual(780)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test("territories are tinted without WebGL too", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, id: string, ...args: unknown[]) {
        return id === "webgl2" ? null : Reflect.apply(get, this, [id, ...args])
      },
    })
  })
  await start(page, "#vida/mongoles/1279/46,98,4200,0,0", "2d")
  const { x, y } = await page.evaluate(() => ({ x: innerWidth, y: innerHeight }))
  // The Mongols are blue here and the steppe of Asia is not.
  const blue = () =>
    page.evaluate(
      ([w, h]) => {
        const canvas = document.querySelector<HTMLCanvasElement>(".globe canvas")!
        const scale = canvas.width / w
        const { data } = canvas
          .getContext("2d")!
          .getImageData(
            Math.round((w / 2) * scale),
            0,
            Math.round((w / 3) * scale),
            Math.round((h / 2) * scale),
          )
        let n = 0
        for (let i = 0; i < data.length; i += 4) if (data[i + 2] > data[i] && data[i] > 40) n++
        return n / (data.length / 4)
      },
      [x, y],
    )
  await expect.poll(blue, { timeout: 20000 }).toBeGreaterThan(0.3)
})
