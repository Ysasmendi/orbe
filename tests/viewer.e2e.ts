import { statSync } from "node:fs"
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

test("the compass signals a slow terrain request and clears when the detail arrives", async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/earth/guides/dem-*", async (route) => {
    await gate
    await route.continue()
  })
  const signal = page.getByRole("status", { name: "Cargando el detalle del terreno" })
  try {
    await start(page, "#viaje/everest")
    await expect(signal).toBeVisible()
    await expect(button(page, "Acercar")).toBeEnabled()
  } finally {
    release()
  }
  await expect(signal).toHaveCount(0, { timeout: 35_000 })
})

test("a summit link defers orbital images until the camera returns to the globe", async ({ page }) => {
  const requested: string[] = []
  page.on("request", (r) => requested.push(new URL(r.url()).pathname))
  await start(page, "#viaje/everest")
  await expect.poll(() => requested.some((p) => p.startsWith("/earth/guides/dem-"))).toBe(true)
  const global = ["/earth/globe.webp", "/earth/night.webp", "/earth/clouds.webp"]
  expect(requested.filter((p) => global.includes(p))).toEqual([])
  await button(page, "Volver al globo").click()
  await expect.poll(() => requested.filter((p) => global.includes(p)).sort()).toEqual(global.sort())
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

test("the orchestra starts on demand and the output responds to playback controls", async ({
  page,
}, info) => {
  const mp3: string[] = []
  page.on("request", (r) => {
    if (r.url().endsWith(".mp3")) mp3.push(r.url())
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
  // The living score starts by itself, together with the ambience.
  await expect(page.getByRole("heading", { name: "Partitura viva" })).toBeVisible()
  await expect.poll(peak).toBeGreaterThan(0.005)
  await expect(page.locator(".skyline rect.sounding")).toHaveCount(1)
  await expect(button(page, "Sonido ambiente")).toHaveAttribute("aria-pressed", "true")
  if (process.env.ORBE_CAPTURES) await page.screenshot({ path: info.outputPath("living.jpg"), quality: 90 })
  await button(page, "Grabar mi viaje").click()
  await page.waitForTimeout(1200)
  const [trip] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "Terminar y guardar").click(),
  ])
  expect(trip.suggestedFilename()).toMatch(/^Mi viaje · Orbe\.(m4a|webm|ogg)$/)
  expect(statSync(await trip.path()).size).toBeGreaterThan(2000)
  // A narrator lowers everything, and the volume comes back afterwards.
  const loudest = async () => {
    let best = 0
    for (let i = 0; i < 24; i++) {
      best = Math.max(best, await peak())
      await page.waitForTimeout(100)
    }
    return best
  }
  const voice = async (hablando: boolean) => {
    await page.evaluate((hablando) => {
      window.dispatchEvent(new CustomEvent("orbe:voz", { detail: { hablando } }))
    }, hablando)
    await page.waitForTimeout(900)
  }
  const before = await loudest()
  await voice(true)
  expect(await loudest()).toBeLessThan(before * 0.6)
  await voice(false)
  await expect.poll(peak).toBeGreaterThan(before * 0.4)
  await page.getByLabel("Elegir pieza").selectOption("0")
  await expect(page.getByRole("heading", { name: "La primera luz" })).toBeVisible()
  const download = page.getByRole("link", { name: /Descargar la grabación/ })
  await expect(download).toHaveAttribute("href", "./music/la-primera-luz.mp3")
  await expect.poll(peak).toBeGreaterThan(0.005)
  expect(mp3).toHaveLength(1)
  await button(page, "Silenciar").click()
  await expect.poll(peak).toBeLessThan(0.0001)
  await button(page, "Activar sonido").click()
  await expect.poll(peak).toBeGreaterThan(0.005)
  await button(page, "Pieza siguiente").click()
  await expect(page.getByRole("heading", { name: "El río de jade" })).toBeVisible()
  await expect(download).toHaveAttribute("href", "./music/el-rio-de-jade.mp3")
  await page.getByLabel("Elegir pieza").selectOption("4")
  await expect(page.getByRole("heading", { name: "Los continentes se mueven" })).toBeVisible()
  const position = page.getByRole("slider", { name: "Posición de la pieza" })
  await position.fill("160")
  await expect.poll(peak).toBeGreaterThan(0.005)
  await button(page, "Pausar música").click()
  await expect.poll(peak).toBe(0)
  await page.keyboard.press("m")
  await expect.poll(peak).toBeGreaterThan(0.005)
  await page.keyboard.press("m")
  await expect.poll(peak).toBe(0)
  await expect(button(page, "Sonido ambiente")).toHaveAttribute("aria-pressed", "false")
  await button(page, "Sonido ambiente").click()
  await expect(button(page, "Sonido ambiente")).toHaveAttribute("aria-pressed", "true")
  await expect.poll(peak).toBeGreaterThan(0.0007)
  if (process.env.ORBE_CAPTURES) await page.screenshot({ path: info.outputPath("music.jpg"), quality: 90 })
  await button(page, "Sonido ambiente").click()
  await expect.poll(peak).toBe(0)
  expect(mp3).toHaveLength(1)
  expect(mp3[0]).toMatch(/orchestra\.mp3$/)
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(download).toBeInViewport()
  await expect(page.locator(".piece-picker")).toBeInViewport()
  if (process.env.ORBE_CAPTURES)
    await page.screenshot({ path: info.outputPath("music-mobile.jpg"), quality: 95 })
  const [file] = await Promise.all([page.waitForEvent("download"), download.click()])
  expect(await file.failure()).toBe(null)
  expect(file.suggestedFilename()).toBe("Los continentes se mueven · Orbe.mp3")
  expect(file.url()).toMatch(/los-continentes-se-mueven\.mp3$/)
  await page.getByLabel("Elegir pieza").selectOption("5")
  await expect(page.getByRole("heading", { name: "Más allá del horizonte" })).toBeVisible()
  await position.fill((await position.getAttribute("max"))!)
  await expect(page.getByRole("heading", { name: "La primera luz" })).toBeVisible()
  await expect(download).toHaveAttribute("href", "./music/la-primera-luz.mp3")
  await expect.poll(peak).toBeGreaterThan(0.005)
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
  await button(page, "Mostrar herramientas").click()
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
    await button(page, "Mostrar herramientas").tap()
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

test("camera dial, trackpad and keys work at orbital distance and interrupt a tour", async ({ page }) => {
  await start(page)
  const dial = page.getByRole("group", { name: "Giro e inclinación" })
  const numbers = dial.locator(".angle-readout b")
  const angle = async (bearing: number, tilt: number) => {
    await expect(numbers).toHaveText([bearing + "°", tilt + "°"])
  }
  await angle(0, 0)
  await page.mouse.move(590, 380)
  await page.mouse.wheel(100, 0)
  await angle(24, 0)
  await page.keyboard.down("Shift")
  await page.mouse.wheel(0, -100)
  await page.keyboard.up("Shift")
  await angle(24, 14)
  await expect(page.locator("main")).not.toHaveClass(/local/)
  for (let i = 0; i < 2; i++) {
    await page
      .locator(".globe")
      .dispatchEvent("wheel", { clientX: 590, clientY: 380, ctrlKey: true, deltaY: -80 })
  }
  await expect(page.locator("main")).toHaveClass(/local/)
  await angle(24, 14)
  await button(page, "Girar a la izquierda").click()
  await angle(9, 14)
  await button(page, "Girar a la derecha").click()
  await angle(24, 14)
  await button(page, "Aumentar inclinación").click()
  await angle(24, 24)
  await button(page, "Reducir inclinación").click()
  await angle(24, 14)
  await page.keyboard.press("Shift+ArrowLeft")
  await angle(9, 14)
  await page.keyboard.press("Shift+ArrowDown")
  await angle(9, 4)
  const compass = button(page, "Orientar al norte")
  const box = (await compass.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 40, y - 50, { steps: 4 })
  await page.mouse.up()
  await angle(339, 28)
  await compass.click()
  await angle(0, 28)
  await button(page, "Vista cenital").click()
  await angle(0, 0)
  await expect(locationText(page)).toContainText("24.00° N")
  await expect(locationText(page)).toContainText("18.00° E")
  await page.evaluate(() => (location.hash = "#viaje/everest"))
  await button(page, "Iniciar recorrido").click()
  await button(page, "Girar a la derecha").click()
  await expect(button(page, "Iniciar recorrido")).toBeVisible()
})

test("holding a camera button keeps moving until release and the north reset preserves tilt", async ({
  page,
}) => {
  await page.clock.install()
  await start(page)
  const readings = page.locator(".angle-readout b")
  await button(page, "Girar a la derecha").hover()
  await page.mouse.down()
  await expect.poll(async () => parseInt(await readings.first().innerText())).toBeGreaterThan(20)
  await page.mouse.move(600, 380)
  await page.mouse.up()
  const value = await readings.first().innerText()
  await expect(page.locator(".angle-readout")).not.toHaveClass(/visible/)
  await expect(readings.first()).toHaveText(value)
  await button(page, "Aumentar inclinación").hover()
  await page.mouse.down()
  await expect(button(page, "Aumentar inclinación")).toBeDisabled()
  await page.mouse.up()
  await expect(readings.last()).toHaveText("81°")
  await button(page, "Orientar al norte").click()
  await expect(readings).toHaveText(["0°", "81°"])
  await button(page, "Reducir inclinación").click()
  await expect(readings.last()).toHaveText("71°")
  await button(page, "Volver al globo").click()
  await expect(readings).toHaveText(["0°", "0°"])
  await button(page, "Acercar").hover()
  // Step the held zoom into the local view. Polling on a slow GPU can
  // otherwise leave it pressed until the automatic continental tilt starts.
  await page.clock.pauseAt(new Date(Date.now() + 10000))
  await page.mouse.down()
  await page.clock.fastForward(260)
  await expect(page.locator("main")).not.toHaveClass(/local/)
  for (let frame = 0; frame < 3; frame++) await page.clock.fastForward(100)
  await expect(page.locator("main")).toHaveClass(/local/)
  await page.mouse.up()
  await page.clock.fastForward(500)
  await expect(readings).toHaveText(["0°", "0°"])
  await page.mouse.down()
  await page.mouse.up()
  await page.clock.fastForward(100)
  await expect.poll(async () => parseInt(await readings.last().innerText())).toBeGreaterThan(0)
  await expect(readings.first()).toHaveText("0°")
})

test("narrow sheets leave room for every camera control at desktop and phone sizes", async ({
  page,
}, info) => {
  test.setTimeout(110_000)
  const capture = async (name: string) => {
    if (!process.env.ORBE_CAPTURES) return
    await page.mouse.move(1, 1)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForLoadState("networkidle")
    await page.waitForTimeout(1500)
    await page.screenshot({ path: info.outputPath(name + ".jpg"), type: "jpeg", quality: 95 })
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await start(page)
  await capture("globe")
  if (process.env.ORBE_CAPTURES) {
    for (const [width, height] of [
      [390, 844],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      await capture("globe-" + width)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  }
  await page.evaluate(() => (location.hash = "#pais/ESP"))
  await expect(details(page)).toContainText("España")
  await capture("spain")
  await expect(details(page).getByRole("button", { name: /Francia/ })).toBeVisible()
  await details(page)
    .getByRole("button", { name: /Francia/ })
    .click()
  await expect(details(page)).toContainText("Llívia")
  await capture("border")
  await page.evaluate(() => (location.hash = "#viaje/everest"))
  await expect(details(page)).toContainText("El techo del mundo")
  await button(page, "Ver el horizonte").click()
  await expect(button(page, "Alejar del horizonte")).toBeVisible()
  for (const [width, height] of [
    [1440, 900],
    [1180, 760],
    [768, 1024],
    [667, 375],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    if (width === 667) await button(page, "Mostrar herramientas").click()
    const sheet = details(page)
    await expect(sheet).toBeInViewport()
    const box = (await sheet.boundingBox())!
    expect(box.width).toBeLessThanOrEqual(width < 730 && height > width ? 312 : 284)
    const covered = await page.evaluate(() => {
      const wrong: string[] = []
      const frame = document.querySelector("main")!.getBoundingClientRect()
      if (frame.width !== innerWidth || frame.height !== innerHeight) wrong.push("atlas viewport")
      for (const selector of [".nav-tools button", ".sheet-actions button"]) {
        for (const item of document.querySelectorAll<HTMLButtonElement>(selector)) {
          const rect = item.getBoundingClientRect()
          const target = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          if (!item.contains(target)) wrong.push(item.getAttribute("aria-label") || selector)
        }
      }
      for (const item of document.querySelectorAll(".sheet-body,.sheet-actions,.next,.chapter-pair")) {
        if (item.scrollWidth > item.clientWidth + 1) wrong.push(item.className)
      }
      return wrong
    })
    await capture("landscape-" + width)
    expect(covered, width + "×" + height).toEqual([])
  }
})

test("WebKit-style trackpad events combine twist with pinch without also applying wheel zoom", async ({
  page,
}) => {
  await start(page)
  const cancelled = await page.locator(".globe").evaluate((el) => {
    const gesture = (name: string, scale: number, rotation: number) => {
      const event = new MouseEvent(name, { clientX: 590, clientY: 380, bubbles: true, cancelable: true })
      return !el.dispatchEvent(Object.assign(event, { scale, rotation }))
    }
    const start = gesture("gesturestart", 1, 0)
    gesture("gesturechange", 1.3, 25)
    el.dispatchEvent(new WheelEvent("wheel", { ctrlKey: true, cancelable: true, deltaY: -90 }))
    gesture("gesturechange", 1.5, 35)
    return start && gesture("gestureend", 1.5, 35)
  })
  expect(cancelled).toBe(true)
  await expect(page.locator(".angle-readout b")).toHaveText(["325°", "0°"])
  await expect(page.locator("main")).not.toHaveClass(/local/)
  await page.mouse.move(590, 380)
  await page.mouse.wheel(0, -400)
  await expect(page.locator("main")).toHaveClass(/local/)
  await expect(locationText(page)).toContainText("24.00° N")
  await expect(locationText(page)).toContainText("18.00° E")
})

test.describe("touchscreen camera gestures", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test("parallel fingers tilt, a twist rotates, and tapping the compass restores north", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Multi-contact input is available in Chromium")
    await start(page)
    const input = await page.context().newCDPSession(page)
    async function gesture(steps: number[][]) {
      for (const [i, [ax, ay, bx, by]] of steps.entries()) {
        await input.send("Input.dispatchTouchEvent", {
          type: i === 0 ? "touchStart" : "touchMove",
          touchPoints: [
            { x: ax, y: ay, id: 1 },
            { x: bx, y: by, id: 2 },
          ],
        })
      }
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    }
    const angles = page.locator(".angle-readout b")
    await gesture([
      [145, 400, 245, 400],
      [145, 388, 245, 388],
      [145, 378, 245, 378],
      [145, 360, 245, 360],
    ])
    await expect(angles).toHaveText(["0°", "13°"])
    await gesture([
      [145, 400, 245, 400],
      [145, 392, 245, 408],
      [145, 380, 245, 420],
    ])
    await expect(angles).toHaveText(["338°", "13°"])
    await button(page, "Mostrar herramientas").tap()
    await button(page, "Orientar al norte").tap()
    await expect(angles).toHaveText(["0°", "13°"])
    await button(page, "Girar a la izquierda").tap()
    await expect(angles).toHaveText(["345°", "13°"])
    await expect(details(page)).toHaveCount(0)
    await input.detach()
  })
})
test("relief panoramas share a clean 3D view, restore borders, and remember the vertical scale", async ({
  page,
}, info) => {
  test.setTimeout(180000)
  const capture = async (name: string) => {
    if (!process.env.ORBE_CAPTURES) return
    await page.mouse.move(1, 1)
    await page.waitForLoadState("networkidle")
    await expect
      .poll(
        () =>
          page
            .locator(".globe canvas")
            .first()
            .evaluate((el: HTMLCanvasElement) => el.width >= el.clientWidth),
        { timeout: 35000 },
      )
      .toBe(true)
    await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 96 })
  }

  await start(page, "#relieve/europa")
  const reveal = button(page, "Mostrar controles")
  await expect(reveal).toBeVisible()
  await expect(page.locator("main")).toHaveClass(/cinema/)
  await expect.poll(() => borderPixels(page)).toBe(0)
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            performance
              .getEntriesByType("resource")
              .filter((r) => r.name.includes("/earth/tiles/") && r.name.endsWith("-h.webp")).length,
        ),
      { timeout: 35000 },
    )
    .toBeGreaterThan(32)
  await capture("panorama-europa")
  await reveal.click()
  await expect(locationText(page)).toContainText("47.15° N")
  await expect.poll(() => borderPixels(page)).toBeGreaterThan(100)
  await button(page, "Ajustes del mapa").click()
  const levels = page.getByRole("group", { name: "Escala vertical del relieve" })
  await expect(levels.getByRole("button", { pressed: true })).toHaveText("Atlas")
  const scale = page.locator(".height-factor")
  const factor = async () => Number((await scale.innerText()).slice(1).replace(",", "."))
  const atlas = await factor()
  expect(atlas).toBeGreaterThan(18)
  await capture("relieve-ajustes")
  await button(page, "Real").click()
  await expect(scale).toHaveText("×1")
  await capture("relieve-real")
  await button(page, "Intenso").click()
  await expect.poll(factor).toBeGreaterThan(atlas)
  await toggle(page, "Relieve 3D").click()
  await expect(levels).toHaveCount(0)
  await toggle(page, "Relieve 3D").click()
  await expect(button(page, "Intenso")).toHaveAttribute("aria-pressed", "true")
  await page.keyboard.press("Escape")
  await page.keyboard.press("h")
  await expect(reveal).toBeVisible()
  await expect.poll(() => borderPixels(page)).toBeGreaterThan(100)
  await capture("relieve-intenso")
  await page.reload()
  await expect(reveal).toBeVisible({ timeout: 30000 })
  await expect.poll(() => borderPixels(page)).toBe(0)
  await page.keyboard.press("Escape")
  await button(page, "Ajustes del mapa").click()
  await expect(button(page, "Intenso")).toHaveAttribute("aria-pressed", "true")
  await button(page, "Atlas").click()
  await page.keyboard.press("Escape")
  await button(page, "Explorar").click()
  await button(page, "Viajes").click()
  await expect(page.locator(".panorama img")).toHaveCount(3)
  await expect
    .poll(() =>
      page
        .locator(".panorama img")
        .evaluateAll((els: HTMLImageElement[]) => els.every((el) => el.naturalWidth > 0)),
    )
    .toBe(true)
  await capture("relieve-viajes")
  await button(page, "Los Andes en relieve").click()
  await expect(page).toHaveURL(/#relieve\/andes$/)
  await expect(reveal).toBeVisible()
  await page.keyboard.press("b")
  await expect.poll(() => borderPixels(page)).toBeGreaterThan(0)
  await page.keyboard.press("h")
  await expect(locationText(page)).toContainText("19.30° S")
  await button(page, "Volver al globo").click()
  await expect(locationText(page)).toContainText("24.00° N")
  await page.keyboard.press("/")
  const input = page.getByRole("combobox")
  await input.fill("relieve")
  await expect(page.getByRole("option", { name: /Panorámica · Relieve 3D/ })).toHaveCount(3)
  await input.fill("Himalaya en relieve")
  await input.press("Enter")
  await expect(page).toHaveURL(/#relieve\/himalaya$/)
  await expect(reveal).toBeVisible()
})

test.describe("relief on mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 })
  test("relief settings and immersive views are usable on a phone", async ({ page }, info) => {
    // Embedded web views can support WebGL but disable background workers.
    await page.addInitScript(() => Object.defineProperty(window, "Worker", { value: undefined }))
    await start(page, "#relieve/europa")
    await expect(button(page, "Mostrar controles")).toBeVisible({ timeout: 30000 })
    await button(page, "Mostrar controles").tap()
    await button(page, "Mostrar herramientas").tap()
    await button(page, "Ajustes del mapa").tap()
    await button(page, "Intenso").tap()
    await expect(button(page, "Intenso")).toHaveAttribute("aria-pressed", "true")
    const panel = page.getByRole("region", { name: "Ajustes del mapa" })
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    if (process.env.ORBE_CAPTURES)
      await page.screenshot({ path: info.outputPath("relieve-movil.jpg"), quality: 94 })
    await button(page, "Ocultar controles").tap()
    await expect(button(page, "Mostrar controles")).toBeVisible()
    await button(page, "Mostrar controles").tap()
    await button(page, "Explorar").tap()
    await button(page, "El Himalaya en relieve").tap()
    await expect(page).toHaveURL(/#relieve\/himalaya$/)
    await expect(button(page, "Mostrar controles")).toBeVisible()
  })
})
