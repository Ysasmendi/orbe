import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { unpack } from "../src/atlas.ts"
import { colours } from "../src/invisible/colours.ts"
import { borderPaths, compare, Index, REACH, themes, unpackSheet } from "../src/invisible/model.ts"
import type { Summary } from "../src/invisible/model.ts"
import * as es from "../src/invisible/prose.es.ts"
import { origins, stories } from "../src/invisible/stories.ts"
import { readVeil, Veil, zoneAt } from "../src/invisible/veil.ts"
import invisibles from "../src/features/invisibles.ts"

const read = (name: string) => JSON.parse(readFileSync("public/" + name + ".json", "utf8"))
const atlas = unpack(read("atlas/countries"), read("atlas/borders"))
const sheets = new Map(themes.map((theme) => [theme, unpackSheet(theme, read("invisible/" + theme))]))
const zone = (theme: (typeof themes)[number], name: string) =>
  sheets.get(theme)!.zones.find((z) => z.name === name)!

test("every line separates two known territories, and every territory has a colour", () => {
  for (const { theme, zones, lines } of sheets.values()) {
    assert.ok(zones.length < 256, theme)
    for (const { a, b, points } of lines) {
      assert.ok(zones[a - 1] && zones[b - 1] && a !== b, theme)
      assert.ok(points.length > 1 && points.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90))
    }
    const tints = colours(sheets.get(theme)!)
    assert.ok(
      tints.every((c) => c.length === 4 && c.every((v) => v >= 0 && v <= 255)),
      theme,
    )
    if (theme !== "horas" && theme !== "mares")
      assert.ok(
        zones.every((z) => z.en),
        theme,
      )
  }
})

test("the closest line is found across the antimeridian and near the poles", () => {
  const index = new Index([
    [
      [179.5, -10],
      [179.5, 10],
    ],
    [
      [20, 80],
      [40, 80],
    ],
  ])
  const near = index.nearest({ lon: -179.5, lat: 0 }, 500)!
  assert.equal(near.line, 0)
  assert.ok(Math.abs(near.km - 111.2) < 0.5)
  assert.ok(Math.abs(index.nearest({ lon: 30, lat: 81 }, 500)!.km - 111.2) < 0.5)
  assert.equal(index.nearest({ lon: 90, lat: 0 }, 500), undefined)
})

test("the published figures come out again from the maps", () => {
  const summary: Summary = read("invisible/summary")
  const groups = new Map(
    (["placas", "vida", "cuencas", "lenguas"] as const).map((theme) => {
      const match = compare(borderPaths(atlas), sheets.get(theme)!.index)
      assert.ok(Math.abs(match.share - summary.borders[theme].share) < 0.002, theme)
      return [theme, match.groups]
    }),
  )
  assert.equal(REACH, 25)
  for (const [theme, pair, percent] of [
    ["placas", "ISR-JOR", 100],
    ["placas", "COD-TZA", 88],
    ["placas", "IND-NPL", 27],
    ["vida", "CHN-NPL", 50],
    ["vida", "BTN-CHN", 57],
    ["cuencas", "ESP-FRA", 80],
    ["cuencas", "COD-SDS", 100],
    ["lenguas", "HUN-SVK", 91],
  ] as const)
    assert.equal(Math.round(groups.get(theme)!.get(pair)!.share * 100), percent, pair)
  const { horas } = summary.borders
  assert.ok(themes.every((name) => name === "horas" || summary.borders[name].share < horas.share))
})

test("the stories say what the maps show", () => {
  const inside = (z: ReturnType<typeof zone>, code: string) => z.in.find(([c]) => c === code)?.[1] ?? 0
  assert.equal(Math.round(inside(zone("placas", "Norteamericana"), "RUS") / 1e4), 175)
  const north = inside(zone("vida", "Neártico"), "MEX"),
    south = inside(zone("vida", "Neotrópico"), "MEX")
  assert.equal(Math.round((north / (north + south)) * 100), 59)
  assert.equal(inside(zone("lenguas", "Austronesia"), "MDG"), 594215)
  assert.equal(zone("cuencas", "Volga").sea, "Interior")
  const basins = sheets.get("cuencas")!.zones
  const land = (list: typeof basins) => list.reduce((sum, z) => sum + z.km2, 0)
  assert.equal(Math.round((land(basins.filter((z) => z.sea === "Interior")) / land(basins)) * 100), 23)
  const seas = sheets.get("mares")!.zones
  assert.equal(Math.round((zone("mares", "Alta mar").km2 / land(seas)) * 100), 61)
  assert.equal((zone("mares", "Francia").km2 / 1e6).toFixed(1), "9.6")
  const climates = sheets.get("climas")!.zones.filter((z) => inside(z, "USA"))
  assert.equal(climates.length, 12)
})

test("each story has words, a source and its own address", () => {
  const ids = themes.flatMap((theme) => stories[theme].map((s) => s.id))
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(Object.keys(es.tales).sort(), [...ids].sort())
  for (const theme of themes) {
    assert.ok(origins[theme].length && es.maps[theme].method)
    stories[theme].forEach(({ id }, story) =>
      assert.deepEqual(readVeil("#invisible/" + theme + "/" + id), { theme, story }),
    )
  }
  for (const { link } of invisibles.items) {
    const { story, over } = readVeil(link)
    assert.ok(story !== undefined || over, link)
  }
})

test("addresses keep the map, the one on top and the place", () => {
  assert.deepEqual(readVeil("#invisible"), { theme: "vida" })
  assert.deepEqual(readVeil("#invisible/nada"), { theme: "vida" })
  assert.deepEqual(readVeil("#invisible/horas/con-horas/95,0"), { theme: "horas" })
  assert.deepEqual(readVeil("#invisible/horas/con-paises/-33.5,-70.65"), {
    theme: "horas",
    over: "paises",
    place: { lat: -33.5, lon: -70.65 },
  })
  const veil = new Veil(atlas, "horas", true, () => ({ lon: 0, lat: 0 }))
  assert.equal(veil.link(), "#invisible/horas")
})

test("a place is read from its own cell", () => {
  const grid = { w: 4, h: 2, cells: Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 0]) }
  assert.equal(zoneAt(grid, { lon: -180, lat: 90 }), 1)
  assert.equal(zoneAt(grid, { lon: 180, lat: 45 }), 1)
  assert.equal(zoneAt(grid, { lon: 10, lat: -90 }), 7)
  assert.equal(zoneAt(grid, { lon: 100, lat: -20 }), undefined)
})
