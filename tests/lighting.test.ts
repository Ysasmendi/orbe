import { test } from "node:test"
import assert from "node:assert/strict"
import { fromWorld, R, toWorld, unit } from "../src/geo.ts"
import type { Vector } from "../src/geo.ts"
import { ShadowField, pixelDensity, solarVector, sunBearing, vaporVolume } from "../src/globe/lighting.ts"
import type { Raster } from "../src/globe/tiles.ts"
import summits from "../src/globe/summits.json" with { type: "json" }
import { opticalUrl, nearbySummit, summitCrop } from "../src/globe/tiles.ts"
import { visibleCells } from "../src/globe/quadtree.ts"
import { Projection } from "../src/globe/camera.ts"

const close = (v: number, expected: number) => assert.ok(Math.abs(v - expected) < 1e-6, v + " != " + expected)
test("solar noon faces the central meridian and sunrise faces east", () => {
  for (const lon of [-179, -50, 0, 131, 179]) {
    const face = unit(lon, 0)
    for (const [hour, cosine] of [
      [6, 0],
      [12, 1],
      [18, 0],
      [0, -1],
    ]) {
      const sun = solarVector(lon, hour)
      close(
        face.reduce((sum, c, i) => sum + c * sun[i], 0),
        cosine,
      )
    }
    close(sunBearing({ lon, lat: 53 }, 6), 90)
    close(sunBearing({ lon, lat: -53 }, 18), -90)
  }
  assert.equal(
    opticalUrl("11/1025/543"),
    "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/11/543/1025.jpg",
  )
})

test("Ultra adds samples at close range and caps the pixel budget", () => {
  const p = new Projection()
  p.update({ lat: 30, lon: 73, tilt: 60, range: 32, bearing: 12 }, 1400, 850, 0, 0, 0)
  assert.ok(visibleCells(p, false, true).length > visibleCells(p).length)
  assert.ok(pixelDensity(1280, 720, 1, true) > pixelDensity(1280, 720, 1, false))
  assert.ok(3840 * 2160 * pixelDensity(3840, 2160, 2, true) ** 2 <= 12_000_001)
  assert.ok(new Set(vaporVolume(24)).size > 120)
})

test("the shared shadow texture spans the date line and occludes a trace from only one side", () => {
  const field = new ShadowField()
  const n = 2 ** 10
  const p = fromWorld(0, 0.5)
  function tile(x: number) {
    const rgba = new Uint8ClampedArray(256 * 256 * 4)
    for (let i = 0; i < 256 * 256; i++) {
      const m = x === n - 1 && i % 256 > 146 && i % 256 < 203 ? 5100 : 20
      rgba[i * 4] = 128 + Math.floor(m / 256)
      rgba[i * 4 + 1] = m % 256
    }
    const height = { data: { w: 256, h: 256, rgba } } as Raster
    return { height, z: 10, y: n / 2 }
  }
  const tiles = [tile(n - 1), tile(0)]
  const cells = [n - 1, 0].map((x) => ({ x, y: n / 2, z: 10, id: "10/" + x + "/512", cap: 0 }))
  assert.equal(field.rebuild(p, 128, cells, tiles), true)
  assert.equal(field.rebuild(p, 128, cells, tiles), false)
  const expected = field.pixels.slice()
  const outside = { ...cells[1], id: "10/80/512", x: 80 }
  assert.equal(field.rebuild(p, 128, [...cells, outside], [...tiles, tile(80)]), false)
  assert.equal(field.rebuild(p, 128, cells, [tiles[0], undefined]), true)
  assert.notDeepEqual(field.pixels, expected)
  assert.equal(field.rebuild(p, 128, cells, tiles), true)
  assert.deepEqual(field.pixels, expected)
  const [a, , s] = field.crop(cells[0]),
    [b] = field.crop(cells[1])
  close(a + s, b)
  const eye = (u: number) => {
    const place = fromWorld(u, 0.5 + 0.25 / n)
    return unit(place.lon, place.lat).map((d) => d * (R + 3)) as Vector
  }
  const point = fromWorld(0.25 / n, 0.5 + 0.25 / n)
  assert.equal(field.sight(eye(1 - 0.8 / n), 1)(point.lon, point.lat, 0.02), false)
  assert.equal(field.sight(eye(0.75 / n), 1)(point.lon, point.lat, 0.02), true)
  assert.equal(field.rebuild(p, 128, cells, [undefined, undefined]), false)
  assert.equal(field.span, 0)
})
test("local Copernicus scenes are requested up close and align across Mercator levels", () => {
  for (const summit of summits) {
    assert.equal(nearbySummit(summit, 24), summit)
    assert.equal(nearbySummit(summit, 500), undefined)
    assert.ok(summit.scenes.every((id) => /^S2[ABC]_\w{5}_202[345]\d{4}_\d_L2A$/.test(id)))
    const p = toWorld(summit)
    for (const z of [8, 10, 12, 14]) {
      const px = p.x * 2 ** z,
        py = p.y * 2 ** z
      const cell = { x: Math.floor(px), y: Math.floor(py), z, cap: 0, id: "" }
      const c = summitCrop(cell, summit)!
      close(c.x + (px - cell.x) * c.size, 0.5)
      close(c.y + (py - cell.y) * c.size, 0.5)
      assert.equal(summitCrop({ ...cell, x: 10 }, summit), undefined)
    }
  }
  assert.equal(nearbySummit({ lat: 0, lon: 0 }, 47), undefined)
})
