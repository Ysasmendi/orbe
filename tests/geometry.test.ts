import { test } from "node:test"
import assert from "node:assert/strict"
import {
  angular,
  arc,
  contains,
  decode,
  distanceToPath,
  framePaths,
  fromWorld,
  geographic,
  R,
  toWorld,
  unit,
  wrap,
} from "../src/geo.ts"
import type { Position } from "../src/geo.ts"
import { CameraRig, Projection, MIN_RANGE } from "../src/globe/camera.ts"
import { ancestor, tileId, visibleCells } from "../src/globe/quadtree.ts"
import { sourceCrop } from "../src/globe/tiles.ts"
import { coverWeights } from "../src/globe/cover.ts"

const close = (a: number, b: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`)
const nearby = (a: Position, b: Position, tolerance = 1e-6) => close(angular(a, b), 0, tolerance)

test("nearby searches consider the length of straight runs and the date line", () => {
  close(
    distanceToPath({ lon: -141, lat: 63.5 }, [
      [-141, 60],
      [-141, 69],
    ]),
    0,
  )
  close(
    distanceToPath({ lon: 180, lat: 44 }, [
      [178, 44],
      [-177, 44],
    ]),
    0,
  )
  assert.ok(
    distanceToPath({ lon: 0, lat: 44 }, [
      [178, 44],
      [-177, 44],
    ]) > 12000,
  )
  close(
    distanceToPath({ lon: 0, lat: 1 }, [
      [0, 0],
      [0, 0],
    ]),
    111.195,
    0.001,
  )
})

test("unit vectors, Mercator, and international date line", () => {
  for (const lat of [-85, -63.7, -23, 0, 12, 53.8, 84])
    for (const lon of [-180, -145, 0, 89.37, 179.87]) {
      const p = { lon, lat }
      nearby(geographic(...unit(lon, lat)), p)
      const { x, y } = toWorld(p)
      nearby(fromWorld(x, y), p)
    }
  assert.equal(wrap(540), -180)
  assert.equal(wrap(-181), 179)
  const frame = framePaths([
    [
      [179.8, 0],
      [-179.7, 0],
    ],
  ])
  assert.ok(frame.span > 50 && frame.span < 60)
  close(frame.lon, -179.95)
  const p = { lon: 177, lat: -14 }
  const q = { lon: -173, lat: -14 }
  const mid = arc(p, q, 0.5)
  close(mid.lon, -178)
  close(angular(p, mid), angular(mid, q))
  assert.ok(mid.lat < -14)
  assert.equal(
    contains(
      [
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ],
      0.5,
      0.5,
    ),
    true,
  )
  assert.throws(() => decode("a"), /Geometría incompleta/)
})

test("projection and picking remain reciprocal away from the screen centre", () => {
  const proj = new Projection()
  for (const [lon, lat, range, tilt, bearing, elevation] of [
    [18, 24, 23500, 0, 0, 0],
    [179.8, -3, 520, 30, -15, 2],
    [86.9, 27.98, 15, 73, -36, 8.85],
    [-24, 80.99, 825, 44, 55, 0],
    [-176, -89.9, 20, 25, 130, 1.3],
  ]) {
    const pose = { lon, lat, range, tilt, bearing }
    proj.update(pose, 1440, 900, 144, 74, elevation)
    const center = proj.project(lon, lat, elevation)
    close(center.x, 864)
    close(center.y, 524)
    assert.equal(center.visible, true)
    for (const dx of [-180, 0, 180])
      for (const dy of [-90, 0, 90]) {
        const x = proj.cx + dx,
          y = proj.cy + dy
        const hit = proj.pick({ x, y })!
        assert.ok(hit)
        const pixel = proj.project(hit.lon, hit.lat, elevation)
        assert.ok(pixel.visible)
        close(pixel.x, x, 1e-4)
        close(pixel.y, y, 1e-4)
      }
    const antipode = proj.project(wrap(lon + 180), -lat)
    assert.equal(antipode.visible, false)
    if (range > 20000) assert.equal(proj.pick({ x: 1, y: 1 }), null)
  }
})

test("zoom anchors, dragging, flight handoff, altitude guard and reset", () => {
  const rig = new CameraRig()
  rig.resize(1366, 768)
  rig.reducedMotion = true
  rig.tick(100, 16)
  const target = { x: 780, y: 410 }
  const initial = rig.projection.pick(target)!
  rig.zoomBy(0.65, target)
  rig.tick(120, 20)
  nearby(rig.projection.pick(target)!, initial, 1e-4)
  const end = { x: 794, y: 421 }
  rig.drag(14, 11, target, end)
  nearby(rig.projection.pick(end)!, initial, 1e-4)
  rig.sheet = true
  rig.fly({ lon: 179.9, lat: -17, span: 150 }, 57, 32)
  rig.tick(140, 20)
  close(rig.pose.lon, 179.9)
  assert.ok(rig.projection.cx > 1366 / 2)
  rig.zoomBy(0.0001)
  rig.tick(160, 20)
  assert.equal(rig.pose.range, MIN_RANGE)
  rig.sampleGround = () => 6.5
  rig.orbit(0, -990)
  assert.ok(Math.hypot(...rig.projection.eye) > R + 6.5)
  rig.reset()
  rig.tick(180, 20)
  assert.equal(rig.pose.range, rig.home)
  rig.reducedMotion = false
  rig.fly({ lon: -72, lat: -41, span: 240 })
  const flight = rig.flying!
  rig.tick(flight.start + flight.duration * 0.5, 16)
  assert.ok(rig.pose.lon > -72 && rig.pose.lon < 18)
  rig.cancel()
  assert.equal(rig.flying, undefined)
  rig.resize(360, 780)
  rig.tick(220, 20)
  assert.ok(rig.projection.cy < 390)
})

test("visible quadtree covers the globe and approaches, without parent/child duplicates", () => {
  const projection = new Projection()
  for (const [w, h, dx, dy] of [
    [1366, 768, 0, 0],
    [360, 800, 0, -135],
    [1024, 768, 178, 0],
  ]) {
    for (const [lon, lat, range, tilt, bearing, el] of [
      [0, 0, 24000, 0, 0, 0],
      [18, 24, 23500, 0, 0, 0],
      [18, 24, 23500, 81, -95, 0],
      [179.99, -23, 16000, 60, 170, 0],
      [-3, -88, 8000, 81, 35, 0],
      [-179.99, -53, 4700, 15, 122, 0],
      [86.92, 27.98, 75, 60, -8, 8.3],
      [0, 42.71, 500, 51, 13, 1.8],
      [17, 89.9, 4500, 10, 71, 0],
      [95, -88, 120, 54, 10, 2],
      [179.95, -22.3, 25, 43, -5, 0],
      [1, 1, 11, 80, 30, 0.1],
    ]) {
      projection.update({ lon, lat, range, tilt, bearing }, w, h, dx, dy, el)
      const cells = visibleCells(projection)
      const rendered = new Set(cells.map((c) => c.id))
      assert.equal(rendered.size, cells.length)
      assert.ok(cells.length < 230, `too many cells ${cells.length}`)
      for (const c of cells)
        if (!c.cap) for (let z = 2; z < c.z; z++) assert.ok(!rendered.has(ancestor(c, z)))
      for (let x = 0; x < w; x += 37)
        for (let y = 0; y < h; y += 33) {
          const p = projection.pick({ x, y })
          if (!p || angular(p, projection.origin) * R > range * 3.4) continue
          const world = toWorld(p)
          if (Math.abs(p.lat) > 85.05112878) {
            assert.ok(cells.some((c) => c.cap === Math.sign(p.lat)))
            continue
          }
          let count = 0
          for (let z = 2; z <= 13; z++) {
            if (rendered.has(tileId(Math.floor(world.x * 2 ** z), Math.floor(world.y * 2 ** z), z))) count++
          }
          assert.equal(
            count,
            1,
            `${w}×${h}, target ${lon},${lat}, range ${range} at ${x},${y} -> ${p.lon},${p.lat}`,
          )
        }
    }
  }
})

test("a child samples the right part of a coarser tile", () => {
  const c = { x: 6073, y: 3431, z: 13, cap: 0, id: "13/6073/3431" }
  assert.equal(ancestor(c, 11), "11/1518/857")
  assert.deepEqual(sourceCrop(c, 11), { x: 0.25, y: 0.75, scale: 0.25 })
  assert.deepEqual(sourceCrop(c, 13), { x: 0, y: 0, scale: 1 })
})

test("cover conversion neutralizes artificial surfaces and separates forests, rock, ice and water", () => {
  const rgb = [
    [250, 0, 0],
    [240, 150, 255],
    [255, 255, 76],
    [0, 100, 0],
    [180, 180, 180],
    [240, 240, 240],
    [0, 100, 200],
  ]
  const data = coverWeights({
    w: rgb.length,
    h: 1,
    rgba: new Uint8ClampedArray(rgb.flatMap((c) => [...c, 255])),
  })
  assert.deepEqual([...data.slice(0, 12)], [0, 0, 0, 128, 0, 0, 0, 128, 0, 0, 0, 160])
  assert.deepEqual([...data.slice(12)], [255, 0, 0, 128, 0, 255, 0, 128, 0, 0, 0, 255, 0, 0, 255, 128])
  const missing = coverWeights({ w: 1, h: 1, rgba: new Uint8ClampedArray([0, 0, 0, 0]) })
  assert.deepEqual([...missing], [0, 0, 0, 0])
})
test("nearby terrain stays detailed at the corners of a continent tile", () => {
  const view = new Projection()
  for (const [w, h] of [
    [1180, 760],
    [1440, 900],
    [390, 844],
    [820, 390],
  ]) {
    for (const origin of [
      { lat: 42.71, lon: 0.26 },
      fromWorld(0.5, 3 / 8),
      fromWorld(0.25, 0.5),
      fromWorld(0.99999, 0.625),
      fromWorld(0.001, 0.25),
    ]) {
      for (const range of [24, 47, 89]) {
        for (const bearing of [0, 90, 187, 267]) {
          view.update({ ...origin, range, tilt: 56, bearing }, w, h, 0, 0, 1.6)
          const { x, y } = toWorld(origin)
          const center = visibleCells(view).find(
            (c) => !c.cap && Math.floor(x * 2 ** c.z) === c.x && Math.floor(y * 2 ** c.z) === c.y,
          )
          assert.ok(center)
          const localWidth = (2 * Math.PI * R * Math.cos((origin.lat * Math.PI) / 180)) / 2 ** center.z
          const pixels = (localWidth * view.focal) / range
          assert.ok(center.z === 13 || pixels < 950, center.id + " projects to " + Math.floor(pixels) + "px")
        }
      }
    }
  }
})
