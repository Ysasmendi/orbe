import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { unpackAreas } from "../src/atlas.ts"
import { epochs } from "../src/epochs.ts"
import { angular, R } from "../src/geo.ts"
import temas from "../src/features/temas.ts"
import {
  classify,
  closest,
  faithOf,
  faiths,
  modes,
  rules,
  stepOf,
  years,
  yearsOf,
} from "../src/themes/model.ts"
import type { Index, Mode, Table } from "../src/themes/model.ts"
import { moments } from "../src/themes/moments.ts"
import { Mosaic, readTheme, territoriesOf } from "../src/themes/mosaic.ts"
import type { Territory } from "../src/themes/mosaic.ts"
import * as en from "../src/themes/prose.en.ts"
import * as es from "../src/themes/prose.es.ts"
import { neighbours, rasterise } from "../src/themes/raster.ts"

const read = (name: string) => JSON.parse(readFileSync("public/" + name + ".json", "utf8"))
const index: Index = read("themes/index")
const file = (year: number) => "themes/" + (year || "hoy")
const table = (year: number): Table => read(file(year))
const lands = new Map<number, Territory[]>()
function territories(year: number) {
  let list = lands.get(year)
  if (!list) {
    const raw = year ? read("layers/time-" + year).areas : read("atlas/areas")
    list = territoriesOf(unpackAreas(raw), (key) => key)
    lands.set(year, list)
  }
  return list
}
const sheet = (mode: Mode, year: number, near: [number, number][] = []) =>
  classify(mode, territories(year), table(year), index, near)
const count = (mode: Mode, year: number, name: string) =>
  sheet(mode, year)
    .classes.filter((c) => c.name.startsWith(name))
    .reduce((sum, c) => sum + c.count, 0)

test("every date has its map, and every fact belongs to a territory of that map", () => {
  assert.deepEqual(
    years.filter((y) => y),
    epochs.map((e) => e.year).filter((y) => y),
  )
  for (const year of years) {
    assert.ok(existsSync("public/" + file(year) + ".json"), String(year))
    const known = new Set(Object.keys(year ? read("layers/time-" + year).areas : read("atlas/areas")))
    for (const [name, realm] of Object.entries(table(year))) {
      assert.ok(known.has(name), year + " " + name)
      const faith = faithOf(realm)
      if (faith) assert.ok(faith in faiths, faith)
      if (realm.g) assert.ok(realm.g in rules, realm.g)
      if (realm.o) assert.ok(realm.o[0] in index.powers, realm.o[0])
      if (realm.h) assert.ok(realm.h[0] && realm.h[1], name)
      if (realm.e !== undefined) assert.ok(realm.e >= 0 && realm.e <= 1)
    }
  }
})

test("every map colours every territory and keeps to what the painter can hold", () => {
  for (const mode of modes)
    for (const year of yearsOf(mode)) {
      const { ids, classes } = sheet(mode, year)
      assert.ok(classes.length < 255, mode + year)
      assert.ok(ids.every((id) => id > 0 && id <= classes.length))
      assert.equal(
        classes.reduce((sum, c) => sum + c.count, 0),
        ids.length,
      )
      // A map with nothing to say should not be offered.
      if (mode !== "terreno")
        assert.ok(
          classes.some((c) => !c.blank),
          mode + " " + year,
        )
    }
})

test("neighbours never share a colour on the maps that only tell names apart", () => {
  for (const year of [-200, 1500, 1914, 0]) {
    const list = territories(year)
    const raw = unpackAreas(year ? read("layers/time-" + year).areas : read("atlas/areas"))
    const near = neighbours(rasterise(raw, new Map(list.map(({ key }, i) => [key, i]))))
    assert.ok(near.length > 40)
    for (const mode of ["reinos", "casas"] as const) {
      const { ids, classes } = sheet(mode, year, near)
      for (const [a, b] of near) {
        const one = classes[ids[a] - 1],
          two = classes[ids[b] - 1]
        if (one.blank || two.blank || (mode === "casas" && one === two)) continue
        assert.notDeepEqual(one.tint, two.tint, `${mode} ${year}: ${list[a].key} · ${list[b].key}`)
      }
    }
  }
})

test("a shape fills its cells, leaves its holes and reaches the smallest islands", () => {
  const square = (x: number, y: number, r: number): [number, number][] => [
    [x - r, y - r],
    [x + r, y - r],
    [x + r, y + r],
    [x - r, y + r],
    [x - r, y - r],
  ]
  const shape = (code: string, x: number, y: number, r: number, hole?: number) => ({
    code,
    rings: [square(x, y, r), ...(hole ? [square(x, y, hole)] : [])],
    minX: x - r,
    maxX: x + r,
    minY: y - r,
    maxY: y + r,
  })
  const areas = [shape("a", 0, 0, 20, 10), shape("b", 100, 50, 0.01)]
  const grid = rasterise(
    areas,
    new Map([
      ["a", 0],
      ["b", 1],
    ]),
    360,
    180,
    0,
  )
  const at = (lon: number, lat: number) => grid[Math.floor(90 - lat) * 360 + Math.floor(lon + 180)]
  assert.equal(at(15.5, 0.5), 1)
  assert.equal(at(0.5, 0.5), 0)
  assert.equal(at(30.5, 0.5), 0)
  assert.equal(at(100, 50), 2)
})

