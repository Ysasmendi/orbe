import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { campaigns } from "../src/campaigns/data.ts"
import { armada } from "../src/campaigns/antiquity.ts"
import { ruler, smooth } from "../src/campaigns/model.ts"
import type { Ground } from "../src/campaigns/model.ts"
import { words as en } from "../src/campaigns/words.en.ts"
import { words as es } from "../src/campaigns/words.es.ts"
import { epochById } from "../src/epochs.ts"

const maps = new Map<string, Set<string>>()
const territories = (map: string) => {
  let names = maps.get(map)
  if (!names) {
    const file = `public/layers/time-${map}.json`
    assert.ok(existsSync(file), file)
    maps.set(map, (names = new Set(Object.keys(JSON.parse(readFileSync(file, "utf8")).areas))))
  }
  return names
}

test("the legend names every colour of a campaign", () => {
  for (const { id, sides, stages, before } of campaigns) {
    const roads = stages.flatMap((s) => [...(s.legs ?? []), ...(s.marks ?? [])])
    for (const { side } of roads) assert.ok(!side || sides[side], `${id} does not name ${side}`)
    for (const ground of [before, ...stages.map((s) => s.ground)])
      for (const side of ["own", "foe", "third"] as const)
        if (ground?.[side]) assert.ok((ground.called ?? sides)[side], `${id}, ${ground.map}: ${side}`)
  }
})

test("every campaign and stage has its text, its sources and something to look at", () => {
  for (const words of [es, en]) {
    assert.deepEqual(Object.keys(words).sort(), campaigns.map((c) => c.id).sort())
    for (const { id, stages } of campaigns)
      assert.deepEqual(
        Object.keys(words[id].stages),
        stages.map((s) => s.id),
        id,
      )
  }
  for (const { id, stages, twin, related } of campaigns) {
    for (const other of [twin, related]) assert.ok(!other || campaigns.some((c) => c.id === other), other)
    for (const [i, stage] of stages.entries()) {
      const where = id + "/" + stage.id
      assert.ok(stage.links.length && stage.links.every((l) => /^https:\/\//.test(l)), where)
      assert.ok(stage.marks?.length, where)
      assert.ok(i === 0 || stage.when >= stages[i - 1].when, where + " goes back in time")
      // Whatever is debated says what the debate is about.
      if (stage.trust === "debated") {
        const { doubt } = es[id].stages[stage.id]
        assert.ok(doubt || stage.legs?.some((l) => l.loose), where)
      }
    }
  }
})

test("the colours only name territories that the map really has", () => {
  const check = (ground: Ground | undefined, where: string) => {
    if (!ground) return
    const names = territories(ground.map)
    assert.ok(epochById.has(ground.map), ground.map)
    const seen = new Set<string>()
    for (const tone of ["own", "foe", "third", "fresh"] as const)
      for (const name in ground[tone]) {
        assert.ok(names.has(name), `${where}: ${ground.map} has no ${name}`)
        assert.ok(!seen.has(name), where + " paints twice " + name)
        seen.add(name)
      }
  }
  for (const c of campaigns) {
    check(c.before, c.id)
    for (const stage of c.stages) check(stage.ground, c.id + "/" + stage.id)
  }
})

test("routes stay on the Earth, and widths match their points", () => {
  for (const { id, stages, widest } of campaigns)
    for (const stage of stages) {
      for (const { points, force } of stage.legs ?? []) {
        const where = id + "/" + stage.id
        assert.ok(points.length > 1, where)
        for (const [lon, lat] of points) assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 85, where)
        for (let i = 1; i < points.length; i++)
          assert.ok(Math.abs(points[i][0] - points[i - 1][0]) < 60, where + " jumps")
        if (force) {
          assert.equal(force.length, points.length, where)
          assert.ok(widest && Math.max(...force) <= widest, where)
        }
      }
    }
})

test("the figures that add up, add up", () => {
  assert.equal(armada, 1186)
  const russia = campaigns.find((c) => c.id === "rusia")!
  const sum = (stage: string, end: boolean) =>
    russia.stages
      .find((s) => s.id === stage)!
      .legs!.reduce((total, { force }) => total + force!.at(end ? -1 : 0)!, 0)
  assert.equal(sum("niemen", false), 422)
  assert.equal(sum("despues", true), 10)
})

test("the ruler keeps the order and leaves room for a finger", () => {
  for (const { id, stages } of campaigns) {
    const at = ruler(stages)
    assert.ok(at[0] >= 0 && at.at(-1)! <= 1 + 1e-9, id)
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.04, id + " " + i)
  }
})

test("a smooth route passes through every place", () => {
  const points: [number, number][] = [
    [0, 0],
    [4, 3],
    [9, 1],
  ]
  const curve = smooth(points)
  for (const [lon, lat] of points) assert.ok(curve.some(([x, y]) => Math.hypot(x - lon, y - lat) < 1e-9))
})
