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
    const recordings: string[] = []
    const network = window.fetch
    window.fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      if (url.origin !== location.origin) return new Response(null, { status: 503 })
      if (url.pathname.startsWith("/films/voice/")) recordings.push(url.pathname)
      return network(input, init)
    }
    // Use real MP3 decoding even on machines without a system voice.
    const heard: boolean[] = []
    const narration: HTMLAudioElement[] = []
    Object.assign(window, { heard, narration, recordings })
    window.addEventListener("orbe:voz", (e) => heard.push((e as CustomEvent).detail.hablando))
    window.Audio = class extends window.Audio {
      constructor(src?: string) {
        super()
        if (src) this.src = src
        narration.push(this)
      }
    }
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true })
    Reflect.deleteProperty(window, "SpeechSynthesisUtterance")
  })
})
test.afterEach(async ({ page }) => {
  expect(messages.get(page)).toEqual([])
})

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const film = (page: Page, title: string) => page.getByRole("region", { name: "Documental · " + title })
const words = (page: Page) => page.locator(".film-text p")
const track = (page: Page) =>
  page.evaluate(() => {
    const { narration, recordings } = window as unknown as {
      narration: HTMLAudioElement[]
      recordings: string[]
    }
    const a = narration.find((el) => el.src.startsWith("blob:"))
    return a
      ? {
          src: recordings.at(-1),
          time: a.currentTime,
          paused: a.paused,
          duration: a.duration,
          requests: recordings.length,
          seekable: a.seekable.length ? a.seekable.end(0) : 0,
        }
      : undefined
  })
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: boolean[] }).heard)
async function start(page: Page, address: string) {
  await page.goto("./" + address)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
}

test("a film plays from the index with voice and subtitles, and waits while the visitor explores", async ({
  page,
}) => {
  await start(page, "")
  await button(page, "Explorar").click()
  await button(page, "Documentales").click()
  await button(page, "La frontera que se mueve").click()
  await expect(film(page, "La frontera que se mueve")).toHaveClass(/rolling/)
  const first = "Dibujamos las fronteras como si fueran a quedarse quietas."
  await expect(words(page)).toHaveText(first, { timeout: 20_000 })
  await expect
    .poll(async () => (await track(page))?.src)
    .toContain("/films/voice/es/la-frontera-que-se-mueve.mp3")
  await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(4)
  expect((await track(page))?.duration).toBeCloseTo(307.83, 0)
  expect((await heard(page)).at(-1)).toBe(true)

  // Dragging the globe stops the film and gives the map to the visitor.
  await page.mouse.move(420, 300)
  await page.mouse.down()
  await page.mouse.move(520, 330, { steps: 4 })
  await page.mouse.up()
  const resume = page.getByRole("button", { name: /Seguir el documental/ })
  await expect(resume).toBeVisible()
  await expect(words(page)).toHaveCount(0)
  expect((await heard(page)).at(-1)).toBe(false)
  const paused = await track(page)
  expect(paused?.paused).toBe(true)
  await resume.click()
  await expect(resume).toHaveCount(0)
  await expect(words(page)).toBeVisible()
  await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(paused!.time)
  await page.keyboard.press("Escape")
  await expect(page.locator(".film")).toHaveCount(0)
  await expect.poll(() => track(page)).toBeUndefined()
  await expect.poll(async () => (await heard(page)).at(-1)).toBe(false)
})

