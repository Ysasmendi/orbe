import { test, expect } from "@playwright/test"
import type { Page } from "@playwright/test"
import { readFile } from "node:fs/promises"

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

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" })
const saved = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("orbe:quest") ?? "null") as { duels: object; medals: object },
  )

async function start(page: Page, hash = "") {
  await page.goto("./" + hash)
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
}
/** Put an expedition with chosen stages on this device, once. */
const prepare = (page: Page, rounds: object[], borders = {}) =>
  page.addInitScript(
    (log) => {
      if (location.protocol !== "about:" && !localStorage.getItem("orbe:quest"))
        localStorage.setItem("orbe:quest", JSON.stringify(log))
    },
    {
      version: 1,
      borders,
      run: rounds.length ? { mode: { kind: "free", level: 1 }, rounds, marks: [] } : undefined,
    },
  )

test("reads the ground, plants a flag, learns why and goes on after a reload", async ({ page }) => {
  await start(page)
  await button(page, "Explorar").click()
  await button(page, /^Expediciones/)
    .first()
    .click()
  await button(page, "Primeros pasos").click()
  await button(page, "Quitarme la venda").click()
  const notebook = page.getByRole("complementary", { name: "Cuaderno de campo" })
  await expect(notebook).toBeVisible()
  // Nothing on the screen or in the address says where this is.
  await expect(page).toHaveURL(/#expedicion$/)
  await expect(page.locator(".location")).toBeHidden()
  await page.keyboard.press("r")
  await expect(notebook).toBeVisible()
  await button(page, /^En qué se apoya/).click()
  await expect(notebook).toContainText("Montañas")
  await button(page, /^Papel tachado/).click()
  await expect(notebook.getByRole("img", { name: "tachado" }).first()).toBeVisible()
  await expect(notebook).not.toContainText(/España|Francia|Pirineos/)
  await expect(notebook.getByRole("img", { name: "Víveres: 9/12" })).toBeVisible()
  await button(page, "Sé dónde estoy").click()
  await expect(button(page, "Clavar aquí")).toBeDisabled()
  await page.locator(".globe").focus()
  await page.keyboard.press("Enter")
  await button(page, "Clavar aquí").click()
  await page.locator(".quest-reason", { hasText: "1660" }).click()
  const result = page.getByRole("article", { name: "Resultado de la etapa" })
  await expect(result.getByRole("heading", { name: "España · Francia" })).toBeVisible()
  await expect(result).toContainText("Sabías por qué")
  await expect(result.locator(".quest-sources a").first()).toHaveAttribute("href", /^https:/)
  await page.reload()
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25000 })
  await expect(page.locator(".quest-resume")).toContainText("Primeros pasos, etapa 2")
  await button(page, "Seguir").click()
  await expect(page.locator(".quest-curtain")).toContainText("Etapa 2 de 5")
  await page.keyboard.press("Escape")
  await expect(button(page, "Primeros pasos")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(button(page, "Explorar")).toBeVisible()
  await expect(page).not.toHaveURL(/expedicion/)
})

