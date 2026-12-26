import {
  cpSync,
  createReadStream,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { devices, expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"
import { writeOffline } from "../tools/offline.ts"

const mime: Record<string, string> = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  webmanifest: "application/manifest+json",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
}
/** A copy of the site that a test can publish again with changes. The
 * closest landscapes are left out to keep it small. With `shortAddresses` it
 * answers like the real host: en.html redirects to /en, and an unknown
 * address gets the main page. */
async function publish({
  shortAddresses = false,
  narration = false,
  worker,
}: { shortAddresses?: boolean; narration?: boolean; worker?: Promise<void> } = {}) {
  const root = mkdtempSync(join(tmpdir(), "orbe-"))
  cpSync("dist", root, {
    recursive: true,
    filter: (path) => !/earth\/guides\/|\.mp3$/.test(path) || (narration && path.includes("films/voice/")),
  })
  writeOffline(root)
  const asked: string[] = []
  const server = createServer(async (request, reply) => {
    const path = new URL(request.url!, "http://orbe").pathname
    asked.push(path)
    if (path === "/sw.js") await worker
    if (shortAddresses && path.endsWith(".html"))
      return void reply.writeHead(307, { location: path.replace(/(index)?\.html$/, "") }).end()
    let file = join(root, path === "/" ? "index.html" : path)
    // The page comes before the folder with the same name.
    if (shortAddresses && existsSync(file + ".html")) file += ".html"
    else if (shortAddresses && !existsSync(file)) file = join(root, "index.html")
    if (!existsSync(file)) return void reply.writeHead(404).end()
    reply.writeHead(200, { "content-type": mime[file.split(".").pop()!] ?? "application/octet-stream" })
    createReadStream(file).pipe(reply)
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return {
    asked,
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    edit(path: string, from: string, to: string) {
      const text = readFileSync(join(root, path), "utf8")
      expect(text).toContain(from)
      writeFileSync(join(root, path), text.replaceAll(from, to))
      writeOffline(root)
    },
    close() {
      server.closeAllConnections()
      server.close()
      rmSync(root, { recursive: true, force: true })
    },
  }
}

const { defaultBrowserType: _, ...phone } = devices["Pixel 7"]
test.use({ ...phone, serviceWorkers: "allow" })
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("orbe:visited", "true")))

async function opened(page: Page) {
  await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 25_000 })
  await expect(page.locator(".globe")).toHaveAttribute("data-loaded", "true", { timeout: 25_000 })
  await expect(page.locator(".error")).toHaveCount(0)
}
const stored = (page: Page, path: string) =>
  page.evaluate(
    async (path) =>
      (await (await caches.open("orbe-content")).keys()).some((r) => new URL(r.url).pathname === path),
    path,
  )
const name = (page: Page) =>
  page.evaluate(async () => (await (await fetch("./atlas/countries.json")).json()).ESP.name as string)

test("a visited globe opens without a connection, and a new version replaces it at once", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000)
  const site = await publish()
  try {
    await page.goto(site.address)
    await opened(page)
    for (const path of ["/atlas/profiles.json", "/atlas/borders.json", "/earth/globe-phone.webp"])
      await expect.poll(() => stored(page, path), { timeout: 30_000 }).toBe(true)

    await context.setOffline(true)
    await page.reload()
    await opened(page)
    expect(await name(page)).toBe("España")
    await page.goto(site.address + "#frontera/ESP-FRA")
    await expect(page.getByRole("article", { name: "Ficha del atlas" })).toContainText("Francia")

    // Publish a change in the page and in the data.
    site.edit("atlas/countries.json", '"España"', '"Hispania"')
    await context.setOffline(false)
    site.asked.length = 0
    await page.goto("about:blank")
    await page.goto(site.address)
    await opened(page)
    expect(await name(page)).toBe("Hispania")

    // Once its worker is in charge, the new version also works offline.
    const version = await page.locator('meta[name="orbe-version"]').getAttribute("content")
    await expect
      .poll(() => page.evaluate(() => caches.keys()), { timeout: 30_000 })
      .toContain("orbe-shell-" + version)
    await expect
      .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).installing))
      .toBe(false)
    // The browser may keep the old worker for as long as a page is open.
    // With the last one gone, the new worker takes its place.
    await context.setOffline(true)
    await page.goto("about:blank")
    await page.waitForTimeout(1500)
    await page.goto(site.address)
    await opened(page)
    expect(await name(page)).toBe("Hispania")
  } finally {
    site.close()
  }
})

