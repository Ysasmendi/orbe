import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, statSync } from "node:fs"
import {
  approximateLength,
  categories,
  countryAt,
  distribution,
  lineSources,
  neighbor,
  origins,
  percent,
  statusLabels,
  studyUrl,
  types,
  unpack,
  unpackAreas,
} from "../src/atlas.ts"
import {
  buildIndex,
  chapters,
  describe,
  filterBorders,
  fromLink,
  linkOf,
  surroundings,
} from "../src/explore.ts"
import { angular, R } from "../src/geo.ts"
import { themes } from "../src/audio.ts"
import regions from "../src/globe/regions.json" with { type: "json" }

function json(path: string) {
  return JSON.parse(readFileSync("public/" + path + ".json", "utf8"))
}
const atlas = unpack(json("atlas/countries"), json("atlas/borders"), json("atlas/landscapes"))
const areas = unpackAreas(json("atlas/areas"))

test("the published atlas is linked in both directions and has usable geometry", () => {
  assert.equal(atlas.names.length, 258)
  assert.equal(Object.keys(atlas.borders).length, 341)
  assert.ok(atlas.sections.length > 1100)
  const codes = new Set(areas.map((a) => a.code))
  for (const c of atlas.names) {
    assert.ok(c.name && c.region && codes.has(c.code), c.code)
    assert.ok(c.span > 0 && Math.abs(c.lon) <= 180 && Math.abs(c.lat) <= 90, c.code)
    assert.equal(new Set(c.borders.map((b) => b.pair)).size, c.borders.length)
  }
  for (const [id, b] of Object.entries(atlas.borders)) {
    assert.equal(id, b.a.code + "-" + b.b.code)
    assert.equal(neighbor(b, b.a), b.b)
    assert.equal(neighbor(b, b.b), b.a)
    assert.ok(b.a.borders.includes(b) && b.b.borders.includes(b))
    assert.ok(b.note.length > 50 && b.origin in origins, id)
    if (b.study) assert.match(studyUrl(b.study), /\/pdf\/(ibs|IBS)[0-9]{3}\.pdf$/)
    assert.ok(b.sections.length > 0 && b.types.length > 0)
    for (const s of b.sections) {
      assert.equal(s.pair, id)
      assert.ok(s.type in categories && s.status in statusLabels && s.source in lineSources)
      assert.ok(s.km > 0 && s.points.length > 1 && s.frame.span > 0)
      for (const [lon, lat] of s.points) {
        assert.ok(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)
      }
    }
  }
})

test("no pair double-counts the same piece of a border in either direction", () => {
  for (const border of Object.values(atlas.borders)) {
    const edges = new Set<string>()
    for (const { points } of border.sections) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1].join(","),
          b = points[i].join(",")
        if (a === b) continue
        const edge = a < b ? a + "|" + b : b + "|" + a
        assert.ok(!edges.has(edge), border.pair + " " + edge)
        edges.add(edge)
      }
    }
  }
})

test("the detailed survey covers the Everest crest and preserves other sources at disputed sectors", () => {
  const updated = Object.values(atlas.borders).filter((b) => b.sections.some((s) => s.source === "lsib"))
  assert.ok(updated.length >= 275)
  const summit = { lon: 86.925, lat: 27.9881 }
  const ridge = atlas.borders["CHN-NPL"].sections[0]
  assert.ok(Math.min(...ridge.points.map(([lon, lat]) => angular(summit, { lon, lat }) * R)) < 0.15)
  assert.equal(countryAt(areas, { lon: 86.925, lat: 27.974 }), "NPL")
  assert.equal(countryAt(areas, { lon: 86.925, lat: 28.004 }), "CHN")
  const river = atlas.borders["BWA-ZMB"].sections[0]
  assert.equal(river.source, "lsib")
  assert.ok(river.km > 0.1 && river.km < 0.2)
  assert.equal(atlas.borders["CAN-GRL"].sections[0].source, "sketch")
  assert.ok(atlas.sections.every((s) => s.status === "regular" || s.source !== "lsib"))
})

