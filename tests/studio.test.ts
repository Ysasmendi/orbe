import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { unpack } from "../src/atlas.ts"
import { epochById } from "../src/epochs.ts"
import { angular, R } from "../src/geo.ts"
import type { Point } from "../src/geo.ts"
import { stories } from "../src/stories/index.ts"
import { examples, taleOf } from "../src/studio/examples.ts"
import {
  cleanText,
  copyTale,
  emptyScene,
  emptyTale,
  fileName,
  limits,
  mapFor,
  newMark,
  packPoints,
  readFile,
  readLink,
  readTale,
  unpackPoints,
  visibleMarks,
  writeFile,
  writeLink,
  yearOf,
} from "../src/studio/format.ts"
import type { Tale } from "../src/studio/format.ts"
import { placeFinder, readLines, taleFrom } from "../src/studio/places.ts"
import { curve, poseFor, simplify, start, viewAround } from "../src/studio/shape.ts"

const read = (name: string) =>
  JSON.parse(readFileSync(new URL("../public/atlas/" + name + ".json", import.meta.url), "utf8"))

/** A story without the identifiers, which are new on every reading. */
const plain = (tale?: Tale) => JSON.parse(writeFile(tale!))
const pack = async (row: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(row))
  const small = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))
  return "#historia/1" + Buffer.from(await new Response(small).arrayBuffer()).toString("base64url")
}

test("every example and every version of a story survives a link and a file", async () => {
  const tales = [...examples.map((e) => e.tale()), ...stories.map(taleOf)]
  for (const tale of tales) {
    assert.deepEqual(plain(readTale(tale)), plain(tale), tale.title + " breaks a limit of the format")
    assert.deepEqual(plain(readFile(writeFile(tale))), plain(tale))
    const back = await readLink(await writeLink(tale))
    assert.ok(back)
    // Views are rounded in a link. All the rest is identical.
    const still = (t: Tale) =>
      plain({ ...t, scenes: t.scenes.map((s) => ({ ...s, view: emptyScene().view })) })
    assert.deepEqual(still(back), still(tale))
    back.scenes.forEach(({ view }, i) => {
      assert.ok(angular(view, tale.scenes[i].view) * R < 0.05)
      assert.ok(Math.abs(view.km - tale.scenes[i].view.km) <= 0.051)
    })
  }
})

test("examples have texts, sources and maps that exist", () => {
  for (const { tale } of examples) {
    const { title, intro, sources, scenes } = tale()
    assert.ok(title && intro && sources)
    for (const s of scenes) {
      assert.ok(s.title && s.text && s.marks.length)
      assert.ok(epochById.has(s.map) || s.map === "hoy")
    }
  }
})

test("a hostile story only leaves what the format knows", () => {
  const tale = readTale({
    title: "Hola\u202e\u0000\nmundo",
    author: { toString: () => "yo" },
    html: "<script>",
    __proto__: { polluted: true },
    scenes: [
      {
        title: "<img src=x onerror=alert(1)>",
        text: "a\n\n\n\n\nb",
        map: "../../secreto",
        hour: Infinity,
        view: { lat: 900, lon: "1", tilt: -4, km: 0, bearing: NaN },
        style: "position:fixed",
        marks: [
          { kind: "script", points: [[0, 0]] },
          { kind: "place", points: [[0, 95]] },
          { kind: "place", points: [["0", 5]] },
          {
            kind: "area",
            points: [
              [0, 0],
              [1, 1],
            ],
          },
          { kind: "text", points: [[0, 0]], text: "  " },
          { kind: "place", points: [[190, 10]], color: 99, size: -3, stay: 1, href: "javascript:alert(1)" },
        ],
      },
      null,
    ],
  })!
  assert.equal(tale.title, "Hola mundo")
  assert.equal(tale.author, "")
  assert.deepEqual(Object.keys(tale).sort(), ["author", "intro", "scenes", "sources", "title"])
  const [scene, blank] = tale.scenes
  // Markup is ordinary text here. The browser test checks that it stays so.
  assert.equal(scene.title, "<img src=x onerror=alert(1)>")
  assert.equal(scene.text, "a\n\nb")
  assert.equal(scene.map, "hoy")
  assert.equal(scene.hour, 12)
  assert.equal(scene.view.lat, 89.9)
  assert.equal(scene.view.km, 2)
  assert.equal(scene.marks.length, 1)
  const [mark] = scene.marks
  assert.deepEqual(Object.keys(mark).sort(), ["color", "id", "kind", "points", "size", "stay", "text"])
  assert.deepEqual([mark.points[0], mark.color, mark.size, mark.stay], [[-170, 10], 7, 0, false])
  assert.equal(blank.marks.length, 0)
  for (const value of [undefined, null, 3, "x", [], {}, { scenes: [] }, { scenes: "x" }])
    assert.equal(readTale(value), undefined)
})

test("no story exceeds the limits", () => {
  const points = Array.from({ length: 900 }, (_, i): Point => [i / 10 - 45, 0])
  const marks = Array.from({ length: 90 }, () => ({ kind: "pen", points }))
  const tale = readTale({ scenes: Array.from({ length: 70 }, () => ({ text: "x".repeat(9000), marks })) })!
  assert.equal(tale.scenes.length, limits.scenes)
  assert.equal(tale.scenes[0].text.length, limits.text)
  const total = tale.scenes.flatMap((s) => s.marks).reduce((n, m) => n + m.points.length, 0)
  assert.equal(total, limits.total)
  // Families of emoji are kept whole until the limit.
  assert.equal(cleanText("👩‍🚀 Ana", 60), "👩‍🚀 Ana")
})

