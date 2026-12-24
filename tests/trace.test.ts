import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { countryAt, unpack, unpackAreas } from "../src/atlas.ts"
import type { Point } from "../src/geo.ts"
import { Tracer } from "../src/globe/tracer.ts"
import {
  challenges,
  closeness,
  compare,
  criterion,
  daily,
  exchange,
  nameSpots,
  readTrace,
  routeOf,
  sides,
  span,
  terrain,
  writeTrace,
} from "../src/trace.ts"

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../public/atlas/${name}.json`, import.meta.url), "utf8"))
const atlas = unpack(read("countries"), read("borders"), read("landscapes"))
const areas = unpackAreas(read("areas"))
const route = (pair: string) => routeOf(atlas.borders[pair])!
const flat = () => 0
const ends = (pair: string): Point[] => [route(pair).points[0], route(pair).points.at(-1)!]

test("a border can be drawn only when it joins two separate ends", () => {
  for (const pair of ["LSO-ZAF", "ITA-VAT", "ITA-SMR", "BRA-BRI", "BWA-ZMB"])
    assert.equal(routeOf(atlas.borders[pair]), undefined, pair)
  for (const { pair } of challenges) assert.ok(route(pair), pair)
  const count = Object.values(atlas.borders).filter(routeOf).length
  assert.ok(count > 300, String(count))
})

test("the Pyrenees run from sea to sea across Andorra, without the enclave of Llívia", () => {
  const { points, km, partial } = route("ESP-FRA")
  assert.ok(points[0][0] < -1.7 && points.at(-1)![0] > 3.1)
  assert.ok(km > 640 && km < 690)
  assert.ok(partial)
  assert.ok(!points.some(([lon, lat]) => lon > 1.94 && lon < 2.02 && lat > 42.45))
})

test("the real line matches itself and moves no land", () => {
  for (const pair of ["ESP-FRA", "GMB-SEN", "CHN-NPL", "NOR-SWE"]) {
    const r = route(pair)
    const line = readTrace(r, writeTrace(r, r.points))!
    assert.ok(closeness(r, line).share > 0.99, pair)
    const moved = exchange(r, line, areas).reduce((sum, g) => sum + g.km2, 0)
    assert.ok(moved < r.km * r.gap * 0.012, pair + " " + moved)
  }
})

test("land goes to the country whose side grows", () => {
  const r = route("EGY-SDN")
  assert.deepEqual(sides(r, areas), { left: "EGY", right: "SDN" })
  // One degree of latitude to the south along a stretch of the 22nd parallel.
  const shifted = (d: number): Point[] => [
    r.points[0],
    [26, r.points[0][1]],
    [26, 22 + d],
    [30, 22 + d],
    [30, 22],
    r.points.at(-1)!,
  ]
  const south = exchange(r, shifted(-1), areas)
  const north = exchange(r, shifted(1), areas)
  const degree = 111.2 ** 2 * 4
  assert.equal(south[0].code, "EGY")
  assert.ok(Math.abs(south[0].km2 / (degree * Math.cos(0.375)) - 1) < 0.03, String(south[0].km2))
  assert.ok(Math.abs(north[1].km2 / (degree * Math.cos(0.393)) - 1) < 0.03, String(north[1].km2))
  assert.ok(south[1].km2 < 500 && north[0].km2 < 500)
})

test("the sea and third countries are never handed over", () => {
  const r = route("ESP-FRA")
  const [a, b] = ends("ESP-FRA")
  // A detour far out into the Gulf of Lion and back.
  const wide = exchange(r, [a, [1.5, 42.75], [3, 42.45], [5, 42.4], [5, 42.3], b], areas)
  for (const { code, strips } of wide) {
    const owner = code === "ESP" ? "FRA" : "ESP"
    for (const { lat, from, to } of strips.filter((_, i) => i % 40 === 0))
      if (to - from > 0.02) assert.equal(countryAt(areas, { lat, lon: (from + to) / 2 }), owner)
  }
})

test("links survive a round trip and reject damaged drawings", () => {
  for (const { pair } of challenges) {
    const r = route(pair)
    const text = writeTrace(r, r.points)
    assert.match(text, /^[\w-]+$/)
    assert.ok(text.length < 700, pair + " " + text.length)
    const line = readTrace(r, text)!
    assert.equal(line[0], r.points[0])
    assert.equal(line.at(-1), r.points.at(-1))
    assert.equal(writeTrace(r, line), text, pair)
  }
  const r = route("ESP-FRA")
  assert.deepEqual(readTrace(r, "-"), ends("ESP-FRA"))
  for (const text of ["", "A", "$$$$", "99999999999999", "ggggggggAA", "A".repeat(4000)])
    assert.equal(readTrace(r, text), undefined, text.slice(0, 20))
})

test("the ground beside a line reveals ridges, valleys and rulers", () => {
  const line: Point[] = Array.from({ length: 60 }, (_, i) => [i / 10, Math.sin(i / 4) * 0.4])
  const crest = (p: { lon: number; lat: number }) => 3 - Math.abs(p.lat - Math.sin(p.lon * 2.5) * 0.4) * 5
  assert.equal(criterion(terrain(line, crest)), "crest")
  assert.equal(criterion(terrain(line, (p) => 6 - crest(p))), "valley")
  assert.equal(criterion(terrain(line, flat)), "mixed")
  assert.equal(criterion(terrain([line[0], [6, 0]], flat)), "straight")
})

test("names stand inside their own country", () => {
  for (const { pair } of challenges)
    for (const { code, place } of nameSpots(route(pair), areas))
      assert.equal(
        countryAt(
          areas.filter((a) => a.code === code),
          place,
        ),
        code,
      )
})

test("everyone gets the same border on the same day and a new one tomorrow", () => {
  const days = Array.from({ length: 60 }, (_, i) => daily(atlas, new Date(2026, 11, 1 + i, 23)).pair)
  assert.equal(new Set(days).size, days.length)
  assert.equal(daily(atlas, new Date(2026, 11, 1, 1)).pair, days[0])
})

test("strokes can start from either end, be undone and be compared", () => {
  const r = route("ESP-FRA")
  const tracer = new Tracer(r)
  tracer.startFrom(true)
  tracer.begin({ lon: 2, lat: 42.4 })
  tracer.extend({ lon: 1, lat: 42.7 })
  tracer.begin({ lon: 0, lat: 42.8 })
  assert.equal(tracer.snapshot().strokes, 2)
  tracer.undo()
  assert.deepEqual(tracer.tip, [1, 42.7])
  tracer.compare(atlas, areas, flat, false)
  assert.equal(tracer.snapshot().result, undefined, "the line does not reach the other end")
  tracer.finish()
  assert.ok(tracer.snapshot().closed)
  tracer.compare(atlas, areas, flat, false)
  const { result } = tracer.snapshot()
  assert.ok(result && result.share > 0 && result.share < 1)
  assert.ok(span(result.line[0], r.points[0]) < 0.001, "stored from the first end")
  const copy = compare(r, readTrace(r, tracer.link().split("/")[2])!, atlas, areas, flat)
  assert.equal(copy.share, result.share)
  assert.equal(tracer.progress(), 1)
})
