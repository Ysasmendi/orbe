import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { countryAt } from "../src/atlas.ts"
import { type Epoch, closestEpoch, epochById, epochs, mapId, usEpochs, yearLabel } from "../src/epochs.ts"
import { angular, R } from "../src/geo.ts"
import { CameraRig } from "../src/globe/camera.ts"
import { snapshot, unpackTime } from "../src/layers.ts"
import {
  overview,
  readScene,
  relatedStory,
  searchHistory,
  stories,
  tracks,
  visibleTracks,
  stopFrame,
} from "../src/stories/index.ts"
import { thirteen } from "../src/stories/america.ts"
import { period, storyLink } from "../src/stories/model.ts"
import { references } from "../src/stories/sources.ts"
import art from "../src/stories/art.json" with { type: "json" }

const raw = (id: string): Parameters<typeof unpackTime>[1] =>
  JSON.parse(readFileSync("public/layers/time-" + id + ".json", "utf8"))
const lookup = (id: string, lat: number, lon: number) => {
  const { areas } = unpackTime(epochById.get(id)!.year, raw(id))
  return countryAt(areas, { lat, lon })
}

test("civil years, map identifiers and independent historical series", () => {
  assert.equal(epochs[0].year, -500)
  assert.equal(epochs.at(-1)?.year, 0)
  assert.equal(yearLabel(-500), "500 a. C.")
  assert.equal(yearLabel(-1), "1 a. C.")
  assert.equal(yearLabel(1), "1 d. C.")
  assert.equal(yearLabel(800), "800 d. C.")
  assert.equal(yearLabel(0), "Hoy")
  assert.equal(closestEpoch(0), undefined)
  assert.equal(closestEpoch(-501), undefined)
  assert.equal(closestEpoch(-490)?.year, -500)
  assert.equal(closestEpoch(-332)?.year, -323)
  assert.equal(closestEpoch(50)?.year, -1)
  assert.equal(closestEpoch(51)?.year, 100)
  assert.equal(closestEpoch(1783)?.regional, undefined)
  assert.equal(epochById.get("eeuu-1783")?.regional, true)
  assert.equal(epochById.get("hoy"), epochs.at(-1))
  assert.equal(epochById.has("0"), false)
  assert.equal(epochById.size, epochs.length + usEpochs.length)
  assert.equal(epochs.length, 46)
  assert.equal(usEpochs.length, 15)
  for (const series of [epochs.slice(0, -1), usEpochs]) {
    let previous = -Infinity
    for (const date of series) {
      assert.ok(date.year > previous && date.year !== 0)
      assert.ok(date.name && date.story.length > 60)
      assert.equal(epochById.get(mapId(date)), date)
      previous = date.year
    }
  }
})

test("sample locations reflect the dated maps, including a change of government in Bengal", () => {
  assert.equal(lookup("-500", 37.98, 23.72), "Polis griegas")
  assert.equal(lookup("-500", 37.52, 27.28), "Imperio persa aqueménida")
  assert.equal(lookup("-323", 36.57, 43.35), "Imperio de Alejandro Magno")
  assert.equal(lookup("-1", 41.9, 12.5), "Imperio romano")
  assert.equal(lookup("500", 50.7, -3.4), "Britania posromana")
  assert.equal(lookup("800", 50.78, 6.08), "Imperio carolingio")
  assert.equal(lookup("1492", 40.4, -3.7), "Corona de Castilla")
  assert.equal(lookup("1530", 50.1, 8.7), "Sacro Imperio Romano Germánico")
  assert.equal(lookup("1600", 45.46, 9.19), "Milán")
  assert.equal(lookup("1650", 50.8, 4.35), "Países Bajos españoles y Luxemburgo")
  assert.equal(lookup("1715", 50.8, 4.35), "Países Bajos austríacos")
  assert.equal(lookup("1783", 22.58, 88.36), "Bengala · Compañía de las Indias Orientales")
  assert.equal(lookup("1815", 22.58, 88.36), "Compañía Británica de las Indias Orientales")
  assert.equal(lookup("1871", 22.58, 88.36), "Raj británico")
})