test("political context and terrain filters remain independent", () => {
  const results = (q: Parameters<typeof filterBorders>[1]) => filterBorders(atlas, q).map((b) => b.pair)
  for (const t of types) assert.ok(results(t).length > 0)
  assert.ok(results("ridge").includes("ESP-FRA"))
  assert.ok(results("water").includes("ESP-FRA"))
  assert.ok(results("pact").includes("IND-PAK"))
  assert.ok(results("conflict").includes("IND-PAK"))
  assert.ok(results("history").includes("ESP-FRA"))
  assert.ok(results("origin-history").includes("ESP-FRA"))
  assert.ok(results("water").includes("ESP-PRT"))
  assert.ok(results("conflict").includes("KOR-PRK"))
  assert.ok(results("origin-colonial").includes("EGY-LBY"))
  assert.ok(results("straight").includes("EGY-LBY"))
  assert.ok(!results("natural").includes("EGY-LBY"))
  assert.ok(!results("political").includes("CHN-NPL"))
  for (const pair of ["CAN-USA", "MEX-USA"]) {
    assert.ok(results("water").includes(pair))
    assert.ok(results("straight").includes(pair))
  }
})

test("the length chart measures the same border lines in both modes", () => {
  for (const country of atlas.names) {
    const weights = distribution(country.borders, false)
    const context = distribution(country.borders, true)
    assert.equal(weights.total, context.total)
    for (const summary of [weights, context]) {
      if (!country.borders.length) {
        assert.deepEqual(summary, { total: 0, parts: [] })
        continue
      }
      assert.ok(Math.abs(summary.parts.reduce((n, p) => n + p.share, 0) - 1) < 1e-8)
      assert.ok(summary.parts.every((p, i) => p.km > 0 && (!i || summary.parts[i - 1].km >= p.km)))
    }
    assert.ok(context.parts.every((p) => p.type in origins))
  }
  const b = atlas.borders["ESP-FRA"]
  const mountains = distribution([b], false).parts[0]
  assert.equal(mountains.type, "ridge")
  assert.ok(mountains.share > 0.8 && mountains.share < 1)
  assert.equal(distribution([b], true).parts[0].share, 1)
  const raya = distribution([atlas.borders["ESP-PRT"]], false)
  assert.ok(raya.total > 1200 && raya.total < 1290)
  assert.equal(raya.parts[0].type, "water")
  assert.ok(raya.parts[0].share > 0.5 && raya.parts[0].share < 0.75)
  assert.equal(approximateLength(0.156), "≈ 160 m")
  assert.equal(approximateLength(1290.42), "≈ 1300 km")
  assert.equal(percent(0.008), "<1 %")
  assert.equal(percent(0.998), ">99 %")
  assert.equal(percent(1), "100 %")
})

test("country lookup works inside enclaves and on both sides of the world", () => {
  for (const [code, lon, lat] of [
    ["ESP", -3.7, 40.4],
    ["ESP", 1.98, 42.46],
    ["FRA", 2.3, 48.85],
    ["VAT", 12.452, 41.903],
    ["ITA", 12.467, 41.903],
    ["SMR", 12.44, 43.93],
    ["BEL", 4.929, 51.439],
    ["NLD", 4.92337, 51.43952],
    ["NLD", 4.87105, 51.41198],
    ["DEU", 8.683, 47.7],
    ["CHE", 8.72, 47.72],
    ["ITA", 8.97, 45.972],
    ["ARE", 56.275, 25.27],
    ["OMN", 56.27, 25.3],
    ["BRA", -59.97, -3.11],
    ["KOR", 126.97, 37.57],
    ["AUS", 133, -24],
    ["NZL", 175, -39],
    ["USA", -112, 45],
    ["LSO", 28.3, -29.3],
    ["JPN", 139.72, 35.65],
    ["ATA", 0, -88.1],
    [undefined, -35, 31],
  ] as const)
    assert.equal(countryAt(areas, { lon, lat }), code)
  assert.deepEqual(atlas.countries.ESP.borders.map((b) => b.pair).sort(), [
    "AND-ESP",
    "ESP-FRA",
    "ESP-GIB",
    "ESP-MAR",
    "ESP-PRT",
  ])
})

test("queries support country codes, accents, common names and border pairs", () => {
  const find = buildIndex(atlas)
  for (const country of atlas.names) {
    assert.equal(find(country.name)[0].target.id, country.code)
    assert.equal(find(country.code)[0].target.id, country.code)
  }
  for (const [query, id] of [
    ["eeuu méxico", "MEX-USA"],
    ["Francia - España", "ESP-FRA"],
    ["frontera entre Perú y Chile", "CHL-PER"],
    ["Portugal España", "ESP-PRT"],
    ["india pakistan", "IND-PAK"],
    ["ESTADOS UNIDOS CANADÁ", "CAN-USA"],
    ["holanda", "NLD"],
    ["UK", "GBR"],
    ["trinidad y tobago", "TTO"],
    ["pirineos", "pirineos"],
    ["paralelo 49", "paralelo-49"],
    ["Iguazu", "iguazu"],
    ["Sahara Occidental", "SAH"],
  ])
    assert.equal(find(query)[0]?.target.id, id, query)
  assert.equal(find("     ").length, 0)
  assert.equal(find("zzzzzzzzzzz").length, 0)
  assert.deepEqual(
    find("frontera de Corea del Norte")
      .map((r) => r.target.id)
      .sort(),
    ["CHN-PRK", "KOR-PRK", "PRK-RUS"],
  )
  assert.deepEqual(
    find("fronteras de España")
      .map((r) => r.target.id)
      .sort(),
    atlas.countries.ESP.borders.map((b) => b.pair).sort(),
  )
})

