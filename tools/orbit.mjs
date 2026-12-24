/** Render the start-up globe or the relief gallery from the actual WebGL
 * scene. Pass --panoramas to record the continental views instead, or --sky
 * for the stars behind the globe. */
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
  const gallery = process.argv.includes("--panoramas")
  const stars = process.argv.includes("--sky")
  const size = gallery ? 768 : 1536
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  const issues = []
  page.on("pageerror", (error) => issues.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") issues.push(message.text())
  })
  // Screens in this gallery use only Orbe's bundled terrain.
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort(),
  )
  await page.route("**/orbit.html", (r) => r.fulfill({ contentType: "text/html", body: "<canvas></canvas>" }))
  await page.goto(server.resolvedUrls.local[0] + "orbit.html")
  const images = await page.evaluate(
    async ({ size, gallery, stars }) => {
      const [{ GlobeRenderer, initialLayers }, { CameraRig, panoramas }, { visibleCells }, { atlasLight }] =
        await Promise.all([
          import("/src/globe/renderer.ts"),
          import("/src/globe/camera.ts"),
          import("/src/globe/quadtree.ts"),
          import("/src/sky/heavens.ts"),
        ])
      const output = document.querySelector("canvas")
      const gl = output.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true })
      let ready
      const loaded = new Promise((done) => {
        ready = done
      })
      const renderer = new GlobeRenderer(
        output,
        gl,
        () => {
          if (
            renderer.tiles.base?.color?.bitmap.width === 5400 &&
            renderer.tiles.clouds &&
            renderer.tiles.night
          )
            ready()
        },
        { still: true, backdrop: stars },
      )
      const camera = new CameraRig()
      camera.reducedMotion = true
      await renderer.tiles.load()
      await Promise.race([
        loaded,
        new Promise((_, reject) => setTimeout(() => reject(new Error("Textures unavailable")), 30000)),
      ])
      const images = []
      const frames = gallery
        ? [
            ...panoramas.map((place) => ({
              place,
              width: size,
              height: 496,
              file: "places/relieve-" + place.id + ".webp",
            })),
            {
              place: panoramas.find((place) => place.id === "europa"),
              width: 1969,
              height: 1280,
              file: "relieve.jpg",
            },
          ]
        : [{ place: null, width: size, height: size, file: stars ? "earth/sky.webp" : "earth/orbit.webp" }]
      for (const { place, width, height, file } of frames) {
        const full = file.endsWith(".jpg")
        renderer.resize(width, height, 1)
        camera.resize(width, height)
        if (place) {
          camera.panorama(place)
          camera.tick(performance.now(), 16)
          const view = camera.projection
          renderer.tiles.detail = false
          for (let pass = 0; pass < 2; pass++) {
            renderer.tiles.plan(visibleCells(view, false, full), view, true)
            const end = performance.now() + 30000
            while (renderer.tiles.streaming) {
              if (performance.now() > end) throw new Error("Missing tiles for " + place.id)
              await new Promise((resolve) => setTimeout(resolve, 25))
            }
            camera.setTerrainElevation(renderer.tiles.elevation(place))
            camera.tick(performance.now(), 16)
          }
        }
        const heavens = atlasLight(camera.pose.lon - 45, Date.UTC(2026, 11, 24))
        if (stars) {
          while (!renderer.firmament.complete) await new Promise((resolve) => setTimeout(resolve, 50))
          renderer.resize(3000, 1900, 1)
          camera.resize(3000, 1900)
        }
        renderer.draw({
          view: camera.projection,
          layers: place ? { ...initialLayers, clouds: false, detail: false, ultra: full } : initialLayers,
          time: 0,
          moving: false,
          refresh: true,
          allowDownload: false,
          heavens,
        })
        if (stars) renderer.drawSky(camera.projection, heavens)
        if (gl.getError() !== gl.NO_ERROR) throw new Error("Error rendering globe")
        images.push({
          file,
          data: output
            .toDataURL(full ? "image/jpeg" : "image/webp", full || stars ? 0.97 : 0.9)
            .split(",")[1],
        })
      }
      renderer.destroy()
      return images
    },
    { size, gallery, stars },
  )
  if (issues.length) throw new Error(issues.join("\n"))
  for (const { file, data } of images) {
    const pixels = Buffer.from(data, "base64")
    await writeFile("public/" + file, pixels)
    console.log("Rendered", file, pixels.length)
  }
} finally {
  await browser?.close()
  await server.close()
}