test("the thirteen state selectors land within the matching polygons from the Newberry series", () => {
  const { areas } = unpackTime(1783, raw("eeuu-1783"))
  assert.equal(new Set(thirteen.map((row) => row[0])).size, 13)
  for (const [name, lat, lon, span] of thirteen) {
    assert.equal(countryAt(areas, { lat, lon }), name, name)
    assert.ok(span > 150)
  }
  assert.equal(lookup("1783", 39.95, -75.16), "Estados Unidos")
  assert.equal(lookup("eeuu-1783", 39.95, -75.16), "Pensilvania")
  assert.equal(lookup("eeuu-1783", 44.3, -72.6), "República de Vermont")
  assert.equal(lookup("eeuu-1848", 34, -118), "Cesión mexicana")
  for (const date of usEpochs) {
    const t = unpackTime(date.year, raw(mapId(date)))
    assert.ok(t.borders.length >= 10 && t.areas.length >= 13)
    assert.ok(t.borders.every((b) => b.points.length > 1 && b.length > 0))
  }
})

test("scrubbing can cancel and reopen a year while keeping the two 1783 maps separate", async (t) => {
  const requested: string[] = []
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    const id = url.slice("./layers/time-".length, -5)
    if (!requested.length) assert.ok(options.signal)
    requested.push(id)
    return new Response(JSON.stringify(raw(id)))
  })
  const request = new AbortController()
  const world = epochById.get("1783")!
  const states = epochById.get("eeuu-1783")!
  const pending = snapshot(world, request.signal)
  request.abort()
  await assert.rejects(pending, { name: "AbortError" })
  const first = await snapshot(states)
  const second = await snapshot(world)
  assert.equal(first.regional, true)
  assert.equal(second.regional, undefined)
  assert.equal(await snapshot(states), first)
  assert.equal(await snapshot(world), second)
  assert.deepEqual(requested, ["1783", "eeuu-1783", "1783"])
})

