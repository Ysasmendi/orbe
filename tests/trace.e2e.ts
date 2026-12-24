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
const result = (page: Page) => page.getByRole("article", { name: "Resultado del trazado" })
const status = (page: Page) => page.locator(".trace-status")

async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
}

/** Centres of the golden pins on the map, from west to east. */
async function pins(page: Page) {
  const find = () =>
    page
      .locator(".globe canvas")
      .last()
      .evaluate((el: HTMLCanvasElement) => {
        const ratio = el.width / innerWidth
        const { data } = el.getContext("2d")!.getImageData(0, 0, el.width, el.height)
        const found: { x: number; y: number; n: number }[] = []
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] !== 255 || data[i + 1] !== 218 || data[i + 2] !== 147 || data[i + 3] !== 255) continue
          const x = ((i / 4) % el.width) / ratio,
            y = Math.floor(i / 4 / el.width) / ratio
          const near = found.find((p) => Math.hypot(p.x / p.n - x, p.y / p.n - y) < 20)
          if (near) {
            near.x += x
            near.y += y
            near.n++
          } else found.push({ x, y, n: 1 })
        }
        return found
          .filter((p) => p.n > 40)
          .map((p) => ({ x: Math.round(p.x / p.n), y: Math.round(p.y / p.n) }))
          .sort((a, b) => a.x - b.x)
      })
  let last = ""
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await find())
        const still = now === last && JSON.parse(now).length === 2
        last = now
        return still
      },
      { intervals: [400] },
    )
    .toBe(true)
  return JSON.parse(last) as { x: number; y: number }[]
}

test("draws a border, compares it, saves the picture and reopens the link", async ({ page }) => {
  await start(page)
  await button(page, "Explorar").click()
  await button(page, "Traza tu frontera").click()
  await button(page, "España · Francia").click()
  await expect(page).toHaveURL(/#traza\/ESP-FRA$/)
  await button(page, "¿En qué se apoya la real?").click()
  await expect(page.getByLabel("Pista")).toContainText("Montañas")
  const [west, east] = await pins(page)
  await page.mouse.move(west.x, west.y)
  await page.mouse.down()
  await page.mouse.move((west.x + east.x) / 2, (west.y + east.y) / 2 - 12, { steps: 8 })
  await expect(status(page)).toContainText("Sigue hasta el otro punto dorado")
  await page.mouse.up()
  await page.keyboard.press("Control+z")
  await expect(button(page, "Deshacer")).toBeDisabled()
  await page.mouse.move(east.x, east.y)
  await page.mouse.down()
  await page.mouse.move(west.x, west.y, { steps: 14 })
  await page.mouse.up()
  await expect(status(page)).toContainText("Línea completa")
  await button(page, "Comparar con la real").click()
  await expect(result(page)).toContainText("España ganaría")
  await expect(result(page)).toContainText("Llívia")
  await expect(page).toHaveURL(/#traza\/ESP-FRA\/[\w-]+$/)
  const share = await page.locator(".trace-match strong").innerText()
  const download = page.waitForEvent("download")
  await button(page, "Guardar imagen").click()
  expect((await download).suggestedFilename()).toBe("orbe-esp-fra.jpg")
  await page.reload()
  await expect(page.locator(".trace-match strong")).toHaveText(share)
  await result(page).getByRole("button", { name: "Abrir la ficha de la frontera" }).click()
  await expect(page).toHaveURL(/#frontera\/ESP-FRA$/)
  await button(page, "Trázala tú").click()
  await expect(button(page, "Deshacer")).toBeDisabled()
  await page.keyboard.press("Escape")
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator(".legend")).toBeVisible()
})

test("a shared challenge hides the other line until the end", async ({ page }) => {
  const reply = await page.request.get("./traza/EGY-SDN.html")
  expect(await reply.text()).toContain("¿Por dónde pondrías la frontera entre Egipto y Sudán?")
  expect((await page.request.get("./traza/EGY-SDN.jpg")).ok()).toBe(true)
  await page.goto("./traza/EGY-SDN.html#-")
  await expect(page).toHaveURL(/\?lang=es#traza\/EGY-SDN\/-$/)
  await expect(page.getByLabel("Encargo")).toContainText("Alguien ya la ha dibujado")
  await button(page, "Terminar en recta").click()
  await button(page, "Comparar con la real").click()
  await expect(result(page)).toContainText("La línea de quien te envió el reto coincide en un")
  await expect(result(page)).toContainText("Una línea casi recta")
  await button(page, "Volver a dibujar").click()
  await expect(status(page)).toContainText("Empieza en un punto dorado")
})

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test("taps add straight stretches, two fingers move the map and the keyboard works", async ({ page }) => {
    await start(page, "#traza/KOR-PRK")
    const [west, east] = await pins(page)
    const x = (west.x + east.x) / 2,
      y = (west.y + east.y) / 2
    await page.touchscreen.tap(x, y)
    await expect(button(page, "Deshacer")).toBeEnabled()
    // A pinch that starts as a stroke must not leave a mark.
    const touch = await page.context().newCDPSession(page)
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: { x: number; y: number }[]) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: touchPoints.map((p, id) => ({ ...p, id })),
      })
    await send("touchStart", [{ x: 150, y: 400 }])
    await send("touchMove", [{ x: 150, y: 412 }])
    await send("touchStart", [
      { x: 150, y: 412 },
      { x: 250, y: 412 },
    ])
    for (let i = 1; i < 6; i++)
      await send("touchMove", [
        { x: 150 - i * 6, y: 412 },
        { x: 250 + i * 6, y: 412 },
      ])
    await send("touchEnd", [])
    await button(page, "Deshacer").click()
    await expect(button(page, "Deshacer")).toBeDisabled()
    await page.locator(".globe").focus()
    await page.keyboard.press("Enter")
    await expect(button(page, "Deshacer")).toBeEnabled()
    await button(page, "Terminar en recta").click()
    await button(page, "Comparar con la real").click()
    await expect(result(page)).toContainText("Corea del Sur ganaría")
    const box = (await result(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
  })
})
