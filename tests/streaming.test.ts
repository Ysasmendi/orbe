import { test } from "node:test"
import assert from "node:assert/strict"
import { fromWorld } from "../src/geo.ts"
import { Projection } from "../src/globe/camera.ts"
import { tileId } from "../src/globe/quadtree.ts"
import { TileCache } from "../src/globe/tiles.ts"

const cell = (x: number, y: number, z = 5) => ({ x, y, z, id: tileId(x, y, z), cap: 0 })
function view({ x, y, z }: ReturnType<typeof cell>) {
  const centre = fromWorld((x + 0.5) / 2 ** z, (y + 0.5) / 2 ** z)
  const projection = new Projection()
  projection.update({ ...centre, range: 1200, tilt: 0, bearing: 0 }, 960, 640, 0, 0, 0)
  return projection
}

// Hold every request open to inspect the scheduler independently of
// network speed, browser rendering and third-party tile availability.
function loader() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window")
  const original = globalThis.fetch
  const started: { url: string; signal: AbortSignal }[] = []
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: Object.assign(new EventTarget(), { innerWidth: 960 }),
  })
  globalThis.fetch = (input, init) =>
    new Promise<Response>((_, reject) => {
      const signal = init!.signal!
      started.push({ url: String(input), signal })
      signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    })
  const tiles = new TileCache(
    () => {},
    () => {},
  )
  return {
    tiles,
    started,
    stop: () => {
      tiles.dispose()
      globalThis.fetch = original
      if (previous) Object.defineProperty(globalThis, "window", previous)
      else Reflect.deleteProperty(globalThis, "window")
    },
  }
}

test("a flight downloads only the landing, can reverse course and reuses the landing requests", async () => {
  const { tiles, started, stop } = loader()
  try {
    const passing = cell(21, 14),
      first = cell(4, 12),
      second = cell(15, 5)
    const fly = (goal: typeof first) => {
      tiles.ahead = { cells: [goal], view: view(goal), urgent: true, landing: true }
      tiles.plan([passing], view(passing), true)
    }
    fly(first)
    assert.deepEqual(
      started.map((r) => r.url),
      ["./earth/tiles/4-12.webp", "./earth/tiles/4-12-h.webp"],
    )
    fly(second)
    assert.ok(started[0].signal.aborted && started[1].signal.aborted)
    fly(first)
    await new Promise((resolve) => setImmediate(resolve))
    assert.ok(started[2].signal.aborted && started[3].signal.aborted)
    assert.equal(started.length, 6)
    assert.equal(started[4].url, started[0].url)
    assert.equal(started[4].signal.aborted, false)
    tiles.ahead = undefined
    tiles.plan([first], view(first), true)
    assert.equal(started.length, 6)
  } finally {
    stop()
  }
  assert.ok(started.every((r) => r.signal.aborted))
})

test("a bundled DEM skips its redundant parent and can fall back if it fails", async () => {
  const { tiles, started, stop } = loader()
  try {
    const goal = cell(216, 424, 10)
    tiles.detail = false
    const plan = (allowed: boolean) => tiles.plan([goal], view(goal), allowed)
    plan(false)
    assert.equal(started.length, 0)
    const fetch = globalThis.fetch
    globalThis.fetch = (input, init) =>
      String(input).includes("dem-10-216-424")
        ? Promise.resolve(new Response(null, { status: 503 }))
        : fetch(input, init)
    plan(true)
    assert.equal(started.length, 2)
    await new Promise((resolve) => setImmediate(resolve))
    plan(true)
    assert.equal(started.length, 3)
    assert.equal(started.at(-1)!.url, "./earth/guides/dem-9-108-212.webp")
    assert.ok(started.every((r) => r.url.startsWith("./earth/")))
  } finally {
    stop()
  }
})
