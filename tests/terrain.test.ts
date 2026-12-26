import { test } from "node:test"
import assert from "node:assert/strict"
import { skirtEdges, tileId } from "../src/globe/quadtree.ts"
import type { Pixels } from "../src/globe/tiles.ts"
import { terrainElevation, terrainPixels, updateTerrainEdges } from "../src/globe/terrain.ts"
import { preparePixels } from "../src/globe/preparePixels.ts"
import { coverWeights } from "../src/globe/cover.ts"

const size = 6
const tile = (height: (x: number, y: number) => number): Pixels => {
  const rgba = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const z = height(x, y) + 32768
      rgba.set([z >> 8, z & 255, Math.round((z % 1) * 256), 255], (y * size + x) * 4)
    }
  return { w: size, h: size, rgba }
}
const ramp = (x: number, y: number) => 8704 + 5 * (x - size) + 3 * (y - size)
const near = (x: number, y: number) =>
  Array.from({ length: 9 }, (_, i) =>
    tile((u, v) => ramp(u + size * (x + (i % 3) - 1), v + size * (y + Math.floor(i / 3) - 1))),
  )
const block = (x: number, y: number) => {
  const samples = near(x, y)
  const data = terrainPixels(samples[4], 2 ** 16 + y, 17, samples)
  return (u: number, v: number) => {
    const start = ((v + 1) * (size + 2) + u + 1) * 4
    return Array.from(data.subarray(start, start + 4))
  }
}

test("adjoining DEM tiles have identical height and slope pairs across all four edges and corners", () => {
  const northWest = block(0, 0),
    northEast = block(1, 0),
    southWest = block(0, 1),
    southEast = block(1, 1)
  for (let a = -1; a <= size; a++)
    for (const b of [-1, 0]) {
      assert.deepEqual(northWest(size + b, a), northEast(b, a))
      assert.deepEqual(northWest(a, size + b), southWest(a, b))
      assert.deepEqual(northEast(a, size + b), southEast(a, b))
      assert.deepEqual(southWest(size + b, a), southEast(b, a))
    }
  const [hi, lo, dx, dy] = northWest(size, size)
  assert.equal(hi * 256 + lo - 32768, 8704)
  assert.ok(dx > dy && dy > 128)
})

test("updating the same packed buffer survives every arrival and eviction of its eight neighbours", () => {
  const neighbours = near(0, 0)
  const centre = neighbours[4]
  const source = centre.rgba.slice()
  const zoom = 17,
    row = 2 ** 16
  const pixels = preparePixels(centre, { row, zoom }).packed!
  for (let mask = 255; mask >= 0; mask--) {
    const around = neighbours.map((tile, i) =>
      i === 4 || mask & (1 << (i < 4 ? i : i - 1)) ? tile : undefined,
    )
    updateTerrainEdges(pixels, centre, row, zoom, around)
    assert.deepEqual(pixels, terrainPixels(centre, row, zoom, around))
  }
  assert.deepEqual(centre.rgba, source)
  const land = { w: 1, h: 1, rgba: new Uint8ClampedArray([0, 100, 200, 255]) }
  assert.deepEqual(preparePixels(land, "cover").packed, coverWeights(land))
  assert.deepEqual([...land.rgba], [0, 100, 200, 255])
})

test("elevation interpolates decoded metres across the byte boundary, even at a junction of four tiles", () => {
  const rampTile = tile((x) => (x < 3 ? 8703.5 : 8704.5))
  assert.equal(terrainElevation(rampTile, 0.5, 0.5), 8.704)
  // Missing neighbours replicate the outermost available pixel.
  assert.ok(Math.abs(terrainElevation(rampTile, 0, 0) - 8.7035) < 1e-10)
  const packed = terrainPixels(rampTile, 33, 7, [])
  assert.equal(packed.length, (size + 2) ** 2 * 4)
  assert.deepEqual(packed.slice(0, 4), packed.slice((size + 3) * 4, (size + 4) * 4))
  for (const x of [0, 1])
    for (const y of [0, 1]) {
      const around = near(x, y)
      assert.ok(Math.abs(terrainElevation(around[4], 1 - x, 1 - y, around) - 8.7) < 1e-9)
    }
  assert.equal(
    terrainElevation(
      tile(() => -200),
      0.3,
      0.7,
    ),
    0,
  )
})

test("skirts hide gaps at changes of terrain resolution but stay off matched edges, including at the date line", () => {
  const cell = { x: 0, y: 2, z: 3, id: tileId(0, 2, 3), cap: 0 }
  const tiles = new Map<string, { level: number; fade: number[] }>()
  assert.deepEqual(skirtEdges(cell, tiles), [1, 1, 1, 1])
  for (const [x, y] of [
    [0, 2],
    [7, 2],
    [1, 2],
    [0, 1],
    [0, 3],
  ])
    tiles.set(tileId(x, y, 3), { level: 3, fade: [0, 0, 0, 0] })
  assert.deepEqual(skirtEdges(cell, tiles), [0, 0, 0, 0])
  tiles.get(tileId(7, 2, 3))!.level = 2
  tiles.get(tileId(0, 1, 3))!.fade[1] = 1
  assert.deepEqual(skirtEdges(cell, tiles), [1, 0, 1, 0])
  tiles.get(tileId(1, 2, 3))!.fade[2] = 1
  tiles.delete(tileId(0, 3, 3))
  assert.deepEqual(skirtEdges(cell, tiles), [1, 1, 1, 1])
})
