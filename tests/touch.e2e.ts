import { expect, test } from "@playwright/test"
import type { CDPSession, Page } from "@playwright/test"

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: "no-preference",
})

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
type Finger = [number, number]
type Hand = {
  touch: (type: string, ...fingers: Finger[]) => Promise<void>
  /** From here on, touches are this many milliseconds apart by the clock of
   * the screen, as on a real one, however long the page takes to answer. */
  pace: (ms?: number) => void
}

async function open(page: Page, hash = "") {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort())
  await page.goto("/" + hash)
  await expect(page.locator('.globe[data-loaded="true"]')).toBeVisible({ timeout: 45_000 })
  const cdp: CDPSession = await page.context().newCDPSession(page)
  let step: number | undefined
  let last = 0
  const hand: Hand = {
    pace: (ms) => {
      step = ms
      last = 0
    },
    touch: async (type, ...fingers) => {
      if (step) last = last ? last + step / 1000 : Date.now() / 1000
      await cdp.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints: fingers.map(([x, y], id) => ({ x, y, id })),
        ...(step && { timestamp: last }),
      })
    },
  }
  return hand
}
async function drag(page: Page, hand: Hand, from: Finger, to: Finger, hold = 160) {
  await hand.touch("touchStart", from)
  for (let i = 1; i <= 8; i++) {
    const at = (a: number, b: number) => a + ((b - a) * i) / 8
    await hand.touch("touchMove", [at(from[0], to[0]), at(from[1], to[1])])
  }
  // Holding still before letting go means that it is not a flick.
  if (hold) await page.waitForTimeout(hold)
  if (hold) await hand.touch("touchMove", [to[0], to[1] + 0.5])
  await hand.touch("touchEnd")
}
/** Shown only when the view is nearer than a whole globe. */
const nearby = (page: Page) => page.getByRole("button", { name: /^(Inclinar cámara|Vista cenital)$/ })

test("the phone starts on the map and keeps its tools through rotations and reloads", async ({ page }) => {
  test.setTimeout(110_000)
  await page.addInitScript(() => localStorage.removeItem("orbe:visited"))
  await open(page)
  const menu = button(page, "Mostrar herramientas")
  const fold = button(page, "Ocultar herramientas")
  const layers = button(page, "Capas del atlas")
  const zoom = button(page, "Acercar")
  await expect(page.getByRole("region", { name: "Primera visita" })).toHaveCount(0)
  await expect(menu).toHaveAttribute("aria-expanded", "false")
  await expect(button(page, "Explorar")).toBeVisible()
  await expect(layers).toBeHidden()
  await expect(zoom).toBeHidden()
  await expect(page.getByLabel("Coordenadas del centro")).toBeHidden()
  await page.getByRole("combobox").tap()
  await expect(page.getByRole("combobox")).toBeFocused()
  await page.getByRole("combobox").fill("España")
  await page.keyboard.press("Enter")
  const article = page.getByRole("article", { name: "Ficha del atlas" })
  await expect(article).toContainText("España")
  await button(page, "Solo mapa").tap()
  await expect(article).toBeHidden()
  await expect(menu).toBeHidden()
  await button(page, "Mostrar controles").tap()
  await expect(article).toContainText("España")
  await expect(zoom).toBeHidden()
  await button(page, "Cerrar ficha").tap()
  await menu.tap()
  await expect(fold).toHaveAttribute("aria-expanded", "true")
  await expect(zoom).toBeVisible()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(layers).toBeInViewport({ ratio: 1 })
  await page.reload()
  await expect(zoom).toBeVisible()
  await button(page, "Ajustes del mapa").tap()
  await fold.tap()
  await expect(page.getByRole("region", { name: "Ajustes del mapa" })).toHaveCount(0)
  await expect(zoom).toBeHidden()
  await page.setViewportSize({ width: 1180, height: 760 })
  await expect(menu).toBeHidden()
  await expect(zoom).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(menu).toBeVisible()
  await expect(zoom).toBeHidden()
  await page.goto("/en.html")
  await expect(button(page, "Show tools")).toBeVisible()
  await expect(button(page, "Explore")).toBeVisible()
  await button(page, "Map only").tap()
  await button(page, "Show controls").tap()
  await button(page, "Show tools").tap()
  await expect(button(page, "Map settings")).toBeInViewport({ ratio: 1 })
  await page.goto("/#bienvenida")
  await expect(page.getByRole("region", { name: "Primera visita" })).toBeVisible()
})

test("a tap identifies a border and a swipe opens its article at the same address", async ({ page }) => {
  const hand = await open(page)
  // The border between Libya and Chad is at the centre of the opening globe.
  await page.touchscreen.tap(195, 389)
  const strip = page.getByRole("article", { name: "Lugar seleccionado" })
  await expect(strip).toContainText("Libia · Chad")
  await expect(strip).toContainText("km")
  const address = page.url()
  const box = (await strip.boundingBox())!
  expect(box.height).toBeLessThan(90)
  await drag(page, hand, [140, box.y + 24], [140, box.y - 115])
  await expect(page.getByRole("article", { name: "Ficha del atlas" })).toContainText("Libia")
  await expect(strip).toHaveCount(0)
  await expect(page).toHaveURL(address)
  await expect(button(page, "Mostrar herramientas")).toBeVisible()
  await button(page, "Cerrar ficha").tap()
  await expect(page.locator(".details")).toHaveCount(0)
})

