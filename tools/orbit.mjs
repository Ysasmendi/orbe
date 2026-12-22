/** Draw a single transparent WebP from the application's live globe renderer.
 * This is displayed while WebGL starts, with no baked-in labels or controls.
 */
import { chromium } from "@playwright/test"
import { existsSync } from "node:fs"
import { writeFile } from "node:fs/promises"
import { createServer } from "vite"

const server = await createServer({ server: { host: "127.0.0.1", port: 5190, open: false } })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    args: ["--enable-unsafe-swiftshader"],
  })
  const size = 1536
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  page.on("pageerror", (error) => console.error(error))
  await page.route("**/orbit.html", (r) => r.fulfill({ contentType: "text/html", body: "<canvas></canvas>" }))
  await page.goto(server.resolvedUrls.local[0] + "orbit.html")
  const data = await page.evaluate(async (size) => {
    const [{ GlobeRenderer, initialLayers }, { CameraRig }] = await Promise.all([
      import("/src/globe/renderer.ts"),
      import("/src/globe/camera.ts"),
    ])
    const output = document.querySelector("canvas")
    const gl = output.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true })
    let ready
    const loaded = new Promise((done) => {
      ready = done
    })
    const renderer = new GlobeRenderer(output, gl, () => {
      if (renderer.tiles.base?.color?.bitmap.width === 5400 && renderer.tiles.clouds) ready()
    })
    renderer.resize(size, size, 1)
    const camera = new CameraRig()
    camera.resize(size, size)
    await renderer.tiles.load()
    await Promise.race([
      loaded,
      new Promise((_, reject) => setTimeout(() => reject(new Error("Textures unavailable")), 30000)),
    ])
    renderer.draw({
      view: camera.projection,
      layers: initialLayers,
      time: 0,
      moving: false,
      refresh: true,
      allowDownload: false,
    })
    const url = output.toDataURL("image/webp", 0.9)
    renderer.destroy()
    return url.split(",")[1]
  }, size)
  const pixels = Buffer.from(data, "base64")
  await writeFile("public/earth/orbit.webp", pixels)
  console.log("Rendered initial position", pixels.length)
} finally {
  await browser?.close()
  await server.close()
}