test("a finished expedition becomes a challenge that a friend can play on a phone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.setViewportSize({ width: 390, height: 844 })
  await prepare(page, [
    { kind: "lines", pair: "ESP-FRA", variant: 1 },
    { kind: "year", year: 1914, variant: 0 },
  ])
  await start(page, "#expedicion")
  const play = async (first: string[]) => {
    await button(page, "Empezar").click()
    for (const name of first) await button(page, name).click()
    await button(page, "Siguiente etapa").click()
    await button(page, "Empezar").click()
    await page.getByRole("slider", { name: "Año del mapa" }).fill("28")
    await button(page, "Poner fecha").click()
  }
  await button(page, "Seguir").click()
  // A is made up and B is the real one.
  await play(["La línea A", "La línea B"])
  await button(page, "Ver el resultado").click()
  await expect(page.locator(".quest-stages li")).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  const mine = Number(await page.locator(".quest-summary-body .quest-total strong").textContent())
  await button(page, "Retar a alguien").click()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(/expedicion\.html#[\w-]+$/)
  await page.goto("about:blank")
  await page.goto(link)
  await expect(page).toHaveURL(/#expedicion\/reto\//)
  const duel = page.getByRole("dialog", { name: "Te han retado" })
  await expect(duel).toContainText(String(mine), { timeout: 25000 })
  await button(page, "Aceptar el reto").click()
  await play(["La línea B"])
  await expect(page.getByText(/Quien te retó sacó \d+ en esta etapa/)).toBeVisible()
  await button(page, "Ver el resultado").click()
  await expect(page.getByText(/^Has ganado el duelo por \d+ puntos/)).toBeVisible()
  const log = await saved(page)
  expect(log.duels).toEqual({ won: 1, lost: 0 })
  expect(log.medals).toHaveProperty("duelo")
})

test("the mobile tools leave the expedition map and its links in place", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await prepare(page, [], { "ESP-PRT": { best: 910, tries: 1, seen: 20811 } })
  await start(page, "#expedicion/atlas")
  await expect(page.getByRole("complementary", { name: "Tu atlas" })).toBeVisible()
  await button(page, "Mostrar herramientas").click()
  await expect(button(page, "Ocultar herramientas")).toBeVisible()
  // A repeated replaceState can restore the old address after a click,
  // even though the border is already on screen.
  const writes = await page.evaluateHandle(() => {
    const replace = history.replaceState.bind(history)
    const seen: string[] = []
    history.replaceState = (...args) => {
      replace(...args)
      seen.push(location.hash)
    }
    return seen
  })
  await button(page, "Ocultar herramientas").click()
  await expect(button(page, "Mostrar herramientas")).toBeVisible()
  expect(await writes.jsonValue()).not.toContain("#expedicion/atlas")
  await button(page, "España · Portugal").click()
  await expect(page.getByRole("article", { name: "Ficha del atlas" })).toContainText("Portugal")
  await expect(page).toHaveURL(/#frontera\/ESP-PRT$/)
})

test("the atlas opens what was recovered, and a copy brings it back", async ({ page }, info) => {
  await prepare(page, [], { "ESP-PRT": { best: 910, tries: 1, seen: 20811 } })
  await start(page, "#expedicion/atlas")
  const atlas = page.getByRole("complementary", { name: "Tu atlas" })
  await expect(atlas).toContainText("Has recuperado 1 de 315 fronteras")
  const download = page.waitForEvent("download")
  await button(page, "Guardar copia").click()
  const file = info.outputPath("copia.json")
  await (await download).saveAs(file)
  expect(JSON.parse(await readFile(file, "utf8")).borders["ESP-PRT"].best).toBe(910)
  await button(page, "España · Portugal").click()
  await expect(page).toHaveURL(/#frontera\/ESP-PRT$/)
  await page.evaluate(() => localStorage.removeItem("orbe:quest"))
  await page.addInitScript(() => {
    if (location.protocol !== "about:") localStorage.setItem("orbe:quest", "[damaged")
  })
  await page.goto("about:blank")
  await start(page, "#expedicion/atlas")
  await expect(atlas).toContainText("Has recuperado 0 de 315")
  await page.locator('.quest-atlas input[type="file"]').setInputFiles(file)
  await expect(atlas).toContainText("Has recuperado 1 de 315")
})

test("damaged links open the lobby and the game speaks English", async ({ page }) => {
  await start(page, "#expedicion/reto/nada-que-leer")
  await expect(page.getByText("El enlace del reto está incompleto")).toBeVisible()
  await expect(button(page, "Primeros pasos")).toBeVisible()
  await start(page, "en.html#expedicion/hoy")
  await expect(page.locator(".quest-curtain")).toContainText("Daily expedition · Stage 1 of 5")
  await expect(page.getByRole("button", { name: "Take off the blindfold" })).toBeEnabled()
})
