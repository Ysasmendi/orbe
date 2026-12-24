import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { emptyScene, emptyTale, newMark, readFile, writeFile, writeLink } from "../src/studio/format.ts"
import type { Tale } from "../src/studio/format.ts"

const messages = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  messages.set(page, errors)
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text())
  })
  page.on("dialog", (dialog) => {
    errors.push("dialog " + dialog.message())
    void dialog.dismiss()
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
const strip = (page: Page) => page.getByRole("group", { name: "Escenas" })
const card = (page: Page) => page.locator(".show-card")
const canvas = (page: Page) => page.locator(".globe canvas").last()

async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
}
async function fresh(page: Page) {
  await start(page, "#crear")
  await page.getByRole("button", { name: /^Desde cero/ }).click()
  await expect(page.locator(".make-title")).toBeVisible()
  // Wait until the globe reaches the first view.
  await page.waitForTimeout(500)
}
/** The story that the browser has stored. */
const stored = (page: Page) =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("orbe:historia:"))
    return key ? (JSON.parse(localStorage.getItem(key)!).tale as Tale) : undefined
  })
const marks = async (page: Page, scene = 0) => (await stored(page))?.scenes[scene]?.marks ?? []

test("a list of places becomes a story that can be presented", async ({ page }) => {
  await start(page)
  await button(page, "Explorar").click()
  await button(page, "Crea tu historia").click()
  await page.getByRole("button", { name: /^Con una lista de lugares/ }).click()
  await page.getByLabel("Título", { exact: true }).fill("Un viaje a las Indias")
  await page
    .getByLabel("Un lugar por línea")
    .fill("Sevilla, 1503: Aquí empieza el viaje.\nLa Habana, 1519: Una parada.\nXyzzyburgo\nVeracruz")
  await expect(page.locator(".list-found")).toContainText("No lo encuentro")
  await button(page, "Crear 3 escenas").click()

  await expect(page.locator(".make-title")).toHaveValue("Un viaje a las Indias")
  await expect(strip(page).getByRole("button", { name: /^Escena \d/ })).toHaveCount(3)
  await expect(page.locator(".make-panel select")).toHaveValue("1500")
  await strip(page).getByRole("button", { name: "Escena 2: La Habana" }).click()
  await expect(page.locator(".make-panel textarea")).toHaveValue("Una parada.")
  await expect(page.locator(".make-panel select")).toHaveValue("1530")
  await expect(page.locator(".mark-list")).toContainText("Ruta")

  await button(page, "Presentar").click()
  await expect(page.getByText("Historia de un visitante, sin comprobar por Orbe")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Un viaje a las Indias" })).toBeVisible()
  await page.keyboard.press("ArrowRight")
  await expect(card(page)).toContainText("Aquí empieza el viaje.")
  await expect(card(page)).toContainText("Fronteras aproximadas de 1500")
  await page.keyboard.press("ArrowRight")
  await expect(card(page)).toContainText("La Habana")
  await page.keyboard.press("End")
  await expect(page.getByRole("button", { name: "Volver a verla" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.locator(".make-title")).toBeVisible()
})

test("stops, routes and drawings are placed, moved, undone and kept", async ({ page }) => {
  await fresh(page)
  await button(page, "Parada").click()
  await page.mouse.click(700, 300)
  await expect(page.getByLabel("Nombre en el mapa")).toBeFocused()
  await page.keyboard.type("Mi casa")
  await page.keyboard.press("Enter")
  await expect(page.locator(".mark-list")).toContainText("Mi casa")
  await expect.poll(async () => (await marks(page)).map((m) => m.text)).toEqual(["Mi casa"])
  const [before] = await marks(page)

  // Pull it with the mouse.
  await page.mouse.move(700, 300)
  await page.mouse.down()
  await page.mouse.move(740, 320, { steps: 4 })
  await page.mouse.move(790, 340, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await marks(page))[0].points[0][0]).toBeGreaterThan(before.points[0][0] + 1)

  await page.keyboard.press("Escape")
  await page.keyboard.press("u")
  await page.mouse.click(600, 260)
  await page.mouse.click(700, 380)
  await page.mouse.click(860, 420)
  await button(page, "Último punto").click()
  await page.mouse.click(830, 400)
  await button(page, "Terminar").click()
  await expect.poll(async () => (await marks(page)).at(-1)?.points.length).toBe(3)

  await button(page, "Dibujar").click()
  await page.mouse.move(620, 420)
  await page.mouse.down()
  await page.mouse.move(680, 460, { steps: 8 })
  await page.mouse.move(760, 440, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await marks(page)).map((m) => m.kind)).toEqual(["place", "route", "pen"])

  await button(page, "Deshacer").click()
  await expect.poll(async () => (await marks(page)).length).toBe(2)
  await button(page, "Rehacer").click()
  await expect.poll(async () => (await marks(page)).length).toBe(3)

  await page.locator(".make-title").fill("Mi barrio")
  await expect.poll(async () => (await stored(page))?.title).toBe("Mi barrio")
  await page.reload()
  await expect(page.locator(".make-title")).toHaveValue("Mi barrio", { timeout: 25000 })
  await expect(page.locator(".mark-list li")).toHaveCount(3)

  await button(page, "Volver a tus historias").click()
  await expect(page.locator(".tale-list")).toContainText("Mi barrio")
  await button(page, "Cerrar").click()
  await expect(button(page, "Explorar")).toBeVisible()
  await expect(page.locator(".studio-open")).toHaveCount(0)
})

test("each scene keeps its own view of the globe", async ({ page }) => {
  await fresh(page)
  await page.getByLabel("Añadir un lugar por su nombre").fill("lisboa")
  await page.keyboard.press("Enter")
  await expect(page.getByLabel("Título", { exact: true })).toHaveValue("Lisboa")
  await page.getByLabel("Añadir un lugar por su nombre").fill("macao")
  await page.locator(".place-results div").first().getByRole("button", { name: "En otra escena" }).click()
  await expect(strip(page).getByRole("button", { name: /^Escena \d/ })).toHaveCount(2)
  await expect.poll(async () => (await marks(page, 1)).map((m) => m.kind)).toEqual(["route", "place"])
  await page.waitForTimeout(400)
  const at = async () => (await stored(page))!.scenes[1].view
  const before = await at()
  await page.mouse.move(700, 300)
  await page.mouse.down()
  await page.mouse.move(790, 330, { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => (await at()).lon).not.toBe(before.lon)
  expect((await stored(page))!.scenes[0].view.lon).toBeCloseTo(-9.1, 0)

  await page.getByRole("button", { name: /^La vista se guarda sola/ }).click()
  await page.waitForTimeout(900)
  const fixed = await at()
  await page.mouse.move(700, 300)
  await page.mouse.down()
  await page.mouse.move(600, 330, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  expect(await at()).toEqual(fixed)
})

test("a shared story opens as plain text, with a notice, and can be copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const nasty = '<img src="x" onerror="alert(1)"><script>alert(2)</script>'
  const tale: Tale = {
    ...emptyTale(),
    title: "Historia " + nasty,
    author: "Alguien",
    intro: nasty,
    sources: "javascript:alert(3)\nhttps://example.com",
    scenes: [
      emptyScene({
        title: nasty,
        text: "Primera línea\n" + nasty,
        marks: [newMark("place", [[-3.7, 40.4]], { text: nasty.slice(0, 50) })],
      }),
    ],
  }
  await start(page, await writeLink(tale))
  await expect(page.getByText("Historia de un visitante, sin comprobar por Orbe")).toBeVisible()
  await expect(page.locator(".show-cover h1")).toHaveText("Historia " + nasty)
  await button(page, "Empezar").click()
  await expect(card(page).locator("h2")).toHaveText(nasty)
  await expect(card(page).locator("img, script, a")).toHaveCount(0)
  await page.keyboard.press("End")
  await expect(page.locator(".show-sources")).toContainText("https://example.com")
  await expect(page.locator(".studio a")).toHaveCount(0)
  // Looking at it keeps nothing. Only a copy does.
  expect(await stored(page)).toBeUndefined()
  await button(page, "Hacer mi versión").click()
  await expect(page.locator(".make-title")).toHaveValue("Historia " + nasty)
  expect((await stored(page))?.scenes[0].marks).toHaveLength(1)

  await button(page, "Compartir").click()
  await button(page, "Copiar el enlace").click()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toContain("historia.html#1")
  const other = await context.newPage()
  await other.goto(link)
  await expect(other.locator(".show-cover h1")).toHaveText("Historia " + nasty, { timeout: 30000 })
  await other.close()
})

test("the studio and its examples also speak English", async ({ page }) => {
  await start(page, "en.html#crear/ejemplo-danubio")
  await expect(page.locator(".show-cover h1")).toHaveText("The Danube, one river and ten countries")
  await expect(page.getByText("An example by Orbe")).toBeVisible()
  await button(page, "Use it as a base").click()
  await page.getByLabel("Add a place by name").fill("cologne")
  await expect(page.locator(".place-results")).toContainText("Cologne")
  await button(page, "Share").click()
  await expect(page.getByLabel("Link to the story")).toHaveValue(/historia-en\.html#1/)
})

test("a broken link explains what happened", async ({ page }) => {
  await start(page, "#historia/1abcdef")
  await expect(page.getByText(/enlace.*(incompleto|dañado|cortado)/i)).toBeVisible()
})

test("a story travels in a file", async ({ page }) => {
  await start(page, "#crear/ejemplo-bisabuela")
  await expect(page.getByText("Ejemplo de Orbe")).toBeVisible()
  await button(page, "Usarla como base").click()
  await button(page, "Compartir").click()
  const waiting = page.waitForEvent("download")
  await button(page, "Descargar el archivo").click()
  const download = await waiting
  expect(download.suggestedFilename()).toBe("la-maleta-de-la-bisabuela.orbe.json")
  const tale = readFile(readFileSync(await download.path(), "utf8"))!
  expect(tale.scenes).toHaveLength(4)
  expect(tale.author).toBe("")
  await page.keyboard.press("Escape")
  await button(page, "Volver a tus historias").click()

  const file = (text: string) => ({
    name: "x.orbe.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  })
  await page.locator('.tale-library input[type="file"]').setInputFiles(file('{"a":1}'))
  await expect(page.locator(".toast")).toContainText(/archivo/i)
  await page
    .locator('.tale-library input[type="file"]')
    .setInputFiles(file(writeFile({ ...tale, title: "Del archivo" })))
  await expect(page.locator(".show-cover h1")).toHaveText("Del archivo")
  await expect(page.getByText("Historia de un visitante, sin comprobar por Orbe")).toBeVisible()
})

test("a story can be deleted only after confirming", async ({ page }) => {
  await start(page, "#crear/ejemplo-danubio")
  await button(page, "Usarla como base").click()
  await button(page, "Volver a tus historias").click()
  const row = page.locator(".tale-list li")
  await row.getByRole("button", { name: /^Borrar/ }).click()
  await expect(row).toHaveCount(1)
  await row.locator(".tale-doubt button").first().click()
  await expect(row).toHaveCount(0)
  expect(await stored(page)).toBeUndefined()
})

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test("a story can be made and presented", async ({ page }) => {
    await fresh(page)
    await button(page, "Parada").tap()
    await page.touchscreen.tap(195, 330)
    await page.getByLabel("Nombre en el mapa").fill("Aquí")
    await button(page, "Cerrar el panel").tap()
    await expect(page.locator(".make-panel")).toBeHidden()
    await page.locator(".strip-panel").tap()
    await page.getByLabel("Título", { exact: true }).fill("Mi parada")
    await button(page, "Cerrar el panel").tap()
    await button(page, "Presentar").tap()
    await button(page, "Empezar").tap()
    await expect(card(page)).toContainText("Mi parada")
    for (const part of [card(page), page.locator(".show-nav"), page.locator(".show-top")]) {
      const box = (await part.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(390)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await expect(canvas(page)).toBeVisible()
  })
})