test("names follow a curve inside or beside their territory", () => {
  const chile = territories(0).find(({ key }) => key === "CHL")!
  const { points, length, width } = chile.spine!
  // A long and narrow country has a long and narrow name.
  assert.ok(length > 1500 && width < 300, `${length} ${width}`)
  assert.ok(Math.abs(points[0][1] - points.at(-1)![1]) > 12)
  for (const { key, spine, polygons } of territories(1500)) {
    if (!spine) continue
    const [lon, lat] = spine.points[8]
    const close = polygons.some(({ rings }) =>
      rings[0].some(([x, y]) => R * angular({ lon, lat }, { lon: x, lat: y }) < Math.max(400, spine.length)),
    )
    assert.ok(close, key)
  }
})

test("surfaces are close to the known ones", () => {
  const km2 = (key: string) => territories(0).find((land) => land.key === key)!.km2
  assert.ok(Math.abs(km2("ESP") - 506_000) < 12_000, String(km2("ESP")))
  assert.ok(Math.abs(km2("BRA") - 8_515_000) < 120_000, String(km2("BRA")))
})

test("the moments say what the data say", () => {
  for (const { id, mode, year } of moments) {
    assert.ok(yearsOf(mode).includes(year), id)
    assert.ok(id in es.moments && id in en.moments, id)
  }
  assert.equal(Object.keys(es.moments).length, moments.length)
  const house = (year: number, name: string) => table(year)[name]?.h?.[0]
  assert.equal(count("casas", 1279, "Boryiguín"), 4)
  for (const name of ["España", "Nápoles", "Sicilia", "Sacro Imperio Romano Germánico"])
    assert.equal(house(1530, name), "Habsburgo")
  assert.equal(house(1715, "España"), "Borbón")
  assert.equal(house(1715, "Francia"), "Borbón")
  assert.equal(count("fe", 1530, "Protestantismo"), 2)
  assert.equal(count("fe", 1600, "Protestantismo"), 7)
  const rich = table(1900)
  assert.equal(Math.round(rich["Estados Unidos"].y![0] / rich.China.y![0]), 8)
  assert.equal(count("gobierno", 1914, "Depende de otra potencia"), 94)
  assert.equal(territories(1914).length, 150)
  assert.equal(count("gobierno", 1938, "República democrática"), 6)
  assert.equal(count("gobierno", 1938, "Monarquía parlamentaria"), 7)
  assert.equal(count("imperios", 1914, "Francia"), 26)
  assert.equal(count("imperios", 1960, "Francia"), 10)
  const [low, high] = index.terrain.countries.BTN
  assert.ok(low + high === 0 && index.terrain.countries.BTN[5] > 0.5)
})

test("a map without the date asked for opens at the closest one", () => {
  assert.equal(closest("imperios", 1200), 1530)
  assert.equal(closest("fe", 1871), 1815)
  assert.equal(closest("fe", 2019), 0)
  assert.equal(closest("terreno", -500), 0)
  assert.equal(stepOf("riqueza", 999), 0)
  assert.equal(stepOf("riqueza", 1000), 1)
  assert.equal(stepOf("poblacion", 9000), 6)
})

test("addresses open their map, their date and their place", () => {
  assert.deepEqual(readTheme("#tema"), { mode: "reinos", year: 0 })
  assert.deepEqual(readTheme("#tema/fe", 1300), { mode: "fe", year: 1300 })
  assert.deepEqual(readTheme("#tema/casas/-200/Imperio%20Han"), {
    mode: "casas",
    year: -200,
    place: "Imperio Han",
  })
  assert.deepEqual(readTheme("#tema/casas/hoy/%E0%A4%A"), { mode: "casas", year: 0 })
  assert.deepEqual(readTheme("#tema/nada/1500"), { mode: "reinos", year: 0 })
  assert.deepEqual(readTheme("#tema/fe/1501", 1500), { mode: "fe", year: 1500 })
  for (const { link } of temas.items) {
    const start = readTheme(link)
    assert.ok(yearsOf(start.mode).includes(start.year), link)
    const mosaic = new Mosaic({} as never, start, true, () => ({ lon: 0, lat: 0 }))
    assert.equal(mosaic.link(), link)
  }
})

test("both languages explain the same maps with the same dates", () => {
  assert.deepEqual(Object.keys(es.maps), Object.keys(en.maps))
  assert.deepEqual(Object.keys(es.moments), Object.keys(en.moments))
})
