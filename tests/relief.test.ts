import { test } from "node:test"
import assert from "node:assert/strict"
import { angular, R, toWorld, unit } from "../src/geo.ts"
import {
  CameraRig,
  Projection,
  defaultTilt,
  reliefScale,
  reliefLevels,
  panoramas,
  panoramaPose,
} from "../src/globe/camera.ts"
import { ancestor, visibleCells } from "../src/globe/quadtree.ts"
import { trimTileCache } from "../src/globe/tiles.ts"
import type { Raster, Surface } from "../src/globe/tiles.ts"
import {
  globalRange,
  heightSample,
  overviewWeight,
  RegionalMesh,
  reliefPixels,
  regionalGrid,
  ruggedness,
} from "../src/globe/relief.ts"

const close = (a: number, b: number, epsilon = 1e-6) => assert.ok(Math.abs(a - b) < epsilon, a + " != " + b)

test("vertical exaggeration is bounded, continuous, strongest on a continent and optional at all scales", () => {
  for (const { value } of reliefLevels) {
    for (let d = 10; d < 70000; d *= 1.005) {
      const current = reliefScale(d, value)
      assert.ok(current >= 1 && current < 42)
      assert.ok(Math.abs(current - reliefScale(d * 1.005, value)) < 0.38)
      if (!value) assert.equal(current, 1)
    }
  }
  assert.ok(reliefScale(4600) > 20)
  assert.ok(reliefScale(4600, 1.4) > reliefScale(4600))
  assert.ok(reliefScale(20, 1.4) < 1.25)
  close(reliefScale(24000), 7.5)
  assert.ok(defaultTilt(4500) > 25)
  assert.equal(defaultTilt(18000), 0)
})

test("normal zoom reveals the relief, but an explicit top-down view and a manual tilt are respected", () => {
  const rig = new CameraRig()
  rig.reducedMotion = true
  rig.resize(1280, 800)
  rig.zoomBy(4500 / rig.pose.range)
  rig.tick(100, 16)
  close(rig.pose.tilt, defaultTilt(4500))
  rig.orient(0)
  rig.tick(200, 16)
  rig.zoomBy(0.8)
  rig.tick(240, 16)
  close(rig.pose.tilt, 0)
  rig.panorama(panoramas[0])
  rig.tick(300, 16)
  const { tilt } = rig.pose
  rig.zoomBy(0.9)
  rig.tick(350, 16)
  close(rig.pose.tilt, tilt)
  rig.projection.prominence = 0
  rig.setTerrainElevation(2)
  rig.zoomBy(80 / rig.pose.range)
  rig.tick(380, 16)
  rig.setTerrainElevation(2)
  rig.tick(400, 16)
  close(rig.projection.targetZ, 2)
})

test("held controls stop on the last rendered frame even after a slow terrain draw", () => {
  for (const reduced of [true, false]) {
    const rig = new CameraRig()
    rig.resize(1280, 800)
    rig.reducedMotion = reduced
    const range = rig.pose.range
    const release = rig.hold((seconds) => {
      rig.turnBy(seconds * 80, seconds * 42)
      rig.zoomBy(Math.exp(-seconds * 1.7))
    }, 0)
    rig.tick(230, 16)
    close(rig.pose.bearing, 0)
    rig.tick(300, 70)
    close(rig.pose.bearing, 3.2)
    rig.tick(910, 170)
    close(rig.pose.bearing, 11.2)
    close(rig.pose.tilt, 5.88)
    close(rig.pose.range, range * Math.exp(-0.14 * 1.7))
    const seen = { ...rig.pose }
    release()
    assert.equal(rig.holding, false)
    rig.tick(1310, 170)
    assert.deepEqual(rig.pose, seen)
    const stop = rig.hold(() => rig.turnBy(1, 0), 1400)
    release()
    assert.ok(rig.holding)
    rig.cancel()
    stop()
    rig.tick(2000, 170)
    assert.deepEqual(rig.pose, seen)
  }
})

