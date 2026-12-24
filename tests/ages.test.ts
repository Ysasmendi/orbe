import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { countryAt } from "../src/atlas.ts"
import { epochByYear } from "../src/epochs.ts"
import { unpackTime } from "../src/layers.ts"
import { Archive, biography } from "../src/time/biography.ts"
import { beatsOf, maps, yearBetween } from "../src/time/beats.ts"
import { certainty } from "../src/time/certainty.ts"
import { happenings } from "../src/time/events.ts"
import { prose as english } from "../src/time/events.en.ts"
import { prose as spanish } from "../src/time/events.es.ts"
import { rasterize, transfers } from "../src/time/grid.ts"
import { Ledger, years } from "../src/time/ledger.ts"
import { lineages } from "../src/time/lineages.ts"
import { ageLink, readAge } from "../src/time/links.ts"
import { Machine } from "../src/time/machine.ts"

const json = (name: string) => JSON.parse(readFileSync("public/layers/" + name + ".json", "utf8"))
const raw = new Map(years.map((year) => [year, json("time-" + year).areas as Record<string, string[][]>]))
const ledger = new Ledger(json("lives-1871"), json("lives-2019"))

test("every event is dated, sourced and tied to names on the maps", () => {
  const names = new Set([...raw.values()].flatMap((areas) => Object.keys(areas)))
  assert.equal(new Set(happenings.map((h) => h.id)).size, happenings.length)
  for (const [i, event] of happenings.entries()) {
    assert.ok(event.title && event.text && event.date, event.id)
    assert.match(event.url, /^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/)
    assert.ok(Math.abs(event.lat) <= 90 && Math.abs(event.lon) <= 180, event.id)
    for (const state of event.states) assert.ok(names.has(state), event.id + ": " + state)
    if (i) assert.ok(event.year >= happenings[i - 1].year, event.id)
  }
  const ids = (list: string[]) => list.map((line) => line.split("|")[0])
  assert.deepEqual(ids(english), ids(spanish))
  assert.deepEqual(
    ids(spanish),
    happenings.map((h) => h.id),
  )
})

test("the film keeps maps and events in order and has no year zero", () => {
  const film = beatsOf(-500, 2019)
  assert.equal(film.filter((b) => b.map).length, 45)
  assert.equal(film.filter((b) => b.event).length, happenings.length)
  const at = (title: string) => film.findIndex((b) => b.event?.id === title)
  // The map of 1914 is dated in June, before the war. The others close a year.
  const map = (year: number) => film.findIndex((b) => b.map?.year === year)
  assert.ok(map(1914) < at("empieza-la-gran-guerra"))
  assert.ok(at("se-disuelve-la-union-sovietica") < map(1991))
  assert.equal(yearBetween(-1, 1, 0.5), -1)
  assert.equal(yearBetween(-100, 100, 1), 100)
  for (let t = 0; t <= 1; t += 0.001) assert.notEqual(yearBetween(-10, 10, t), 0)
})

test("the film never shows a date with the borders of another map", () => {
  const machine = new Machine({ still: true })
  const arrivals: number[] = []
  machine.arrive = (epoch) => arrivals.push(epoch.year)
  machine.open("film")
  machine.play()
  // No map has been downloaded, so the clock stops before the second one.
  for (let i = 0; i < 4000; i++) machine.tick(100)
  assert.deepEqual(arrivals, [-500])
  assert.ok(machine.year() < maps[1].year)
})

test("the land measured on a map agrees with the stored figures", () => {
  const { areas } = unpackTime(1914, json("time-1914"))
  const { names, grid } = rasterize(areas)
  assert.ok(names.length > 100 && grid.some(Boolean))
  const before = rasterize(areas),
    after = rasterize(unpackTime(1919, json("time-1919")).areas)
  const flow = (a: string, b: string) =>
    (transfers(before, after).find(([x, y]) => x === a && y === b)?.[2] ?? 0) / 1000
  const stored = json("lives-2019").changes["1919"] as [string, string, number][]
  const finland = stored.find(([a, b]) => a === "Imperio ruso" && b === "Finlandia")![2]
  assert.ok(Math.abs(flow("Imperio ruso", "Finlandia") - finland) < 2)
  assert.equal(transfers(before, before).length, 0)
})

