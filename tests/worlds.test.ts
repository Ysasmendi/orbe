import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { unpack } from "../src/atlas.ts"
import { areasOf, calibrate, grow, meets, survey } from "../src/worlds/simulate.ts"
import type { Ground, Rules } from "../src/worlds/simulate.ts"
import { prepare, solve } from "../src/worlds/solve.ts"
import { everyChoice, judge, keyOf, natural, rulesOf, seedsOf } from "../src/worlds/rules.ts"
import { territories } from "../src/palette.ts"
import type { Origins } from "../src/worlds/rules.ts"
import { cleanName, firstPlan, readPlan, writePlan } from "../src/worlds/plan.ts"

const read = (path: string) => JSON.parse(readFileSync("public/" + path + ".json", "utf8"))
const origins: Origins = read("worlds/origins")
const codes = origins.seeds.map(([code]) => code)
const open: Rules = { climb: 0, river: 0, sea: 3, harbour: 200 }

/** A strip of land around the equator, with sea to the north and south. */
function island(change?: (x: number, y: number) => Partial<{ height: number; river: number; sea: boolean }>) {
  const w = 180,
    h = 90
  const ground: Ground = {
    w,
    h,
    height: new Float32Array(w * h),
    river: new Uint8Array(w * h),
    land: new Uint16Array(w * h),
  }
  for (let y = 38; y < 52; y++)
    for (let x = 70; x < 110; x++) {
      const { height = 0, river = 0, sea = false } = change?.(x, y) ?? {}
      const i = y * w + x
      ground.height[i] = height
      ground.river[i] = river
      ground.land[i] = sea ? 0 : 1
    }
  return ground
}
const west = { lon: -19, lat: 1, lead: 0 },
  east = { lon: 19, lat: 1, lead: 0 }
const frontier = (ground: Ground, owner: Uint16Array, y = 44) => {
  for (let x = 71; x < 110; x++) if (owner[y * ground.w + x] === 2) return x
  return -1
}

test("equal countries meet halfway on flat ground and a head start moves the border", () => {
  const ground = island()
  const { owner } = grow(ground, [west, east], open)
  assert.ok(Math.abs(frontier(ground, owner) - 90) <= 1)
  const [a, b] = areasOf(ground, owner, 2)
  assert.ok(Math.abs(a / b - 1) < 0.08)
  const early = grow(ground, [{ ...west, lead: 1000 }, east], open)
  const moved = frontier(ground, early.owner) - frontier(ground, owner)
  assert.ok(moved >= 2 && moved <= 3, "moved " + moved)
})

test("a mountain range attracts the border that forms next to it", () => {
  const range = island((x) => ({ height: x === 85 || x === 86 ? 4 : 0 }))
  const flat = frontier(range, grow(range, [west, east], open).owner)
  const steep = frontier(range, grow(range, [west, east], { ...open, climb: 400 }).owner)
  assert.ok(Math.abs(flat - 90) <= 1)
  assert.ok(steep >= 85 && steep <= 88, "at " + steep)
})

test("wide rivers and straits delay a country in the same way", () => {
  const river = island((x) => ({ river: x === 85 || x === 86 ? 255 : 0 }))
  assert.ok(frontier(river, grow(river, [west, east], { ...open, river: 900 }).owner) <= 88)
  const strait = island((x) => ({ sea: x === 85 || x === 86 }))
  assert.ok(frontier(strait, grow(strait, [west, east], { ...open, harbour: 1500 }).owner) <= 88)
})

test("calibration gives each country about the size it is asked for", () => {
  const ground = island()
  const total = areasOf(ground, grow(ground, [west, east], open).owner, 2).reduce((a, b) => a + b)
  const target = [total * 0.7, total * 0.3]
  const { seeds } = calibrate(ground, [west, east], target, open, 25)
  const [a] = areasOf(ground, grow(ground, seeds, open).owner, 2)
  assert.ok(Math.abs(a / total - 0.7) < 0.04)
})