test("a landing predicts the final framing and automatic ground changes keep the loader running", () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const rig = new CameraRig()
    rig.resize(w, h)
    rig.sheet = true
    rig.projection.prominence = 0.6
    const pose = { lon: 9, lat: 46, range: 300, bearing: 25, tilt: 50 }
    rig.move(pose, 500)
    const view = rig.destination(pose, 2.45)
    const start = rig.flying!.start
    assert.ok(rig.readyForTiles(start))
    rig.tick(start + 500, 60)
    rig.setTerrainElevation(2.45)
    for (let i = 1; i <= 38; i++) {
      rig.tick(start + 500 + i * 50, 50)
      assert.ok(rig.readyForTiles(start + 500 + i * 50))
    }
    assert.deepEqual(view.eye, rig.projection.eye)
    assert.equal(view.cx, rig.projection.cx)
    assert.equal(view.cy, rig.projection.cy)
    rig.zoomBy(0.25)
    const now = performance.now()
    assert.equal(rig.readyForTiles(now), false)
    for (let i = 1; i <= 5; i++) rig.tick(now + i * 90, 90)
    assert.ok(rig.readyForTiles(now + 450))
    const release = rig.hold(() => {}, now + 450)
    assert.equal(rig.readyForTiles(now + 500), false)
    release()
    assert.ok(rig.readyForTiles(now + 500))
  }
})

test("panoramas cover the focal mountain ranges, retain detailed northern relief and invert camera rays", () => {
  const proj = new Projection()
  for (const [w, h] of [
    [1180, 760],
    [1440, 810],
    [390, 844],
    [2560, 1080],
  ]) {
    for (const place of panoramas) {
      proj.update(panoramaPose(place, w / h), w, h, 0, 0, 20)
      const peak = proj.project(place.lon, place.lat, 20)
      close(peak.x, w / 2)
      close(peak.y, h / 2)
      assert.equal(proj.seesSky, false)
      const cells = visibleCells(proj)
      const tiles = new Set(cells.filter((c) => c.z >= 5).map((c) => ancestor(c, 5)))
      assert.ok(tiles.size > 0 && tiles.size < 132)
      if (place.id === "europa") {
        for (const [lon, lat] of [
          [8.0, 46.2],
          [0.2, 42.6],
          [6.4, 62.2],
          [-5, 57],
        ]) {
          const p = proj.project(lon, lat, 30)
          if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue
          const { x, y } = toWorld({ lon, lat })
          assert.ok(tiles.has("5/" + Math.floor(x * 32) + "/" + Math.floor(y * 32)))
        }
      }
      for (const x of [0.05 * w, 0.5 * w, 0.95 * w]) {
        for (const y of [0.08 * h, 0.52 * h, 0.95 * h]) {
          const position = proj.pick({ x, y }, 20)
          assert.ok(position)
          const world = toWorld(position)
          assert.ok(tiles.has("5/" + Math.floor(world.x * 32) + "/" + Math.floor(world.y * 32)))
          const rendered = proj.project(position.lon, position.lat, 20)
          close(rendered.x, x)
          close(rendered.y, y)
        }
      }
    }
  }
  proj.update({ lat: 30, lon: 20, tilt: 0, bearing: 0, range: 24000 }, 1400, 800, 0, 0, 0)
  assert.equal(proj.lens, 1)
  assert.equal(proj.seesSky, true)
  assert.ok(visibleCells(proj).every((cell) => cell.z < 5))
})

