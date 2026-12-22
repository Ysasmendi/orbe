import { test, expect } from "@playwright/test"
import type { Page, TestInfo } from "@playwright/test"
import { CameraRig } from "../src/globe/camera.ts"

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const toggle = (page: Page, name: string) => page.getByRole("switch", { name, exact: true })
const shot = async (page: Page, info: TestInfo, name: string) => {
  if (!process.env.ORBE_CAPTURES) return
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState("networkidle")
  await page.waitForTimeout(900)
  await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 95 })
}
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

async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 30000 })
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d")
}

test("time slices can be sampled and compared in the same position", async ({ page }, info) => {
  await start(page)
  await shot(page, info, "home")
  await button(page, "Viajar en el tiempo").click()
  await expect(page.locator(".time-hint")).toContainText("1 de junio")
  const rig = new CameraRig()
  rig.resize(page.viewportSize()!.width, page.viewportSize()!.height)
  const p = rig.projection.project(16.37, 48.2)
  await page.mouse.click(p.x, p.y)
  await expect(page.locator(".time-hint")).toContainText("Austria-Hungría")
  await button(page, "Comparar con las fronteras actuales").click()
  await expect(page.locator(".time-hint")).toContainText("Hoy en azul")
  await expect(page).toHaveURL(/#tiempo\/1914\/[^/]+\/comparar\//)
  await page.reload()
  await expect(page.locator(".time-hint")).toContainText("Austria-Hungría")
  await expect(page.locator(".time-hint")).toContainText("Hoy en azul")
  await shot(page, info, "era")
  await button(page, "Época siguiente").click()
  await expect(page.locator(".time-hint b")).toHaveText("Austria")
  await button(page, "Mapa de 1815").click()
  await expect(page.locator(".time-hint")).toContainText("Límites aproximados")
  await button(page, "Salir del mapa histórico").click()
  await expect(page.getByLabel("Leyenda", { exact: true })).toBeVisible()
})

test("layers can be combined, searched, opened and shared without political boundaries", async ({
  page,
}, info) => {
  test.setTimeout(150000)
  await start(page)
  await button(page, "Capas del atlas").click()
  await toggle(page, "Fronteras actuales").click()
  await toggle(page, "Grandes batallas").click()
  await toggle(page, "Grandes terremotos").click()
  await toggle(page, "Volcanes extintos").click()
  await shot(page, info, "layers")
  await button(page, "Explorar volcanes activos").click()
  await page.getByLabel("Buscar en la capa").fill("teide")
  await page.locator(".layer-list button").first().click()
  await expect(page.locator(".finding")).toContainText("Tenerife")
  await expect(page).toHaveURL(/#capa\/active\/gvp-383030$/)
  await shot(page, info, "teide")
  await button(page, "Volver a la capa").click()
  await button(page, "Todas las capas").click()
  await button(page, "Explorar fallas geológicas").click()
  await page.getByLabel("Buscar en la capa").fill("San Andres")
  await page.locator(".layer-list button").first().click()
  await expect(page.locator(".finding")).toContainText("San Andrés")
  await expect(page.locator(".finding")).toContainText("Longitud del tramo")
  await button(page, "Cerrar ficha").click()
  await button(page, "Capas del atlas").click()
  await button(page, "Explorar grandes impactos").click()
  await page.getByLabel("Buscar en la capa").fill("chicxulub")
  await page.locator(".layer-list button").first().click()
  await expect(page.locator(".finding")).toContainText("150 km")
  await button(page, "Cerrar ficha").click()
  await button(page, "Capas del atlas").click()
  await button(page, "Quitar capas temáticas").click()
  await button(page, "Cerrar capas").click()
  await expect(page.locator(".layer-dock b")).toHaveCount(0)
})

test("phone time navigation and link to a historical event", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page, "#capa/battle/battle-waterloo")
  await expect(page.locator(".finding")).toContainText("Waterloo")
  await button(page, "Ver mapa de 1815").click()
  await expect(page.locator(".time-hint")).toContainText("regiones culturales")
  await shot(page, info, "era-mobile")
  await button(page, "Salir del mapa histórico").click()
  await button(page, "Cerrar ficha").click()
  await button(page, "Volver al globo").click()
  await shot(page, info, "home-mobile")
  await button(page, "Capas del atlas").click()
  await expect(toggle(page, "Grandes batallas")).toBeChecked()
  await shot(page, info, "layers-mobile")
})
test("a chronology opens the dated map and the flight follows, pauses and scrubs", async ({ page }, info) => {
  test.setTimeout(150000)
  await start(page, "#frontera/ESP-FRA")
  await page.locator(".chronicle summary").click()
  await expect(page.locator(".chronicle ol")).toContainText("Llívia")
  await expect(page.getByRole("link", { name: /IGN · El enclave de Llívia/ })).toHaveAttribute(
    "href",
    /#page=136$/,
  )
  await shot(page, info, "border-history")
  await button(page, "Ver mapa de 1871 para 1856–1866").click()
  await expect(page.locator(".time-hint")).toContainText("regiones culturales")
  await button(page, "Salir del mapa histórico").click()
  await button(page, "Recorrer frontera").click()
  await expect(button(page, "Pausar vuelo")).toBeVisible()
  await expect
    .poll(async () => Number(await page.getByLabel("Posición en la frontera").inputValue()), {
      timeout: 32000,
    })
    .toBeGreaterThan(0)
  await button(page, "Pausar vuelo").click()
  await page.getByLabel("Posición en la frontera").fill("450")
  await expect(page.locator(".flight-stats")).toContainText("≈")
  await expect(page.locator(".distance")).toContainText("km")
  await page.getByLabel("Velocidad del vuelo").selectOption("4")
  await button(page, "Altura de vuelo").click()
  await button(page, "Invertir sentido").click()
  await expect(page.locator(".flight-height")).toContainText("Alta")
  // This westward view contains a corner of a level-3 tile. It must still
  // resolve the bundled Pyrenean terrain even without external services.
  await expect(page.locator(".earth-credit")).toContainText("Sentinel-2", { timeout: 30000 })
  await shot(page, info, "flight")
  await button(page, "Continuar vuelo").click()
  await expect
    .poll(async () => Number(await page.getByLabel("Posición en la frontera").inputValue()), {
      timeout: 32000,
    })
    .toBeLessThan(450)
  await button(page, "Acercar").click()
  await expect(button(page, "Continuar vuelo")).toBeVisible()
  await button(page, "Terminar vuelo").click()
  await expect(page).toHaveURL(/#frontera\/ESP-FRA$/)
  await expect(button(page, "Recorrer frontera")).toBeVisible()
})
test("a location in a historic record also appears in the flight profile and shared view", async ({
  page,
}, info) => {
  await start(page, "#frontera/ESP-FRA")
  await page.locator(".chronicle summary").click()
  await button(page, "Volar a Enclave de Llívia").click()
  await expect(page.locator(".flight-notes")).toContainText("1.000 libras")
  await expect(button(page, "Continuar vuelo")).toBeVisible()
  await expect(page).toHaveURL(/#vuelo\/ESP-FRA\/666\.[0-9]+\/1,0,1$/)
  await button(page, "Volar a Isla de los Faisanes").click()
  await expect(page.locator(".flight-place")).toContainText("Isla de los Faisanes")
  await expect(page).toHaveURL(/#vuelo\/ESP-FRA\/8\.[0-9]+\/1,0,1$/)
  await page.reload()
  await expect(page.locator(".flight-notes")).toContainText("1659")
  await expect(page.locator(".flight-place")).toContainText("Isla de los Faisanes")
  await shot(page, info, "landmark")
  const position = page.url()
  await button(page, "Abrir la cronología de 1659").click()
  await expect(page).toHaveURL(/#frontera\/ESP-FRA\/historia\/1659$/)
  await expect(page.locator(".chronicle li[aria-current]")).toBeInViewport()
  await button(page, "Volver").click()
  await expect(page).toHaveURL(position)
  await expect(button(page, "Continuar vuelo")).toBeVisible()
  await expect(page.locator(".flight-place")).toContainText("Isla de los Faisanes")
})

test("shared flight stops at its distance, even on a small screen", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await start(page, "#vuelo/ARG-CHL/3000/-1,2,4")
  await expect(button(page, "Continuar vuelo")).toBeVisible()
  await expect(button(page, "Invertir sentido")).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByLabel("Velocidad del vuelo")).toHaveValue("4")
  await expect(page.locator(".flight-height")).toContainText("Alta")
  await expect(page.locator(".flight-stats")).toContainText("≈")
  await expect(page.locator(".distance")).toContainText("3000 km")
  await shot(page, info, "flight-small")
  await button(page, "Terminar vuelo").click()
  await expect(page.locator(".details")).toContainText("Argentina")
})
test("a historical search opens a specific dated event and reopens it after sharing", async ({
  page,
}, info) => {
  await start(page)
  await page.keyboard.press("/")
  const search = page.getByRole("combobox", { name: "Buscar país o frontera" })
  await search.fill("llivia 1660")
  await page
    .getByRole("option", { name: /1660 · España · Francia/ })
    .first()
    .click()
  await expect(page).toHaveURL(/#frontera\/ESP-FRA\/historia\/1660$/)
  const event = page.locator(".chronicle li[aria-current]")
  await expect(event).toContainText("1.000 libras")
  await expect(event).toBeInViewport()
  await shot(page, info, "record")
  await button(page, "Guardar").click()
  await page.reload()
  await expect(event).toBeInViewport({ timeout: 30000 })
  await expect(button(page, "Quitar de guardados")).toBeVisible()
  await button(page, "Volar a Enclave de Llívia").click()
  await expect(page.locator(".flight-notes")).toContainText("1660")
  await page.evaluate(() => (location.hash = "#vuelo/ARG-CHL/1000"))
  await expect(page.locator(".flight-bar")).toContainText("Argentina")
  await expect(page.locator(".flight-stats")).toContainText("≈")
})