test("all destinations have reversible deep links, including individual sections", () => {
  assert.ok(Object.keys(atlas.landscapes).length > 3600)
  for (const p of Object.values(atlas.landscapes)) {
    const target = { kind: "landscape", id: p.id } as const
    assert.deepEqual(fromLink(linkOf(target), atlas), target)
    assert.ok(p.span > 0 && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180)
    assert.ok(!p.centerCode || atlas.countries[p.centerCode])
    assert.ok(p.landform && p.name)
  }
  const search = buildIndex(atlas)
  assert.equal(search("río Amazonas")[0].target.id, "q3783")
  assert.equal(search("Lago Baikal")[0].target.id, "q5513")
  assert.equal(search("Monte Fuji")[0].target.id, "q39231")
  const aneto = surroundings(atlas, atlas.landscapes.q208081)
  assert.equal(aneto.borders[0].pair, "ESP-FRA")
  assert.equal(aneto.visits[0].id, "pirineos")
  for (const c of atlas.names) {
    const target = { kind: "country", id: c.code } as const
    assert.deepEqual(fromLink(linkOf(target), atlas), target)
  }
  for (const b of Object.values(atlas.borders)) {
    const target = { kind: "border", id: b.pair } as const
    assert.deepEqual(fromLink(linkOf(target), atlas), target)
    for (const s of b.sections) {
      const section = { ...target, section: s.index }
      assert.deepEqual(fromLink(linkOf(section), atlas), section)
      assert.equal(describe(atlas, section).type, s.type)
    }
  }
  assert.equal(fromLink("#pais/constructor", atlas), undefined)
  assert.equal(fromLink("#frontera/__proto__", atlas), undefined)
  assert.equal(fromLink("#viaje/inventado", atlas), undefined)
  assert.deepEqual(fromLink("#frontera/ESP-FRA/999", atlas), { kind: "border", id: "ESP-FRA" })
})

test("chapter artwork exists and each narrated border is within the flight", () => {
  const ids = new Set<string>()
  for (const c of chapters) {
    assert.ok(!ids.has(c.id))
    ids.add(c.id)
    const target = { kind: "chapter", id: c.id } as const
    assert.deepEqual(fromLink(linkOf(target), atlas), target)
    assert.ok(statSync("public/places/" + c.id + ".webp").size > 1000)
    if (!c.pair) continue
    const border = atlas.borders[c.pair]
    assert.ok(c.type && border.types.includes(c.type), c.id)
    const distance = Math.min(
      ...border.sections.flatMap((s) => s.points.map(([lon, lat]) => angular(c, { lon, lat }) * R)),
    )
    assert.ok(distance < c.span * 0.45, c.id + " focus is too far from the border")
  }
})

test("all local guide files and sampled voices are present", () => {
  for (const [layer, keys] of Object.entries(regions)) {
    assert.equal(new Set(keys).size, keys.length)
    for (const key of keys) {
      const [z, x, y] = key.split("/").map(Number)
      assert.ok(z >= 7 && z <= 13 && x >= 0 && y >= 0 && x < 2 ** z && y < 2 ** z)
      assert.ok(statSync("public/earth/guides/" + layer + "-" + key.replaceAll("/", "-") + ".webp").size > 0)
    }
  }
  const bank = json("music/samples") as Record<string, number[][]>
  assert.equal(Object.keys(bank).length, 12)
  const estimate = (statSync("public/music/orchestra.mp3").size * 8) / 96000
  let end = 0
  for (const voice of Object.values(bank)) {
    for (const [pitch, start, duration] of voice) {
      assert.ok(pitch >= 0 && pitch <= 127)
      assert.ok(start >= end && duration > 0.2)
      end = start + duration
    }
  }
  assert.ok(end <= estimate)
  for (const theme of themes) {
    assert.equal(theme.melody.length, 8)
    assert.equal(theme.pulse.length, theme.meter * 2)
    assert.ok(theme.leads.every((key) => bank[key]))
    assert.ok(theme.cycles.every((c) => c.length === 8))
  }
})
