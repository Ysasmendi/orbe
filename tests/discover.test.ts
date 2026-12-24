import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readdirSync } from "node:fs"
import { arrange, featureAt, featureSearch, isNew, pickOfDay, sections } from "../src/discover/model.ts"
import type { Feature } from "../src/discover/model.ts"

const folder = new URL("../src/features/", import.meta.url)
const names = readdirSync(folder).filter((name) => name.endsWith(".ts"))
const list: Feature[] = arrange(
  await Promise.all(names.map(async (name) => (await import(new URL(name, folder).href)).default)),
)

test("every feature can be listed, opened and illustrated", () => {
  for (const f of list) {
    assert.ok(names.includes(f.id + ".ts"), f.id + " must match its file name")
    assert.ok(Object.hasOwn(sections, f.section), f.id)
    assert.match(f.line, /[.?!]$/, f.id)
    assert.ok((f.items?.length ?? 0) <= 12, f.id)
    for (const { link, image } of [f, ...(f.items ?? [])]) {
      assert.match(link, /^#[a-z]/, f.id)
      if (image) assert.ok(existsSync(new URL("../public/" + image, import.meta.url)), image)
    }
  }
  assert.equal(new Set(list.map((f) => f.link)).size, list.length, "two features share an address")
})

test("features are found by title, synonym and suggested place", () => {
  const find = featureSearch(list)
  assert.equal(find("mundos posibles")[0].link, "#mundo")
  assert.ok(find("meteoritos").some((hit) => hit.feature.id === "capas"))
  assert.ok(find("roma").some((hit) => hit.link === "#relato/roma"))
  assert.deepEqual(find("mu"), [])
})

test("an address leads back to its feature", () => {
  assert.equal(featureAt(list, "#relato/roma/tiber")?.id, "relatos")
  assert.equal(featureAt(list, "#traza/ESP-FRA")?.id, "trazar")
  assert.equal(featureAt(list, "#nada"), undefined)
})

test("the daily suggestion changes every day and goes through all of them", () => {
  const seen = new Set<string>()
  let last = ""
  for (let day = 1; day <= 200; day++) {
    const { link } = pickOfDay(list, new Date(2026, 0, day, 12))!
    assert.notEqual(link, last)
    seen.add((last = link))
  }
  assert.ok(seen.size > list.length)
})

test("the new mark lasts thirty days", () => {
  const item = { ...list[0], since: "2026-12-24" }
  assert.equal(isNew(item, new Date("2026-12-30")), true)
  assert.equal(isNew(item, new Date("2027-02-01")), false)
})