test("a panel grows, folds to a strip and closes under the thumb", async ({ page }) => {
  test.setTimeout(90_000)
  const hand = await open(page, "#pais/ESP")
  const sheet = page.locator(".details")
  await expect(sheet).toContainText("España")
  await page.waitForTimeout(400)
  const height = async () => (await sheet.boundingBox())!.height
  const top = async () => (await sheet.boundingBox())!.y
  const half = await height()

  await drag(page, hand, [120, (await top()) + 20], [120, 130])
  await expect(sheet).toHaveAttribute("data-snap", "full")
  await expect.poll(height).toBeGreaterThan(half + 150)
  await expect(button(page, "Cerrar ficha")).toBeInViewport({ ratio: 1 })

  await drag(page, hand, [120, (await top()) + 20], [120, 760])
  await expect(sheet).toHaveAttribute("data-snap", "peek")
  await expect.poll(height).toBeLessThan(130)
  await expect(sheet.getByRole("heading", { name: "España" })).toBeInViewport()

  // Choosing another place shows it at half height again.
  await page.evaluate(() => (location.hash = "#pais/PRT"))
  await expect(sheet).toContainText("Portugal")
  await expect(sheet).not.toHaveAttribute("data-snap", /./)

  // Pulling the contents when they are at the top moves the panel too.
  await page.waitForTimeout(400)
  await drag(page, hand, [190, (await top()) + 120], [190, 815])
  await expect(sheet).toHaveAttribute("data-snap", "peek")
  await page.waitForTimeout(400)
  await drag(page, hand, [120, (await top()) + 20], [120, 840], 0)
  await expect(sheet).toHaveCount(0)
})

test("a folded campaign opens on the same stage after an upward swipe", async ({ page }) => {
  const hand = await open(page, "#campana/anibal/cannas")
  const story = page.locator(".campaign-panel")
  await expect(story).toContainText("El abrazo")
  await button(page, "Plegar la ficha").tap()
  await expect(story.locator(".sheet-body")).toBeHidden()
  const top = (await story.boundingBox())!.y
  await drag(page, hand, [194, top + 7], [194, top - 155])
  await expect(story.locator(".sheet-body")).toBeVisible()
  await expect(story).toContainText("El abrazo")
  await expect(page).toHaveURL(/#campana\/anibal\/cannas$/)
})

test("the header of a panel also changes its height with a tap", async ({ page }) => {
  await open(page, "#pais/ESP")
  const sheet = page.locator(".details")
  await sheet.locator(".sheet-actions .eyebrow").tap()
  await expect(sheet).toHaveAttribute("data-snap", "full")
  await page.waitForTimeout(400)
  await sheet.locator(".sheet-actions .eyebrow").tap()
  await expect(sheet).not.toHaveAttribute("data-snap", /./)
})

test("dialogs leave when pulled down and stories turn their pages", async ({ page }) => {
  test.setTimeout(90_000)
  const hand = await open(page)
  await button(page, "Explorar").tap()
  const dialog = page.locator("dialog.dialog[open]")
  await expect(dialog).toBeVisible()
  await page.waitForTimeout(450)
  const box = (await dialog.boundingBox())!
  // A short pull returns to its place.
  await drag(page, hand, [120, box.y + 25], [120, box.y + 80])
  await expect.poll(async () => Math.round((await dialog.boundingBox())!.y)).toBe(Math.round(box.y))
  await drag(page, hand, [120, box.y + 25], [120, box.y + 330])
  await expect(dialog).toHaveCount(0)

  await page.evaluate(() => (location.hash = "#relato/grecia"))
  const reader = page.locator(".story-reader")
  const stop = page.getByLabel("Elegir parada")
  await expect(stop).toHaveValue("0")
  await page.waitForTimeout(600)
  const body = (await reader.locator(".reader-body").boundingBox())!
  await drag(page, hand, [300, body.y + 60], [120, body.y + 64], 0)
  await expect(stop).toHaveValue("1")
  await page.waitForTimeout(300)
  await drag(page, hand, [100, body.y + 60], [290, body.y + 64], 0)
  await expect(stop).toHaveValue("0")
  const cover = (await reader.locator(".reader-cover").boundingBox())!
  await drag(page, hand, [60, cover.y + 20], [60, cover.y + 90])
  await expect(reader.locator(".reader-body")).toBeHidden()
})

test("one finger zooms after a double tap and two quick fingers step back", async ({ page }) => {
  test.setTimeout(90_000)
  const hand = await open(page)
  await button(page, "Mostrar herramientas").tap()
  await expect(nearby(page)).toHaveCount(0)
  hand.pace(40)
  // A finger does not wait for the page to answer the first tap.
  const tap = [hand.touch("touchStart", [195, 400]), hand.touch("touchEnd")]
  await drag(page, hand, [195, 400], [195, 640], 60)
  await Promise.all(tap)
  await expect(nearby(page)).toBeVisible()
  await expect(page.locator(".details")).toHaveCount(0)
  await page.waitForTimeout(700)
  await expect(page.locator(".details")).toHaveCount(0)
  hand.pace(40)
  // Send both halves at once. Waiting for the page in between would make a
  // quick touch last as long as a slow machine takes to answer.
  await Promise.all([hand.touch("touchStart", [150, 400], [240, 420]), hand.touch("touchEnd")])
  await expect(nearby(page)).toHaveCount(0)
  // Neither gesture counts as a tap on a country.
  await page.waitForTimeout(500)
  await expect(page.locator(".details")).toHaveCount(0)
})