test("each life uses names that exist and has a size on some map", () => {
  for (const { id, names } of lineages) {
    const subject = ledger.subject(id)!
    const moments = ledger.moments(subject)
    assert.ok(moments.length, id)
    for (const { name, from, to } of names)
      assert.ok(
        years.some((y) => y >= from && y <= to && raw.get(y)![name]),
        id + ": " + name,
      )
  }
  const rome = ledger.moments(ledger.subject("roma")!)
  const peak = rome.reduce((a, b) => (b.own > a.own ? b : a))
  assert.ok(peak.year >= 100 && peak.year <= 300, String(peak.year))
  // Nothing is measured across the change of source.
  for (const { id } of lineages)
    assert.ok(ledger.exchanges(ledger.subject(id)!).every((c) => c.from !== 1871))
})

test("the history of a place agrees with the maps", () => {
  const archive = new Archive()
  for (const [year, areas] of raw) archive.add(year, areas)
  const lviv = { lat: 49.84, lon: 24.03 }
  const reigns = biography(archive, lviv)
  assert.equal(
    reigns.reduce((n, r) => n + r.maps, 0),
    45,
  )
  const on = (year: number) => reigns.find((r) => r.from <= year && r.to >= year)?.name
  assert.equal(on(1914), "Austria-Hungría")
  assert.equal(on(1938), "Polonia")
  assert.equal(on(1960), "Unión Soviética")
  assert.equal(on(2019), "Ucrania")
  for (const year of [100, 1650, 1945])
    for (const spot of [lviv, { lat: 31.78, lon: 35.23 }, { lat: -13.53, lon: -71.97 }, { lat: 0, lon: -30 }])
      assert.equal(archive.at(year, spot), countryAt(unpackTime(year, json("time-" + year)).areas, spot))
})

test("the certainty of a map follows its source", () => {
  assert.deepEqual(
    [-500, 1400, 1492, 1871, 1900, 2019].map((year) => certainty(year).level),
    [1, 1, 2, 2, 3, 3],
  )
})

test("the address of each tool can be read back", () => {
  const date = epochByYear.get(1914)!,
    other = epochByYear.get(1919)!
  const spot = { lat: 31.78, lon: 35.23 }
  for (const age of [
    { mode: "film" },
    { mode: "film", life: "roma" },
    { mode: "place" },
    { mode: "life", life: "Mexicas · Triple Alianza" },
    { mode: "life", life: "Kalina/Kariña" },
    { mode: "dates", other },
  ] as const) {
    const read = readAge(ageLink(age, date, spot) + "/10,20,3000,0,0")!
    assert.equal(read.age.mode, age.mode)
    assert.equal(read.date, date)
    assert.equal(read.camera, "10,20,3000,0,0")
    if ("life" in age && "life" in read.age) assert.equal(read.age.life, age.life)
    if (read.age.mode === "dates") assert.equal(read.age.other, other)
    if (age.mode === "place") assert.deepEqual(read.spot, spot)
  }
  assert.equal(readAge("#pelicula")!.date.year, -500)
  assert.equal(readAge("#tiempo/1914"), undefined)
  // Damaged links still open something.
  for (const link of ["#lugar/900,x", "#vida/%E0%A4%A", "#fechas/hoy/eeuu-1783", "#pelicula//"])
    assert.ok(readAge(link)!.date.year)
})

test("English names cover what an English reader would not recognise", () => {
  const list = json("en/territories") as Record<string, string>
  const names = new Set([...raw.values()].flatMap((areas) => Object.keys(areas)))
  for (const name of Object.keys(list)) assert.ok(list[name].trim(), name)
  const marked =
    /^(Reino|Imperio|Pueblos? |Cultura|Dominio|Estados?|Islas?|Territorio|Colonia|Ducado|República|Antigu|Nuev|Alto|África)|\b(española?|alemana?|británic|occidental|oriental)\b/
  assert.deepEqual(
    [...names].filter((name) => marked.test(name) && !list[name] && !/^Pueblos$/.test(name)),
    [],
  )
})
