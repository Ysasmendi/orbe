import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { countryAt, unpack } from "../src/atlas.ts"
import { groupKeys, planetLink, unpackFaults, unpackTime, epochs, closestEpoch } from "../src/layers.ts"
import type { Discovery } from "../src/layers.ts"
import type { RecordEntry } from "../src/records.ts"
import { chronicleSearch } from "../src/chronicleSearch.ts"
import { linkOf, fromLink } from "../src/explore.ts"
import { CameraRig } from "../src/globe/camera.ts"
import { Course, Expedition } from "../src/globe/flight.ts"
import { angular, R, wrap } from "../src/geo.ts"

const read = (name: string) => JSON.parse(readFileSync("public/" + name + ".json", "utf8"))
const atlas = unpack(read("atlas/countries"), read("atlas/borders"), read("atlas/landscapes"))
const profiles = read("atlas/profiles") as Record<string, number[][]>
const records = read("atlas/chronicles") as Record<string, RecordEntry>

test("each mapped border has its own chronological record, further reading and profile", () => {
  for (const recordsByPair of [profiles, records])
    assert.deepEqual(Object.keys(recordsByPair).sort(), Object.keys(atlas.borders).sort())
  for (const [pair, border] of Object.entries(atlas.borders)) {
    const book = records[pair]
    assert.ok(book.events.length >= 3, pair)
    assert.ok(book.reference?.startsWith("https://") || border.study, pair)
    for (const [when, [title, url]] of Object.entries(book.documents ?? {})) {
      assert.ok(
        book.events.some(([year]) => year === when),
        pair,
      )
      assert.ok(title.trim() && new URL(url).protocol === "https:", pair)
    }
    let previous = 0
    for (const [label, body] of book.events) {
      const year = parseInt(label)
      assert.ok(year > previous && year <= 2026 && body.length >= 50, pair)
      previous = year
    }
    assert.equal(profiles[pair].length, border.sections.length, pair)
    for (const samples of profiles[pair]) {
      assert.ok(samples.length >= 2)
      assert.ok(samples.every((h) => Number.isFinite(h) && h >= -500 && h < 9000))
    }
  }
})

test("all flight paths include every segment exactly once, omitting gaps and following each profile in order", () => {
  for (const border of Object.values(atlas.borders)) {
    const trip = new Course(border)
    const heights = profiles[border.pair]
    const indexes = trip.legs.map((l) => l.segment.index)
    assert.equal(indexes.length, border.sections.length)
    assert.equal(new Set(indexes).size, border.sections.length)
    assert.ok(trip.length > 0)
    assert.ok(Math.abs(trip.length - border.sections.reduce((km, s) => km + s.km, 0)) < 0.001)
    for (const s of trip.stretches) {
      const start = trip.at(s.from, s),
        end = trip.at(s.to, s)
      assert.equal(start.leg, s.legs[0])
      assert.equal(end.leg, s.legs.at(-1))
      let last
      for (const leg of s.legs) {
        const { segment, reverse } = leg
        const first = trip.at(leg.from, s)
        const exit = trip.at(leg.to - Math.min(0.0000001, segment.km * 0.00001), s)
        assert.equal(first.leg, leg)
        assert.equal(exit.leg, leg)
        if (last) assert.ok(angular(last, first) * R < 0.036, border.pair)
        last = exit
        const [x, y] = segment.points.at(reverse ? -1 : 0)!
        assert.ok(Math.abs(wrap(first.lon - x)) < 0.00001 && Math.abs(first.lat - y) < 0.00001)
        assert.equal(trip.elevation(leg.from, heights), heights[segment.index].at(reverse ? -1 : 0))
        const camera = trip.camera((leg.from + leg.to) / 2, 1, 1, true)
        assert.ok(Object.values(camera).every(Number.isFinite))
      }
    }
  }
})

test("historical stops snap to a mapped section and still land there after sharing", () => {
  let total = 0
  for (const [k, v] of Object.entries(records)) {
    assert.ok(v.places && Object.keys(v.places).length > 0, k)
    const course = new Course(atlas.borders[k])
    for (const [when, place] of Object.entries(v.places)) {
      assert.ok(v.events.some((e) => e[0] === when))
      const point = course.at(Number(course.nearest(place).toFixed(3)))
      assert.ok(angular(point, place) * R < 5, place.name)
      total++
    }
  }
  assert.ok(total >= Object.keys(atlas.borders).length)
})