test("broken links and files are refused without an error", async () => {
  const good = await writeLink(examples[2].tale())
  const bad = ["", "#historia/", "#historia/1", "#historia/2abc", "#historia/1????", good.slice(0, -40)]
  for (const link of bad) assert.equal(await readLink(link), undefined, link.slice(0, 30))
  assert.equal(await readLink(await pack({ scenes: 1 })), undefined)
  for (const text of ["", "{", "[]", '{"scenes":[{}]}', '{"format":"orbe-historia"}'])
    assert.equal(readFile(text), undefined)
})

test("a small link that unfolds into a huge story is stopped", async () => {
  const bomb = await pack(["x".repeat(60_000_000), "", "", "", [["a"]]])
  assert.ok(bomb.length < 100_000)
  assert.equal(await readLink(bomb), undefined)
})

test("points are packed without losing them", () => {
  const points: Point[] = [
    [-179.99999, 89.9],
    [179.99999, -89.9],
    [0.12345, -0.00001],
    [0, 0],
  ]
  assert.deepEqual(unpackPoints(packPoints(points)), points)
  assert.deepEqual(unpackPoints(packPoints([[1.5, 2]])), [[1.5, 2]])
  assert.deepEqual(unpackPoints("2~~~~~~~~~~~~~~~~~~"), [])
  assert.deepEqual(unpackPoints(7), [])
})

test("a date written by hand chooses a map", () => {
  const years: [string, number | undefined][] = [
    ["20 de septiembre de 1519", 1519],
    ["marzo de 1912", 1912],
    ["44 a. C.", -44],
    ["44 a.C.", -44],
    ["en el 300 antes de Cristo", -300],
    ["98 d. C.", 98],
    ["44 BC", -44],
    ["500 BCE", -500],
    ["AD 98", 98],
    ["98 CE", 98],
    ["20 September 1519", 1519],
    ["De abril a octubre de 1520", 1520],
    ["Alemania", undefined],
    ["12 de marzo", undefined],
  ]
  for (const [text, year] of years) assert.equal(yearOf(text), year, text)
  assert.equal(mapFor("1519"), "1530")
  assert.equal(mapFor("ayer"), "hoy")
  assert.equal(mapFor("2024"), "hoy")
  assert.equal(mapFor("3000 a. C."), "nada")
})

test("a list of places becomes a story", () => {
  const lines = readLines(
    "1. Sevilla, 1519: Salen cinco naves: comienza el viaje\n\n- Santiago, Chile\n* Cebú, 27 de abril de 1521\n: nada",
  )
  assert.deepEqual(lines, [
    { place: "Sevilla", date: "1519", text: "Salen cinco naves: comienza el viaje" },
    { place: "Santiago, Chile", date: "", text: "" },
    { place: "Cebú", date: "27 de abril de 1521", text: "" },
  ])
  const find = placeFinder(unpack(read("countries"), read("borders"), read("landscapes")), read("cities"))
  const found = lines.map((line) => ({ ...line, found: find(line.place, 1)[0] }))
  assert.deepEqual(
    found.map((l) => [l.found.name, l.found.detail]),
    [
      ["Sevilla", "España"],
      ["Santiago de Chile", "Chile"],
      ["Cebú", "Filipinas"],
    ],
  )
  const tale = taleFrom("Viaje", found, 1.3)
  assert.deepEqual(
    tale.scenes.map((s) => [s.map, s.marks.map((m) => m.kind).join()]),
    [
      ["1530", "place"],
      ["1530", "route,place"],
      ["1530", "route,place"],
    ],
  )
  assert.equal(find("x").length, 0)
  assert.equal(find("xyzzyburgo").length, 0)
})

test("a scene fits in a window of another shape", () => {
  const ends: Point[] = [
    [-60, 0],
    [60, 0],
  ]
  const tale = emptyTale()
  tale.scenes = [emptyScene({ view: viewAround(ends, 1.6), marks: [newMark("route", ends)] })]
  const wide = poseFor(tale, 0, 800, { x: 600, y: 400, width: 1100, height: 700 })
  const narrow = poseFor(tale, 0, 844, { x: 195, y: 300, width: 370, height: 500 })
  assert.ok(narrow.range > wide.range, "the phone must look from farther away")
  assert.equal(narrow.lon, wide.lon)
})

test("marks that stay appear quieter in later scenes", () => {
  const tale = copyTale(examples[0].tale())
  assert.equal(
    visibleMarks(tale, 0).every((m) => m.own),
    true,
  )
  const later = visibleMarks(tale, 3)
  assert.ok(later.some((m) => !m.own))
  assert.ok(later.filter((m) => !m.own).every((m) => m.mark.stay))
})

test("lines follow the globe and drawings lose only what cannot be seen", () => {
  const line = curve([
    [-70, 40],
    [0, 50],
  ])
  assert.ok(Math.max(...line.map((p) => p[1])) > 50.5, "the shortest way climbs north")
  assert.deepEqual(start(line, 1), line)
  assert.ok(start(line, 0).length <= 2)
  const wave = Array.from({ length: 300 }, (_, i): Point => [i / 100, Math.sin(i / 30)])
  const less = simplify(wave, 2)
  assert.ok(less.length < 60 && less.length > 5)
  assert.deepEqual([less[0], less.at(-1)], [wave[0], wave.at(-1)])
})

test("files have names that any computer accepts", () => {
  assert.equal(fileName({ ...emptyTale(), title: "¿Dónde nació Íñigo?/../" }), "donde-nacio-inigo.orbe.json")
  assert.equal(fileName(emptyTale()), "historia.orbe.json")
})
