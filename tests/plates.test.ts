import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { unpack } from "../src/atlas.ts"
import { angular as arc, R } from "../src/geo.ts"
import type { Point } from "../src/geo.ts"
import { arrange, fit, overlap, place } from "../src/plates/map.ts"
import { featured, fenced, plateById, plates, quakeSize } from "../src/plates/plates.ts"

const read = (name: string) => JSON.parse(readFileSync("public/" + name + ".json", "utf8"))
const atlas = unpack(read("atlas/countries"), read("atlas/borders"))
const angular = ([lon, lat]: Point, [x, y]: Point) => arc({ lon, lat }, { lon: x, lat: y })
const length = (points: Point[]) => points.slice(1).reduce((sum, p, i) => sum + angular(points[i], p) * R, 0)

test("every plate has a cover, sources, and marks inside its frame", () => {
  assert.equal(plateById.size, plates.length)
  for (const plate of plates) {
    assert.ok(existsSync("public/plates/" + plate.id + ".jpg"), plate.id)
    assert.equal(plate.stats.length, 3)
    assert.equal(new Set(plate.marks.map((m) => m.id)).size, plate.marks.length)
    const box = { x: 0, y: 0, w: 1200, h: 700 }
    const frame = fit(plate, box)
    for (const mark of plate.marks) {
      const { x, y } = place(frame, mark.lon, mark.lat)
      assert.ok(x > 0 && x < box.w && y > 0 && y < box.h, plate.id + " " + mark.id)
      assert.ok(mark.text.length > 60 && mark.span > 0, mark.id)
    }
    for (const [label, url] of [...plate.sources, ...plate.marks.flatMap((m) => m.sources)])
      assert.ok(label && new URL(url).protocol === "https:", url)
  }
})

test("links and barriers of the plates exist in the atlas", () => {
  for (const pair of [...fenced, ...featured]) assert.ok(atlas.borders[pair], pair)
  const quakes = new Set(
    (read("layers/quake").items ?? read("layers/quake")).map((q: { id: string }) => q.id),
  )
  for (const { link } of plates.flatMap((p) => p.marks)) {
    if (!link) continue
    const [kind, id, last] = link.split("/")
    if (kind === "#pais") assert.ok(atlas.countries[id], link)
    else if (kind === "#frontera") assert.ok(atlas.borders[id], link)
    else if (kind === "#capa") assert.ok(quakes.has(last), link)
    else assert.equal(kind, "#relato")
  }
})

test("a quarter of the borders of Africa are straight", () => {
  const total = { africa: 0, straight: 0, rest: 0, ruled: 0 }
  for (const { points, type, pair } of atlas.sections) {
    const { a, b } = atlas.borders[pair]
    const km = length(points)
    const african = a.region === "África" || b.region === "África"
    total[african ? "africa" : "rest"] += km
    if (type === "straight") total[african ? "straight" : "ruled"] += km
  }
  const { method } = plateById.get("rectas")!
  const [, straight, all] = method.match(/Suma ([\d.]+) de ([\d.]+)/)!.map((n) => Number(n.replace(".", "")))
  assert.ok(Math.abs(total.straight - straight) < 1, String(total.straight))
  assert.ok(Math.abs(total.africa - all) < 1, String(total.africa))
  assert.equal(Math.round((100 * total.straight) / total.africa), 25)
  assert.equal(Math.round((100 * total.ruled) / total.rest), 10)
})

test("the figures of the quakes come from the catalogue", () => {
  const list = (read("layers/quake").items ?? read("layers/quake")) as { badge: string }[]
  const sizes = list.map((q) => quakeSize(Number(q.badge.slice(2).replace(",", ".")))).sort((a, b) => b - a)
  const sum = (part: number[]) => part.reduce((a, b) => a + b, 0)
  assert.equal(sizes.length, 219)
  assert.equal(Math.round((100 * sizes[0]) / sum(sizes)), 26)
  assert.equal(Math.round((100 * sum(sizes.slice(0, 5))) / sum(sizes)), 52)
  assert.equal(Math.round(quakeSize(9.5) / quakeSize(7.8)), 355)
})

test("the Iron Curtain runs without gaps from the Baltic to the Adriatic", () => {
  const parts = read("plates/telon") as Point[][]
  const ends = parts.flatMap((p) => [p[0], p.at(-1)!])
  // Every end but the two outer ones meets another end.
  const loose = ends.filter((e, i) => !ends.some((o, j) => i !== j && angular(e, o) * R < 12))
  assert.ok(loose.length <= 2, JSON.stringify(loose))
  const km = parts.reduce((sum, p) => sum + length(p), 0)
  assert.ok(km > 2500 && km < 3000, String(km))
})

test("names never cover each other nor what is blocked", () => {
  const { marks } = plateById.get("suspiro")!
  const bounds = { x: 0, y: 0, w: 900, h: 500 }
  const legend = { x: 0, y: 380, w: 200, h: 120 }
  const spots = marks.map((mark, i) => ({
    mark,
    x: 260 + (i % 4) * 90,
    y: 120 + Math.floor(i / 4) * 60,
    r: 6 + i,
    wide: 150,
    brief: 90,
  }))
  const labels = arrange(spots, bounds, 13, [legend])
  assert.ok(labels.length > 6)
  for (const [i, { box }] of labels.entries()) {
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= bounds.w && box.y + box.h <= bounds.h)
    assert.equal(overlap(box, legend), 0)
    for (const other of labels.slice(i + 1)) assert.equal(overlap(box, other.box), 0)
  }
})