test("the first visible slope wins even when there is a second peak under the cursor", () => {
  const p = new Projection()
  p.update({ lat: 0, lon: 0, range: 4500, tilt: 48, bearing: 0 }, 1200, 820, 0, 0, 0)
  const pixel = { x: p.cx, y: p.cy }
  const ground = p.pick(pixel, 0)!
  const summit = p.pick(pixel, 4 * p.verticalScale)!
  assert.ok(summit.lat < -0.5)
  const point = p.pickTerrain(pixel, ({ lat }) =>
    Math.abs(lat - summit.lat) < 0.16 ? 4 : Math.abs(lat) < 0.5 ? 1 : 0,
  )!
  assert.ok(point)
  assert.ok(angular(point, summit) * R < 0.01)
  assert.ok(angular(point, ground) * R > 75)
  const flat = p.pickTerrain(pixel, () => 0)!
  assert.ok(angular(flat, ground) * R < 0.001)
  p.update({ lat: 12, lon: 179.9, range: 20, tilt: 74, bearing: 90 }, 1200, 820, 0, 0, 4)
  const closePoint = p.pickTerrain(pixel, () => 4 / p.verticalScale)!
  assert.ok(angular(closePoint, p.origin) * R < 0.01)
  p.update({ lat: 0, lon: 0, range: 4500, tilt: 81, bearing: 0 }, 1200, 820, 0, 0, 0)
  assert.equal(p.seesSky, true)
  assert.equal(
    p.pickTerrain({ x: 0, y: 0 }, () => 0),
    null,
  )
})

test("clipping keeps displaced ridges and their borders at every edge of an offset viewport", () => {
  const view = new Projection()
  for (const [w, h, dx, dy] of [
    [1360, 820, 128, 0],
    [390, 844, 0, -184],
  ]) {
    for (const place of panoramas) {
      view.update(panoramaPose(place, w / h), w, h, dx, dy, 0)
      const elevation = 8.86 * view.verticalScale
      for (const x of [1, w / 2, w - 1])
        for (const y of [1, h / 2, h - 1]) {
          const point = view.pick({ x, y }, elevation)
          if (!point) continue
          const [u, v, t] = unit(point.lon, point.lat)
          assert.ok(view.visibleDepth(u * R, v * R, t * R, elevation) !== undefined)
        }
      const [rx, ry, rz] = view.right
      const [a, b, c] = view.normal
      assert.equal(view.visibleDepth(R * (a + rx), R * (b + ry), R * (c + rz), 1), undefined)
    }
  }
})

function dem(w: number, sample: (x: number, y: number) => number) {
  const rgba = new Uint8ClampedArray(w * w * 4)
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x)
      rgba[i] = rgba[i + 1] = rgba[i + 2] = sample(x, y)
      rgba[i + 3] = 255
    }
  return { w, h: w, rgba }
}

test("the tile cache frees old maps by decoded size and keeps every visible ridge even over budget", () => {
  const cache = new Map<string, Surface>()
  const released: string[] = []
  function add(id: string, w: number) {
    const height = { bitmap: { width: 0, height: 0 }, data: dem(w, () => 0) } as Raster
    const color = { bitmap: { width: w, height: w } } as Raster
    cache.set(id, { id, color, height, remote: false })
  }
  const trim = (ids: string[], pixels: number, tiles = 8) =>
    trimTileCache(cache, new Set(ids), { tiles, pixels }, (t) => released.push(t.id))
  add("alpes", 12)
  add("ecuador", 18)
  add("fiordos", 5)
  add("pirineos", 12)
  // All four fit by count, but not by decoded size. Preserve the two
  // visible ones and the most recent offscreen tile that still fits.
  trim(["alpes", "pirineos"], 2 * (12 ** 2 + 5 ** 2 + 12 ** 2))
  assert.deepEqual(released, ["ecuador"])
  trim(["alpes", "pirineos"], 100)
  assert.deepEqual([...cache.keys()], ["alpes", "pirineos"])
  trim([], 4000, 1)
  assert.deepEqual([...cache.keys()], ["pirineos"])
  trim([], 100)
  assert.equal(cache.size, 0)
  assert.deepEqual(released, ["ecuador", "fiordos", "alpes", "pirineos"])
})

