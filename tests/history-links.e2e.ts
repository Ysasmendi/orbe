import { test, expect } from "@playwright/test"
import { epochById, mapId } from "../src/epochs.ts"
import { stories } from "../src/stories/index.ts"
import { storyLink } from "../src/stories/model.ts"
import { references } from "../src/stories/sources.ts"

// Exercise both short links and links to individual stops. Running these
// without WebGL also covers the atlas on devices lacking GPU support.
test("every historical link and date restores its own text, sources and map without WebGL", async ({
  page,
}) => {
  test.setTimeout(240_000)
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text())
  })
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, id: string, ...args: unknown[]) {
        return id === "webgl2" ? null : Reflect.apply(get, this, [id, ...args])
      },
    })
    const fetchLocal = window.fetch
    window.fetch = async (input, init) => {
      if (new URL(input instanceof Request ? input.url : input, location.href).origin !== location.origin)
        return new Response(null, { status: 503 })
      return fetchLocal(input, init)
    }
  })
  await page.goto("./#relatos")
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "2d", { timeout: 30000 })
  await expect(page.locator(".story-library")).toBeVisible()
  const date = page.getByLabel("Elegir mapa y fecha")
  const sizes = [
    [320, 568],
    [740, 390],
    [768, 600],
    [390, 844],
    [730, 390],
    [1024, 768],
    [640, 375],
    [844, 390],
    [375, 667],
    [1180, 760],
  ]
  for (const [i, book] of stories.entries()) {
    const [width, height] = sizes[i % sizes.length]
    await page.setViewportSize({ width, height })
    for (const [index, stop] of book.stops.entries()) {
      const hash = storyLink({ book, index })
      await page.evaluate((h) => (location.hash = h), index ? hash : "#relato/" + book.id)
      await page.waitForFunction(
        (h) =>
          location.hash.startsWith(h + "/") &&
          document.querySelector(".time-hint b")?.textContent === "Pulsa un territorio",
        hash,
      )
      const state = await page.locator(".story-reader").evaluate((el) => ({
        index: el.querySelector("select")!.value,
        title: el.querySelector("h3")!.textContent,
        text: el.querySelector(".reader-body p")!.textContent,
        date: el.querySelector(".reader-date span")!.textContent,
        sources: [...el.querySelectorAll<HTMLAnchorElement>(".reader-sources a")].map((a) => a.href),
      }))
      const sources = [stop.reference, ...(stop.document ? [stop.document] : [])].map(
        (key) => new URL(references[key][1]).href,
      )
      expect(state, hash).toEqual({
        index: String(index),
        title: stop.title,
        text: stop.text,
        date: stop.date,
        sources,
      })
      expect(await date.inputValue(), hash).toBe(mapId(stop.map))
    }
  }
  for (const [id, epoch] of epochById) {
    await date.selectOption(id)
    await page.waitForFunction(
      (id) =>
        location.hash.startsWith("#tiempo/" + id + "/") &&
        !document.querySelector(".story-reader") &&
        (id === "hoy" || !!document.querySelector(".time-hint b")),
      id,
    )
    expect(await page.locator(".era-title span").textContent(), id).toBe(epoch.name)
  }
  expect(errors).toEqual([])
})