test("a paused expedition can reverse, change altitude, resume and stop at either end", () => {
  const rig = new CameraRig()
  rig.reducedMotion = true
  rig.resize(1400, 850)
  const flight = new Expedition(atlas.borders["ESP-FRA"], rig, true, undefined, false)
  const tick = () => {
    rig.tick(performance.now(), 16)
    flight.tick(100)
  }
  tick()
  assert.equal(flight.distance, 0)
  flight.toggle()
  tick()
  assert.ok(flight.distance > 0)
  flight.interrupt()
  const at = flight.distance
  tick()
  assert.equal(flight.distance, at)
  flight.reverse()
  flight.altitude()
  flight.toggle()
  flight.speed(8)
  for (let i = 0; i < 5; i++) tick()
  assert.equal(flight.distance, 0)
  assert.equal(flight.playing, false)
  flight.seek(Infinity)
  assert.equal(flight.distance, flight.course.length)
  flight.reverse()
  flight.seek(flight.course.length - 0.0005)
  flight.toggle()
  tick()
  assert.equal(flight.distance, flight.course.length)
  assert.equal(flight.playing, false)
  flight.restore(52.8133, "-1,2,4")
  assert.equal(flight.link(), "#vuelo/ESP-FRA/52.813/-1,2,4")
  const restored = new Expedition(atlas.borders["ESP-FRA"], rig, true)
  const [, , km, controls] = flight.link().split("/")
  restored.restore(Number(km), controls)
  assert.equal(restored.playing, false)
  assert.equal(restored.link(), flight.link())
  restored.restore(-350, "4,10,88")
  assert.equal(restored.link(), "#vuelo/ESP-FRA/0.000/-1,2,4")
})

test("the thematic catalogue has stable deep links, coordinates and references", () => {
  const ids = new Set<string>()
  for (const key of groupKeys) {
    const data: Discovery[] = key === "fault" ? unpackFaults(read("layers/faults")) : read("layers/" + key)
    assert.ok(data.length >= 20)
    for (const item of data) {
      assert.ok(item.title.trim().length && item.badge.trim().length)
      assert.match(item.url, /^https:\/\//)
      assert.ok(Math.abs(item.lon) <= 180 && Math.abs(item.lat) <= 90 && item.span > 0, item.id)
      assert.equal(item.group, key)
      const link = planetLink(item)
      assert.match(link, /^#capa\/[a-z]+\/[a-zA-Z0-9_-]+$/)
      assert.ok(!ids.has(link), link)
      ids.add(link)
      if (key === "fault") assert.ok(item.trace && item.trace.length > 0 && item.trace.points.length >= 2)
    }
  }
})

test("every timeline stop has valid geography and can distinguish successive countries at one location", () => {
  for (const e of epochs) {
    if (!e.year) continue
    assert.equal(closestEpoch(e.year), e)
    const t = unpackTime(e.year, read("layers/time-" + e.year))
    assert.ok(t.borders.length > 30 && t.areas.length > 30)
    assert.ok(t.borders.every((b) => b.points.length > 1 && b.length > 0))
    const vienna = countryAt(t.areas, { lat: 48.2, lon: 16.37 })
    if (e.year === 1914) assert.equal(vienna, "Austria-Hungría")
    if (e.year === 1919) assert.equal(vienna, "Austria")
  }
  assert.equal(closestEpoch(1453)?.year, 1492)
  assert.equal(closestEpoch(-480)?.year, -500)
  assert.equal(closestEpoch(-330)?.year, -323)
  assert.equal(closestEpoch(-501), undefined)
  assert.equal(closestEpoch(0), undefined)
})
test("historical search resolves dates, unaccented names and events with reversible URLs", () => {
  const find = chronicleSearch(atlas, records)
  const target = { kind: "border", id: "ESP-FRA", event: 1660 } as const
  assert.deepEqual(find("llivia 1660")[0]?.target, target)
  assert.deepEqual(find("Llívia")[0]?.target, target)
  const peace = find("Paz de los Pirineos")
  assert.deepEqual(peace[0]?.target, { ...target, event: 1659 })
  assert.ok(peace.some((r) => r.target.id === "BEL-FRA"))
  assert.ok(peace.some((r) => r.target.id === "FRA-LUX"))
  assert.equal(find("frontera entre españa y francia").length, 0)
  assert.equal(find("de").length, 0)
  for (const [pair, { events }] of Object.entries(records)) {
    for (const [date] of events) {
      const link = { ...target, id: pair, event: parseInt(date, 10) }
      assert.deepEqual(fromLink(linkOf(link), atlas), link)
    }
  }
})