test("two capitals in one cell both get a country", () => {
  const ground = island()
  const { owner } = grow(ground, [west, { ...west, lon: west.lon + 0.1 }], open)
  assert.ok(areasOf(ground, owner, 2).every((km2) => km2 > 0))
})

test("a survey finds neighbours and leaves room for the name", () => {
  const ground = island()
  const { owner } = grow(ground, [west, east], open)
  const [a, b] = survey(ground, owner, 2)
  assert.deepEqual([a.neighbours, b.neighbours], [[1], [0]])
  assert.ok(a.spot.lon < 0 && b.spot.lon > 0 && a.room > 1000)
  assert.equal(meets(ground, owner, [0, 0], 1, 2, 400), true)
  assert.equal(meets(ground, owner, [-15, 0], 1, 2, 400), false)
})

test("a founded country always survives and starts later than its hosts", () => {
  const ground = island()
  const founded = [{ lon: -12, lat: 0 }]
  const world = solve(ground, { seeds: [west, east], founded, rules: open, level: false })
  assert.ok(world.territories[2].km2 > 0)
  assert.ok(world.born[2] > 0)
  // The packed grid lends the coast to the sea, but not the open ocean.
  assert.ok(world.pixels[(37 * ground.w + 90) * 4] > 0)
  assert.equal(world.pixels[(20 * ground.w + 90) * 4], 0)
})

test("links keep the rules, the missing and the founded countries", () => {
  const known = (code: string) => codes.includes(code)
  assert.equal(writePlan(firstPlan), "#mundo/210")
  const plan = {
    choice: { mountains: 1, rivers: 0, sea: 1 },
    level: true,
    removed: ["FRA", "ESP"],
    founded: [
      { name: "Ñu_ñu / 7", lon: -3.7, lat: 40.38 },
      { name: "El Sur", lon: 0, lat: -33.02 },
    ],
  }
  assert.deepEqual(readPlan(writePlan(plan), known), plan)
  assert.deepEqual(readPlan("#mundo", known), firstPlan)
  assert.deepEqual(readPlan("#mundo/999/sin-XXX-/con_a_b_c/con_1", known), firstPlan)
  const cut = readPlan("#mundo/210/con_9900_-20000_%E4", known)
  assert.deepEqual(cut.founded, [{ name: "País nuevo", lat: 89, lon: -180 }])
  assert.equal(cleanName("  a\n b\u202e  "), "a b")
})

test("the shipped starting points are complete and repeat more borders than a flat Earth", () => {
  assert.equal(new Set(codes).size, codes.length)
  assert.ok(codes.length > 180 && codes.length < 240)
  for (const [, , lon, lat, colour, km2] of origins.seeds)
    assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && colour < territories.length && km2 > 0)
  for (const choice of everyChoice) assert.equal(origins.leads[keyOf(choice)].length, codes.length)
  const atlas = unpack(read("atlas/countries"), read("atlas/borders"))
  const fake = new Uint8Array(2048 * 1024)
  const ground = prepare({ w: 2048, h: 1024, height: fake, river: fake, codes }, read("atlas/areas"))
  // Without the images, today's own map must agree with itself.
  const today = ground.land.map((v) => (v > codes.length ? 0 : v))
  assert.ok(judge(atlas, ground, today, codes).share > 0.99)
  const plain = { mountains: 0, rivers: 0, sea: 0 }
  const { owner } = grow(ground, seedsOf(origins, plain, false), rulesOf(plain))
  const areas = areasOf(ground, owner, codes.length)
  assert.ok(areas.filter((km2) => !km2).length < 6)
  const large = origins.seeds.map((s, i) => [s[5], areas[i]]).filter(([km2]) => km2 > 300_000)
  const close = large.filter(([km2, now]) => Math.abs(now / km2 - 1) < 0.25)
  assert.ok(close.length > large.length * 0.85, close.length + " of " + large.length)
  assert.equal(natural.mountains, 2)
})
