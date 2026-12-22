import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { CameraRig } from "../src/globe/camera.ts"

const messages = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  messages.set(page, errors)
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text())
  })
  // Integration tests must not rely on third-party availability.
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
const toggle = (page: Page, name: string) => page.getByRole("switch", { name, exact: true })
const locationText = (page: Page) => page.getByLabel("Coordenadas del centro")
const details = (page: Page) => page.getByRole("article", { name: "Ficha del atlas" })

async function start(page: Page, hash = "", mode = "3d") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", mode, { timeout: 25000 })
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true")
  await expect(page.locator(".loader")).toHaveCount(0)
}

async function borderPixels(page: Page) {
  return page
    .locator(".globe canvas")
    .last()
    .evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data
      let visible = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] > 128) visible++
      return visible
    })
}

test("unlabelled world, border layers, pointer hit tests, drag and keyboard navigation", async ({ page }) => {
  await start(page)
  const size = page.viewportSize()!
  const rig = new CameraRig()
  rig.resize(size.width, size.height)
  const position = (lon: number, lat: number) => rig.projection.project(lon, lat)
  const count = await borderPixels(page)
  expect(count).toBeGreaterThan(5000)
  await button(page, "Filtrar fronteras").click()
  await button(page, "Naturales").click()
  await expect(button(page, "Filtrar por Ríos y lagos")).toHaveAttribute("aria-pressed", "true")
  await expect(button(page, "Filtrar por Coloniales")).toHaveAttribute("aria-pressed", "false")
  await button(page, "Ver fronteras").click()
  await expect(page.getByLabel("Tipo de frontera")).toHaveValue("natural")
  await page.keyboard.press("Escape")
  await button(page, "Filtrar por Montañas").click()
  await expect.poll(() => borderPixels(page)).toBeLessThan(count * 0.55)
  await button(page, "Mostrar todas").click()
  await button(page, "Origen").click()
  await expect(button(page, "Filtrar por Geométricas")).toHaveCount(0)
  await button(page, "Filtrar por Coloniales").click()
  await button(page, "Ver fronteras").click()
  await expect(page.getByLabel("Tipo de frontera")).toHaveValue("origin-colonial")
  await page.keyboard.press("Escape")
  await button(page, "Mostrar todas").click()
  const historical = position(25, 24.5)
  await page.mouse.click(historical.x, historical.y)
  await expect(page).toHaveURL(/#frontera\/EGY-LBY$/)
  await expect(details(page)).toContainText("Delimitación colonial")
  await page.keyboard.press("r")
  await expect(locationText(page)).toContainText("24.00° N")
  await button(page, "Trazado").click()
  await toggle(page, "Mostrar fronteras").click()
  await expect.poll(() => borderPixels(page)).toBe(0)
  await page.keyboard.press("b")
  await expect.poll(() => borderPixels(page)).toBeGreaterThan(5000)
  const line = position(25, 24.5)
  await page.mouse.move(line.x, line.y)
  await expect(page.locator(".hover-label")).toContainText("Egipto · Libia")
  await page.mouse.click(line.x, line.y)
  await expect(page).toHaveURL(/#frontera\/EGY-LBY\//)
  await expect(details(page)).toContainText("Geométricas")
  await page.keyboard.press("r")
  await expect(locationText(page)).toContainText("24.00° N")
  const country = position(15.5, 26.5)
  await page.mouse.click(country.x, country.y)
  await expect(page).toHaveURL(/#pais\/LBY$/)
  await button(page, "Volver al globo").click()
  await expect(locationText(page)).toContainText("24.00° N")
  await page.mouse.move(698, 352)
  await page.mouse.down()
  await page.mouse.move(580, 400, { steps: 4 })
  await page.mouse.up()
  await expect(locationText(page)).not.toContainText("18.00° E")
  await page.mouse.wheel(0, -550)
  await button(page, "Acercar").click()
  await expect(button(page, "Inclinar cámara")).toBeVisible()
  await button(page, "Alejar").click()
  await page.keyboard.press("h")
  await expect(button(page, "Mostrar controles")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(button(page, "Explorar")).toBeVisible()
})

test("search, shared sections, country neighbours, saved places and links", async ({ page }) => {
  await start(page)
  await page.keyboard.press("/")
  const search = page.getByRole("combobox", { name: "Buscar país o frontera" })
  await expect(search).toBeFocused()
  await search.fill("frontera entre españa y francia")
  await expect(page.getByRole("option")).toHaveCount(1)
  await search.press("Enter")
  await expect(page).toHaveURL(/#frontera\/ESP-FRA$/)
  await expect(details(page)).toContainText("Llívia")
  await details(page)
    .getByRole("button", { name: /Montañas/ })
    .click()
  await expect(details(page)).toContainText("Tramo 1")
  await button(page, "Tramo siguiente").click()
  await expect(page).toHaveURL(/ESP-FRA\/1$/)
  await button(page, "Guardar").click()
  await expect(button(page, "Quitar de guardados")).toHaveAttribute("aria-pressed", "true")
  await button(page, "Método y fuentes").click()
  await expect(page.getByRole("dialog")).toContainText("Cómo se leen los colores")
  await button(page, "Fuentes").click()
  await expect(page.getByRole("link", { name: /ESA WorldCover/ })).toBeVisible()
  const credits = await page.request.get("./creditos.txt")
  expect(credits.ok()).toBe(true)
  expect(await credits.text()).toContain("ArcticDEM terrain data")
  await page.keyboard.press("Escape")
  await button(page, "España").click()
  await expect(page).toHaveURL(/#pais\/ESP$/)
  await details(page)
    .getByRole("button", { name: /Portugal/ })
    .click()
  await expect(details(page)).toContainText("Alcañices")
  await button(page, "Volver").click()
  await expect(page).toHaveURL(/#pais\/ESP$/)
  await page.reload()
  await expect(details(page)).toContainText("Fronteras compartidas", { timeout: 20000 })
  await button(page, "Guardados").click()
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /España · Francia/ })
    .click()
  await expect(page).toHaveURL(/ESP-FRA\/1$/)
  await button(page, "Quitar de guardados").click()
  await button(page, "Guardados").click()
  await expect(page.getByRole("dialog")).toContainText("Tu colección de lugares")
})

test("country length shares filter the map and its list of neighbours", async ({ page }) => {
  await start(page, "#pais/ESP")
  const sheet = details(page)
  const neighbours = sheet.locator(".neighbors button")
  await expect(neighbours).toHaveCount(5)
  await expect(sheet).toContainText("Longitud en el mapa")
  await button(page, "Filtrar por Ríos y lagos").click()
  await expect(neighbours).toHaveCount(2)
  await expect(sheet).toContainText("Portugal")
  await expect(sheet).not.toContainText("Gibraltar")
  await button(page, "Origen").click()
  await expect(neighbours).toHaveCount(5)
  await expect(button(page, "Filtrar por Ríos y lagos")).toHaveCount(0)
  await button(page, "Filtrar por Políticas").click()
  await expect(neighbours).toHaveCount(1)
  await expect(neighbours.first()).toContainText("Gibraltar")
  await button(page, "Mostrar todas").click()
  await sheet.getByRole("button", { name: /Francia/ }).click()
  await expect(sheet.locator(".breakdown")).toContainText("100 %")
  await button(page, "Trazado").click()
  await expect(sheet.locator(".breakdown")).toContainText("Montañas")
  await sheet.getByRole("button", { name: /Ríos y lagos/ }).click()
  await expect(sheet).toContainText("Cartografía")
  await button(page, "Ver la frontera completa").click()
  await expect(page).toHaveURL(/#frontera\/ESP-FRA$/)
})

test("guided visits, horizon and terrain remain usable when the online elevation service is unavailable", async ({
  page,
}) => {
  await start(page, "#viaje/everest")
  await expect(details(page)).toContainText("El techo del mundo")
  await expect(locationText(page)).toContainText("27.99° N")
  await expect
    .poll(() =>
      page.evaluate(
        () => performance.getEntriesByType("resource").filter((r) => r.name.includes("guides/dem-")).length,
      ),
    )
    .toBeGreaterThan(5)
  await button(page, "Ver el horizonte").click()
  await expect(button(page, "Alejar del horizonte")).toBeVisible()
  await button(page, "Vista cenital").click()
  await expect(button(page, "Inclinar cámara")).toBeVisible()
  await button(page, "Ajustes del mapa").click()
  await toggle(page, "Detalle en línea").click()
  await toggle(page, "Curvas de nivel").click()
  await toggle(page, "Fronteras").click()
  await expect.poll(() => borderPixels(page)).toBe(0)
  await page.keyboard.press("Escape")
  await expect(details(page)).toBeVisible()
  await button(page, "Siguiente viaje").click()
  await expect(page).toHaveURL(/#viaje\/iguazu$/)
  await button(page, "Viaje anterior").click()
  await expect(page).toHaveURL(/#viaje\/everest$/)
  await button(page, "Cerrar ficha").click()
  await button(page, "Explorar").click()
  await page.getByRole("dialog").getByText("Los Pirineos", { exact: true }).click()
  await expect(page).toHaveURL(/#viaje\/pirineos$/)
  await button(page, "Cerrar ficha").click()
  await button(page, "Vuelo aleatorio").click()
  await expect(page).toHaveURL(/#viaje\//)
  await expect(page).not.toHaveURL(/#viaje\/pirineos$/)
})

test("the optional tour keeps the planet unlabelled and yields to manual controls", async ({ page }) => {
  await page.clock.install()
  await start(page, "#viaje/everest")
  await page.keyboard.press("b")
  await expect.poll(() => borderPixels(page)).toBe(0)
  await button(page, "Iniciar recorrido").click()
  await expect(button(page, "Pausar recorrido")).toBeVisible()
  await page.clock.fastForward(31000)
  await expect(page).toHaveURL(/#viaje\/iguazu$/)
  await expect.poll(() => borderPixels(page)).toBe(0)
  await button(page, "Acercar").click()
  await expect(button(page, "Iniciar recorrido")).toBeVisible()
  await page.clock.fastForward(31000)
  await expect(page).toHaveURL(/#viaje\/iguazu$/)
  await button(page, "Iniciar recorrido").click()
  await button(page, "Pausar recorrido").click()
  await expect(button(page, "Iniciar recorrido")).toBeVisible()
})

test("a landscape leads to a nearby border and a related flight", async ({ page }) => {
  await start(page)
  await button(page, "Explorar").click()
  await button(page, "Paisajes").click()
  await page.getByLabel("Accidente geográfico").selectOption("Cumbre")
  await page.getByLabel("Filtrar resultados").fill("Aneto")
  await page.getByText("Pico Aneto", { exact: true }).click()
  await expect(page).toHaveURL(/#paisaje\/q208081$/)
  await expect(details(page)).toContainText("Fronteras cercanas")
  await details(page)
    .getByRole("button", { name: /España · Francia/ })
    .click()
  await expect(page).toHaveURL(/#frontera\/ESP-FRA$/)
  await button(page, "Volver").click()
  await details(page)
    .getByRole("button", { name: /Los Pirineos/ })
    .click()
  await expect(page).toHaveURL(/#viaje\/pirineos$/)
})

test("the orchestra starts on demand and the output responds to playback controls", async ({ page }) => {
  const mp3: string[] = []
  page.on("request", (r) => {
    if (r.url().includes("orchestra.mp3")) mp3.push(r.url())
  })
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    Object.defineProperty(AudioNode.prototype, "connect", {
      value: function (this: AudioNode, ...args: unknown[]) {
        const dest = args[0]
        if (dest instanceof AudioDestinationNode) {
          const meter = this.context.createAnalyser()
          Reflect.apply(connect, this, [meter])
          Object.assign(window, {
            level: () => {
              const a = new Float32Array(meter.fftSize)
              meter.getFloatTimeDomainData(a)
              return this.context.state === "running" ? Math.max(...a.map((v) => Math.abs(v))) : 0
            },
          })
        }
        return Reflect.apply(connect, this, args)
      },
    })
  })
  const peak = () => page.evaluate(() => (window as Window & { level?: () => number }).level?.() ?? 0)
  await start(page)
  expect(mp3).toHaveLength(0)
  await button(page, "Música").click()
  await expect(page.getByRole("heading", { name: "La primera luz" })).toBeVisible()
  await expect.poll(peak).toBeGreaterThan(0.005)
  expect(mp3).toHaveLength(1)
  await button(page, "Silenciar").click()
  await expect.poll(peak).toBeLessThan(0.0001)
  await button(page, "Activar sonido").click()
  await expect.poll(peak).toBeGreaterThan(0.005)
  await button(page, "Pieza siguiente").click()
  await expect(page.getByRole("heading", { name: "El río de jade" })).toBeVisible()
  await button(page, "Pausar música").click()
  await expect.poll(peak).toBe(0)
  await page.keyboard.press("m")
  await expect.poll(peak).toBeGreaterThan(0.005)
  await page.keyboard.press("m")
  await expect.poll(peak).toBe(0)
})

test("compact screens, legend and chapters without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (this: HTMLCanvasElement, id: string, ...args: unknown[]) {
        return id === "webgl2" ? null : Reflect.apply(get, this, [id, ...args])
      },
    })
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await start(page, "", "2d")
  await button(page, "Leyenda de fronteras").click()
  await expect(page.getByRole("complementary", { name: "Leyenda" })).toBeVisible()
  await button(page, "Cerrar leyenda").click()
  await button(page, "Ajustes del mapa").click()
  await expect(toggle(page, "Relieve 3D")).toBeDisabled()
  await page.keyboard.press("Escape")
  await button(page, "Explorar").click()
  await page.getByText("Los Pirineos", { exact: true }).click()
  await expect(details(page)).toContainText("Los Pirineos")
  await expect(button(page, "Ver el horizonte")).toHaveCount(0)
  for (const size of [
    { width: 320, height: 568 },
    { width: 667, height: 375 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(size)
    await expect(button(page, "Cerrar ficha")).toBeInViewport()
    await expect(button(page, "Acercar")).toBeInViewport()
    const bounds = await details(page).boundingBox()
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(size.width)
  }
})

test.describe("interactive 3D flight", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
  })

  test("a touch user can fly to a ridge, orbit it, hide the HUD and return", async ({ page }) => {
    await start(page)
    await button(page, "Explorar").tap()
    await page.getByText("Los Pirineos", { exact: true }).tap()
    await expect(details(page)).toContainText("Los Pirineos")
    await expect(button(page, "Ver el horizonte")).toBeVisible()
    await expect(button(page, "Vista cenital")).toBeVisible()
    await button(page, "Ver el horizonte").tap()
    await expect(button(page, "Alejar del horizonte")).toBeVisible()
    await button(page, "Ajustes del mapa").tap()
    await button(page, "Ocultar controles").tap()
    await expect(button(page, "Mostrar controles")).toBeVisible()
    await button(page, "Mostrar controles").tap()
    await button(page, "Volver al globo").tap()
    await expect(locationText(page)).toContainText("24.00° N")
    await expect(locationText(page)).toContainText("18.00° E")
    await expect(button(page, "Leyenda de fronteras")).toBeVisible()
  })
})
