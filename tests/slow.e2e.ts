import { createServer, request } from "node:http"
import type { AddressInfo } from "node:net"
import { Transform } from "node:stream"
import { devices, expect, test } from "@playwright/test"

// The preview server answers at once, which hid a globe that never opened on
// a phone. Put a slow line in front of it, shared by every download.
const RATE = 400_000

function slowLine(origin: string) {
  let free = 0
  return createServer((ask, reply) => {
    request(origin + ask.url, { headers: { ...ask.headers, host: new URL(origin).host } }, (source) => {
      reply.writeHead(source.statusCode!, source.headers)
      const brake = new Transform({
        transform(chunk: Buffer, _, next) {
          const now = performance.now()
          free = Math.max(free, now) + (chunk.length / RATE) * 1000
          setTimeout(() => next(null, chunk), free - now)
        },
      })
      source.pipe(brake).pipe(reply)
    }).end()
  })
}

const { defaultBrowserType: _, ...phone } = devices["Pixel 7"]
test.use(phone)
test("the globe opens on a phone with a slow connection and downloads the light images", async ({
  page,
  baseURL,
}) => {
  const server = slowLine(baseURL!.replace(/\/$/, ""))
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  try {
    const asked: string[] = []
    page.on("request", (r) => asked.push(new URL(r.url()).pathname))
    await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, { waitUntil: "commit" })
    await expect(page.locator(".globe")).toHaveAttribute("data-ready", "3d", { timeout: 45_000 })
    await expect(page.locator(".error")).toHaveCount(0)
    expect(asked).toContain("/earth/preview-phone.webp")
    expect(asked).not.toContain("/earth/preview.webp")
    expect(asked).not.toContain("/earth/sky.webp")
    expect(asked).not.toContain("/earth/orbit.webp")
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