test("packed regional slopes distinguish a crest and valley without changing a single elevation sample", () => {
  const image = dem(20, (x, y) => 100 + 2 * x - y + (x === 6 && y === 8 ? 12 : x === 14 && y === 8 ? -12 : 0))
  const original = image.rgba.slice()
  const packed = reliefPixels(image)
  for (let i = 0; i < original.length; i += 4) assert.equal(packed[i], original[i])
  const at = (x: number, y: number, c: number) => packed[4 * (y * 20 + x) + c]
  assert.ok(at(9, 10, 1) > 128)
  assert.ok(at(9, 10, 2) < 128)
  assert.ok(at(6, 8, 3) > 128)
  assert.ok(at(14, 8, 3) < 128)
  const h = heightSample(image, 6.5 / 20, 8.5 / 20)
  close(h, 9 * (original[4 * (8 * 20 + 6)] / 255) ** 2)
  assert.ok(h > heightSample(image, 6.5 / 20, 8.5 / 20, 1))
  const snapshot = packed.slice()
  assert.deepEqual(reliefPixels(image), snapshot)
})

test("the adaptive grid reserves the highest density for rugged terrain and reduces it during interaction", () => {
  const ice = dem(468, () => 199)
  const hills = dem(468, (x) => (x > 154 ? 76 : 50))
  const range = dem(468, (x) => (x > 154 ? 216 : 42))
  const grid = (ultra = false, lowPower = false, moving = false) =>
    regionalGrid(range, 5, ultra, lowPower, moving)
  close(ruggedness(ice), 0)
  assert.ok(regionalGrid(hills, 5, false, true, false) < grid(false, true))
  assert.ok(regionalGrid(hills, 5, false, true, false) > regionalGrid(ice, 5, false, true, false))
  assert.ok(grid() > regionalGrid(ice, 5, false, false, false))
  assert.ok(grid() > grid(false, true))
  assert.ok(grid() > grid(false, false, true))
  assert.ok(grid(true) > grid())
  assert.ok(grid() > regionalGrid(range, 6, false, false, false))
})

test("projected features interpolate the same two triangles on both sides of the mesh diagonal", () => {
  const image = dem(8, (x, y) => (x < 4 ? (y < 4 ? 0 : 170) : y < 4 ? 85 : 255))
  const mesh = new RegionalMesh()
  const sample = (x: number, y: number) => mesh.elevation((12 + x) / 32, (7 + y) / 32)
  mesh.reset(0)
  mesh.add({ id: "5/12/7", x: 12, y: 7, z: 5, cap: 0 }, image, 1)
  close(sample(0.25, 0.25)!, 1.25)
  close(sample(0.75, 0.75)!, 5.75)
  close(sample(0.5, 0.5)!, 2.5)
  assert.equal(sample(-0.1, 0.5), undefined)
  mesh.reset(0)
  assert.equal(sample(0.25, 0.25), undefined)
  mesh.add({ id: "6/25/15", x: 25, y: 15, z: 6, cap: 0 }, image, 1)
  close(sample(0.5, 0.5)!, 2.25)
  assert.equal(sample(0.25, 0.25), undefined)
})

test("the mesh and overlaid features converge on the global field before the last regional tile disappears", () => {
  const mesh = new RegionalMesh()
  const regional = dem(8, () => 170)
  const world = dem(4, () => 85)
  for (const [range, expected] of [
    [4200, 4],
    [7900, 2.5],
    [globalRange, 1],
    [19000, 1],
  ]) {
    mesh.reset(0, world, overviewWeight(range))
    mesh.add({ x: 31, y: 2, z: 5, cap: 0, id: "5/31/2" }, regional, 4)
    close(mesh.elevation(31.87 / 32, 2.08 / 32)!, expected)
  }
  const view = new Projection()
  for (const lat of [-89, 89]) {
    view.update({ lat, lon: 179.9, range: globalRange, tilt: 38, bearing: 73 }, 2560, 1440, 0, 0, 0)
    const cells = visibleCells(view, false, true)
    assert.ok(cells.every((c) => c.z < 5))
    assert.ok(cells.some((c) => c.cap === Math.sign(lat)))
  }
})
