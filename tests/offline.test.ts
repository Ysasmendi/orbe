import assert from "node:assert/strict"
import test from "node:test"
import { areaTiles, packOf } from "../src/offline/packs.ts"
import type { FileList } from "../src/offline/packs.ts"

const files: FileList = Object.fromEntries(
  [
    "atlas/areas.json",
    "atlas/chronicles.json",
    "atlas/en/chronicles.json",
    "earth/globe.webp",
    "earth/globe-phone.webp",
    "earth/orbit.webp",
    "earth/guides/dem-7-1-1.webp",
    "music/orchestra.mp3",
    "music/samples.json",
    "music/la-primera-luz.mp3",
    "voices/grecia-1.mp3",
    "films/voice/es/el-techo-partido.mp3",
    "films/voice/en/el-techo-partido.mp3",
    "something-new/data.json",
  ].map((path) => [path, ["0", 1]]),
)
const pack = (path: string, phone = true, english = false) => packOf(path, { phone, english }, files)

test("each device downloads one language and one size of the planet", () => {
  assert.equal(pack("atlas/areas.json"), "world")
  assert.equal(pack("atlas/areas.json", true, true), "world")
  assert.equal(pack("atlas/chronicles.json"), "world")
  assert.equal(pack("atlas/chronicles.json", true, true), undefined)
  assert.equal(pack("atlas/en/chronicles.json"), undefined)
  assert.equal(pack("atlas/en/chronicles.json", true, true), "world")
  assert.equal(pack("earth/globe.webp"), undefined)
  assert.equal(pack("earth/globe.webp", false), "world")
  assert.equal(pack("earth/globe-phone.webp", false), undefined)
})

test("sound, close landscapes and new folders find their pack, and recordings stay out", () => {
  assert.equal(pack("earth/guides/dem-7-1-1.webp"), "close")
  assert.equal(pack("music/orchestra.mp3"), "sound")
  assert.equal(pack("music/samples.json"), "sound")
  assert.equal(pack("voices/grecia-1.mp3"), "sound")
  for (const english of [false, true]) {
    assert.equal(pack("films/voice/es/el-techo-partido.mp3", true, english), english ? undefined : "sound")
    assert.equal(pack("films/voice/en/el-techo-partido.mp3", true, english), english ? "sound" : undefined)
  }
  assert.equal(pack("music/la-primera-luz.mp3"), undefined)
  assert.equal(pack("something-new/data.json"), "world")
})

test("an area stays small, contains its centre and wraps around the date line", () => {
  for (const [lat, lon, radius] of [
    [42.6, 0.7, 15],
    [0, 179.99, 300],
    [-54.8, -68.3, 120],
    [84, 20, 300],
  ]) {
    const tiles = areaTiles({ lat, lon }, radius)
    assert.ok(tiles.length > 0 && tiles.length < 320, String(tiles.length))
    assert.equal(new Set(tiles.map((t) => [t.z, t.x, t.y].join("/"))).size, tiles.length)
    for (const { z, x, y } of tiles) assert.ok(x >= 0 && x < 2 ** z && y >= 0 && y < 2 ** z)
    const columns = new Set(tiles.filter((t) => t.z === 7).map((t) => t.x))
    assert.ok(columns.has(Math.floor(((lon + 180) / 360) * 128)))
  }
})