test("every stop round-trips, cites a reading and highlights areas present in its own snapshot", () => {
  const areas = new Map<Epoch, Set<string>>()
  const links = new Set<string>(),
    sources = new Set<string>()
  let connected = 0
  for (const book of stories) {
    assert.equal(readScene(book.id)?.book, book)
    assert.equal(readScene(book.id)?.index, 0)
    assert.equal(readScene(book.id, "no-existe"), undefined)
    assert.ok(period(book).includes("–"))
    let previous = -Infinity
    for (const [index, s] of book.stops.entries()) {
      const scene = { book, index }
      const link = storyLink(scene)
      assert.match(link, /^#relato\/[a-z0-9-]+\/[a-z0-9-]+$/)
      assert.ok(!links.has(link))
      links.add(link)
      const [, id, place] = link.split("/")
      assert.deepEqual(readScene(id, place), scene)
      const cross = relatedStory(scene)
      if (cross) {
        assert.notEqual(cross.book, book)
        assert.deepEqual(relatedStory(cross), scene)
        connected++
      }
      assert.equal(epochById.get(mapId(s.map)), s.map)
      assert.ok(s.year >= previous && s.year !== 0 && Number.isInteger(s.year))
      previous = s.year
      assert.ok(s.date.includes(String(Math.abs(s.year))), link)
      assert.ok(s.text.length > 140 && s.title && s.place, link)
      assert.ok(s.span > 0 && Math.abs(s.lon) <= 180 && Math.abs(s.lat) < 90)
      for (const ref of [s.reference, s.document])
        if (ref) {
          sources.add(ref)
          const [title, url] = references[ref]
          assert.ok(title.trim())
          assert.equal(new URL(url).protocol, "https:")
        }
      if (s.focus) {
        if (!areas.has(s.map)) areas.set(s.map, new Set(Object.keys(raw(mapId(s.map)).areas)))
        assert.ok(s.focus.caption && s.focus.areas.length)
        for (const area of s.focus.areas) assert.ok(areas.get(s.map)!.has(area), link + " · " + area)
      }
    }
  }
  assert.equal(readScene("no-existe"), undefined)
  assert.equal(stories.length, 10)
  assert.equal(links.size, 100)
  assert.equal(connected, 36)
  assert.deepEqual([...sources].sort(), Object.keys(references).sort())
  assert.equal(readScene("alejandro-magno", "gaugamela")?.book.stops[5].year, -331)
  assert.equal(readScene("alejandro-magno", "gaugamela")?.book.stops[5].map.year, -323)
})

test("dates, people and journeys are searchable independently of accents and punctuation", () => {
  for (const [q, link] of [
    ["500 a. C.", "#tiempo/-500"],
    ["500AC", "#tiempo/-500"],
    ["-500", "#tiempo/-500"],
    ["500 d.C.", "#tiempo/500"],
    ["Alejandro Magno", "#relato/alejandro-magno/pela"],
    ["Atenas", "#relato/grecia/atenas"],
    ["Carlomagno", "#relato/carlomagno/noyon"],
    ["Guanahani", "#relato/colon/guanahani"],
    ["Carlos V", "#relato/espana-imperial/francfort"],
    ["Camino español", "#relato/espana-imperial/milan"],
    ["13 colonias", "#relato/trece-colonias/jamestown"],
    ["East India Company", "#relato/east-india-company/londres"],
    ["O'Sullivan", "#relato/destino-manifiesto/osullivan"],
  ])
    assert.equal(searchHistory(q)[0]?.id, link, q)
  assert.deepEqual(searchHistory("0 a.C."), [])
  assert.deepEqual(
    searchHistory("1783")
      .slice(0, 2)
      .map((r) => r.id),
    ["#tiempo/1783", "#tiempo/eeuu-1783"],
  )
})
test("events spanning two calendar years can be found from either one, including BCE", () => {
  for (const [from, to, target] of [
    ["478 a. C.", "477 a. C.", "grecia/delos"],
    ["1555", "1556", "espana-imperial/bruselas"],
    ["1713", "1714", "espana-imperial/utrecht"],
    ["1838", "1839", "destino-manifiesto/lagrimas"],
  ]) {
    for (const input of [from, to]) {
      assert.ok(
        searchHistory(input).some((item) => item.id === "#relato/" + target),
        input,
      )
    }
  }
  assert.equal(period(readScene("espana-imperial")!.book), "1516–1714")
  for (const book of stories)
    for (const [index, stop] of book.stops.entries()) {
      const link = storyLink({ book, index })
      for (let year = stop.year; year <= (stop.through ?? stop.year); year++) {
        assert.ok(
          searchHistory(yearLabel(year)).some((row) => row.id === link),
          link,
        )
      }
    }
})
test("illustrations match their original source, attribution and recorded digest", () => {
  const files = JSON.parse(readFileSync("public/stories/sources.json", "utf8"))
  for (const book of stories) {
    const file = files[book.id]
    const credit = art[book.id as keyof typeof art]
    assert.equal(new URL(file.url).hostname, "upload.wikimedia.org")
    assert.equal(new URL(credit.url).hostname, "commons.wikimedia.org")
    assert.ok(credit.title && credit.author)
    assert.equal(
      createHash("sha256")
        .update(readFileSync("public/stories/" + book.id + ".jpg"))
        .digest("hex"),
      file.sha256,
    )
  }
})

test("routes follow short geodesic segments, cross the antimeridian and only show the Spanish Road in context", () => {
  for (const book of stories) {
    for (const { line, end } of tracks(book)) {
      const s = book.stops[end]
      const origin = s.journey ? s : book.stops[end - 1]
      assert.deepEqual(line[0], [origin.lon, origin.lat])
      const [x, y] = s.journey?.at(-1) ?? [s.lon, s.lat]
      const [lon, lat] = line.at(-1)!
      assert.ok(angular({ lon, lat }, { lon: x, lat: y }) * R < 0.001)
      for (let i = 1; i < line.length; i++) {
        const [u, v] = line[i - 1],
          [a, b] = line[i]
        assert.ok(angular({ lon: u, lat: v }, { lon: a, lat: b }) * R <= 22.001)
      }
    }
  }
  assert.equal(visibleTracks(readScene("espana-imperial", "milan")!).length, 1)
  assert.equal(visibleTracks(readScene("espana-imperial", "pavia")!).length, 0)
  assert.equal(visibleTracks(readScene("trece-colonias", "boston")!).length, 0)
  const pacific = visibleTracks(readScene("ruta-de-la-plata", "acapulco")!)[0].line
  assert.ok(pacific.some(([x], i) => i && x < -179 && pacific[i - 1][0] > 179))
})

test("overview fits the places between the story sheet and controls, even across a pole", () => {
  const rig = new CameraRig()
  rig.resize(1180, 760)
  rig.sheet = true
  rig.reducedMotion = true
  rig.readingArea = { x: 690, y: 320, width: 694, height: 500 }
  for (const book of stories) {
    for (const { center, points } of [overview(book), ...book.stops.flatMap((s) => stopFrame(s) ?? [])]) {
      rig.frame(center, points)
      rig.tick(performance.now() + 1e4, 16)
      for (const point of points) {
        const p = rig.projection.project(point.lon, point.lat)
        assert.ok(p.visible && p.facing > 0.045, book.id)
        assert.ok(Math.abs(p.x - 690) < 325 && Math.abs(p.y - 320) < 229, book.id)
      }
    }
  }
})