test("later visits open on a host that shortens addresses", async ({ page, context }) => {
  test.setTimeout(120_000)
  const site = await publish({ shortAddresses: true })
  const ready = () => page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)
  try {
    await page.goto(site.address)
    await opened(page)
    await expect.poll(ready, { timeout: 30_000 }).toBe(true)
    await expect.poll(() => stored(page, "/atlas/borders.json"), { timeout: 30_000 }).toBe(true)
    await page.reload()
    await opened(page)

    await context.setOffline(true)
    await page.reload()
    await opened(page)
    for (const address of ["en.html", "en"]) {
      await page.goto(site.address + address)
      await opened(page)
      await expect(page.locator("html")).toHaveAttribute("lang", "en")
      await expect(page.getByRole("button", { name: "Explore" })).toBeVisible()
    }
    await page.goto(site.address + "en#frontera/ESP-FRA")
    await expect(page).toHaveTitle("Spain · France · Orbe")
    await expect(page.locator(".details")).toContainText("Pyrenees")
  } finally {
    site.close()
  }
})

test("the whole atlas can be downloaded and opens places never visited", async ({ page, context }) => {
  test.setTimeout(120_000)
  const site = await publish()
  try {
    await page.goto(site.address + "#sin-conexion")
    await opened(page)
    const dialog = page.getByRole("dialog", { name: "Orbe sin conexión" })
    await dialog.getByRole("button", { name: "Descargar El atlas entero" }).tap()
    await expect(dialog.getByRole("button", { name: "Borrar El atlas entero" })).toBeVisible({
      timeout: 60_000,
    })
    expect(site.asked).toContain("/earth/globe-phone.webp")
    expect(site.asked).not.toContain("/earth/globe.webp")
    // The shell contains the names used at launch. No English content
    // packs, layers or voice recordings should be fetched in Spanish.
    expect(site.asked.filter((path) => path.includes("/en/"))).toEqual(["/atlas/en/names.json"])

    await context.setOffline(true)
    await expect(dialog).toContainText("Sin conexión")
    await page.goto(site.address + "#tiempo/1914")
    await page.reload()
    await opened(page)
    await expect(page.locator(".time-hint")).toContainText("1 de junio")
    await page.goto(site.address + "#capa/active/gvp-383030")
    await expect(page.locator(".details")).toContainText("Teide")
  } finally {
    site.close()
  }
})

test("the sound pack downloads the local narrations and supports offline seeking", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000)
  // A fast download on the first visit may beat the service worker.
  let release!: () => void
  const worker = new Promise<void>((done) => {
    release = done
  })
  const site = await publish({ narration: true, shortAddresses: true, worker })
  try {
    await page.goto(site.address + "#sin-conexion")
    await opened(page)
    const dialog = page.getByRole("dialog", { name: "Orbe sin conexión" })
    await dialog.getByRole("button", { name: "Descargar Música y voces" }).tap()
    const preparing = dialog.getByRole("status").filter({ hasText: "Activando el modo sin conexión" })
    await expect(preparing).toBeVisible({ timeout: 30_000 })
    await expect(dialog.getByRole("button", { name: "Borrar Música y voces" })).toHaveCount(0)
    await dialog.getByRole("button", { name: "Detener la descarga de Música y voces" }).tap()
    await expect(preparing).toHaveCount(0)
    await dialog.getByRole("button", { name: "Descargar Música y voces" }).tap()
    await expect(preparing).toBeVisible()
    release()
    await expect(dialog.getByRole("button", { name: "Borrar Música y voces" })).toBeVisible({
      timeout: 60_000,
    })
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    expect(new Set(site.asked.filter((path) => path.startsWith("/films/voice/es/"))).size).toBe(4)
    expect(site.asked.some((path) => path.startsWith("/films/voice/en/"))).toBe(false)
    const path = "/films/voice/es/la-linea-de-las-cumbres.mp3"
    await expect.poll(() => stored(page, path)).toBe(true)
    await context.setOffline(true)
    const result = await page.evaluate(async (path) => {
      const r = await fetch(path, { headers: { Range: "bytes=2019-4095" } })
      return [r.status, r.headers.get("content-type"), (await r.arrayBuffer()).byteLength]
    }, path)
    expect(result).toEqual([206, "audio/mpeg", 2077])
    await page.goto(site.address + "#documental/la-linea-de-las-cumbres/121")
    await page.getByRole("button", { name: "Reproducir documental" }).tap()
    const position = page.getByRole("slider", { name: "Momento del documental" })
    await expect.poll(async () => Number(await position.inputValue())).toBeGreaterThan(121)
    await position.fill("203")
    await expect.poll(async () => Number(await position.inputValue())).toBeGreaterThan(203)
    await expect(page.getByRole("button", { name: "Quitar la voz" })).toHaveAttribute("aria-pressed", "true")
  } finally {
    release()
    site.close()
  }
})
