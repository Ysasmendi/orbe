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
    // A voice that reads each sentence in a third of a second and notes it.
    const said: string[] = []
    const heard: boolean[] = []
    Object.assign(window, { said, heard })
    window.addEventListener("orbe:voz", (e) => heard.push((e as CustomEvent).detail.hablando))
    let timer = 0
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [],
        cancel: () => clearTimeout(timer),
        speak(utterance: SpeechSynthesisUtterance) {
          said.push(utterance.text)
          utterance.onstart?.(new Event("start") as SpeechSynthesisEvent)
          timer = window.setTimeout(() => utterance.onend?.(new Event("end") as SpeechSynthesisEvent), 330)
        },
      },
    })
  })
})
test.afterEach(async ({ page }) => {
  expect(messages.get(page)).toEqual([])
})

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
const film = (page: Page, title: string) => page.getByRole("region", { name: "Documental · " + title })
const words = (page: Page) => page.locator(".film-text p")
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said)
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
  await expect.poll(() => said(page)).toContain(first)

  // Dragging the globe stops the film and gives the map to the visitor.
  await page.mouse.move(420, 300)
  await page.mouse.down()
  await page.mouse.move(520, 330, { steps: 4 })
  await page.mouse.up()
  const resume = page.getByRole("button", { name: /Seguir el documental/ })
  await expect(resume).toBeVisible()
  await expect(words(page)).toHaveCount(0)
  expect((await heard(page)).at(-1)).toBe(false)
  await resume.click()
  await expect(resume).toHaveCount(0)
  await expect(words(page)).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.locator(".film")).toHaveCount(0)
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
  expect(await said(page)).toEqual([])
})

test("the card of a border offers its film and the film leads back to the map", async ({ page }) => {
  await start(page, "#frontera/BEL-NLD")
  await button(page, "Ver el documental").click()
  await expect(page.locator(".film-head span")).toHaveText(/^4\. /)
  await expect(page.locator(".film")).toHaveClass(/rolling/)
  await page.keyboard.press("Space")
  await expect(page.locator(".film")).not.toHaveClass(/rolling/)
  await button(page, "Salir del documental").click()
  await expect(page.locator(".film")).toHaveCount(0)
  await expect(button(page, "Explorar")).toBeVisible()
})

test.describe("on a phone, in English and without a voice", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
  test("subtitles tell the whole story", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "speechSynthesis", { value: undefined })
      Reflect.deleteProperty(window, "SpeechSynthesisUtterance")
    })
    await start(page, "en.html#documental/un-pais-dentro-de-otro/84")
    await expect(button(page, "This device has no voice")).toBeVisible()
    await expect(words(page)).toContainText("The plots were shared out one by one")
    await expect(page.locator(".film-fact")).toContainText("5,732")
    const [text, controls] = await Promise.all(
      [".film-source", ".film-controls"].map((s) => page.locator(s).boundingBox()),
    )
    expect(text!.y + text!.height).toBeLessThanOrEqual(controls!.y)
    expect(controls!.x).toBeGreaterThanOrEqual(0)
    expect(controls!.x + controls!.width).toBeLessThanOrEqual(390)
    await button(page, "Play documentary").click()
    await expect(page.locator(".film-head strong")).toHaveText("One country inside another")
    await expect(words(page)).not.toContainText("The plots", { timeout: 30_000 })
  })
})