test("a link opens a film paused at its moment, with the sources of every sentence", async ({ page }) => {
  await start(page, "#documental/el-techo-partido/34")
  await expect(film(page, "El techo partido")).not.toHaveClass(/rolling/)
  await expect(page.locator(".film-fact")).toContainText("8848,86 m")
  await expect(page.locator(".film-source a")).toHaveAttribute("href", /^https:\/\/www\.mfa\.gov\.cn\//)
  await button(page, "Guion y fuentes").click()
  const script = page.getByRole("dialog", { name: "Guion y fuentes" })
  await expect(script.locator(".script-line")).toHaveCount(35)
  await script.locator(".script-line button").nth(18).click()
  await expect(script).toHaveCount(0)
  await expect(page.locator(".film-head span")).toHaveText(/^4\. /)
  await button(page, "Capítulo siguiente").click()
  await expect(page.locator(".film-head span")).toHaveText(/^5\. /)
  await expect(page).toHaveURL(/#documental\/el-techo-partido\/\d+$/)
  await button(page, "Quitar la voz").click()
  await expect(button(page, "Poner la voz")).toHaveAttribute("aria-pressed", "false")

  // The last seconds lead to the other films.
  await page.getByRole("slider", { name: "Momento del documental" }).fill("258")
  await button(page, "Reproducir documental").click()
  await expect(page.getByRole("heading", { name: "Fin" })).toBeVisible({ timeout: 30_000 })
  await expect(page.locator(".film-end > div button")).toHaveCount(3)
  expect(await track(page)).toBeUndefined()
})

test("the card of a border offers its film and the film leads back to the map", async ({ page }) => {
  await start(page, "#frontera/BEL-NLD")
  await button(page, "Ver el documental").click()
  await expect(page.locator(".film-head span")).toHaveText(/^4\. /)
  await expect(page.locator(".film")).toHaveClass(/rolling/)
  // Wait for the chapter to start before testing the global shortcut.
  await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(158)
  await page.keyboard.press("Space")
  await expect(page.locator(".film")).not.toHaveClass(/rolling/)
  await button(page, "Salir del documental").click()
  await expect(page.locator(".film")).toHaveCount(0)
  await expect.poll(() => track(page)).toBeUndefined()
  await expect(button(page, "Explorar")).toBeVisible()
})

test.describe("on a phone, in English and without speech synthesis", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
  test("English narration follows seeking, mute and resume", async ({ page }) => {
    await start(page, "en.html#documental/un-pais-dentro-de-otro/84")
    await expect(button(page, "Turn the voice off")).toBeVisible()
    expect(await track(page)).toBeUndefined()
    await expect(words(page)).toContainText("The plots were shared out one by one")
    await expect(page.locator(".film-fact")).toContainText("5,732")
    const [text, controls] = await Promise.all(
      [".film-source", ".film-controls"].map((s) => page.locator(s).boundingBox()),
    )
    expect(text!.y + text!.height).toBeLessThanOrEqual(controls!.y)
    expect(controls!.x).toBeGreaterThanOrEqual(0)
    expect(controls!.x + controls!.width).toBeLessThanOrEqual(390)
    // The deployed host can return an ordinary 200 without Accept-Ranges.
    await page.route("**/films/voice/en/*.mp3", (route) =>
      route.fulfill({
        status: 200,
        contentType: "audio/mpeg",
        path: "dist/films/voice/en/un-pais-dentro-de-otro.mp3",
      }),
    )
    await button(page, "Play documentary").click()
    await expect(page.locator(".film-head strong")).toHaveText("One country inside another")
    await expect
      .poll(async () => (await track(page))?.src)
      .toContain("/films/voice/en/un-pais-dentro-de-otro.mp3")
    await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(84)
    expect((await track(page))?.seekable).toBeGreaterThan(280)
    await expect(words(page)).not.toContainText("The plots", { timeout: 30_000 })
    // Controls fade during playback. A tap on the globe pauses the film
    // and brings them back, as on a real phone.
    await page.touchscreen.tap(188, 212)
    await expect(button(page, "Play documentary")).toBeVisible()
    await button(page, "Turn the voice off").tap()
    expect((await track(page))?.paused).toBe(true)
    await page.locator(".film-rail input").fill("141")
    await button(page, "Turn the voice on").tap()
    await button(page, "Play documentary").tap()
    await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(140)
    await page.touchscreen.tap(200, 202)
    await expect(button(page, "Play documentary")).toBeVisible()
    await button(page, "Next chapter").tap()
    await button(page, "Play documentary").tap()
    await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(150)
    await page.touchscreen.tap(225, 214)
    await expect(button(page, "Play documentary")).toBeVisible()
    expect((await track(page))?.paused).toBe(true)
    expect((await track(page))?.requests).toBe(1)
  })
})

test("an unsupported recording leaves subtitles and allows retry", async ({ page }) => {
  await start(page, "#documental/el-techo-partido/34")
  await page.route("**/films/voice/es/*.mp3", (route) =>
    route.fulfill({ contentType: "audio/mpeg", status: 200, body: "unplayable" }),
  )
  // Keyboard activation keeps the controls in focus during the failed request.
  const play = button(page, "Reproducir documental")
  await expect(play).toBeVisible()
  await play.press("Enter")
  await expect(button(page, "Reintentar la narración")).toBeVisible({ timeout: 20_000 })
  await expect(words(page)).toBeVisible()
  await expect(page.locator(".film")).toHaveClass(/rolling/)
  await page.unroute("**/films/voice/es/*.mp3")
  await button(page, "Reintentar la narración").press("Enter")
  await expect.poll(async () => (await track(page))?.time ?? 0).toBeGreaterThan(34)
  await expect(button(page, "Quitar la voz")).toHaveAttribute("aria-pressed", "true")
})
