import assert from "node:assert/strict"
import test from "node:test"
import { Pacer, paces } from "../src/globe/pace.ts"

/** Moves the map for a while on a device with a cost per pixel. */
function drive(pacer: Pacer, frames: number, cost: (scale: number) => number) {
  for (let i = 0; i < frames; i++) pacer.frame(cost(pacer.scale))
}
const vsync = (ms: number) => Math.max(16.7, ms)

test("a fast device always moves the full picture", () => {
  const pacer = new Pacer()
  drive(pacer, 2000, () => 16.7)
  assert.equal(pacer.level, 0)
})

test("a modest device drops pixels until the movement is smooth", () => {
  const levels: number[] = []
  const pacer = new Pacer(0, (level) => levels.push(level))
  const cost = (scale: number) => vsync(6 + 34 * scale * scale)
  drive(pacer, 300, cost)
  assert.ok(pacer.level > 0)
  assert.ok(cost(pacer.scale) < 28)
  assert.deepEqual(levels.length > 0, true)
})

test("a very slow device reaches the lightest level within a few frames", () => {
  const pacer = new Pacer()
  drive(pacer, 24, (scale) => 30 + 220 * scale * scale)
  assert.equal(pacer.level, paces.length - 1)
})

test("a screen capped at 30 images per second keeps its sharpness", () => {
  const pacer = new Pacer()
  drive(pacer, 2000, () => 33.3)
  assert.equal(pacer.level, 0)
})

test("a device that recovers gets its pixels back, without swinging", () => {
  const pacer = new Pacer(2)
  drive(pacer, 400, () => 16.7)
  assert.equal(pacer.level, 0)
  // Here the full picture never fits, so each failed try waits longer.
  let changes = 0
  const edge = new Pacer(1, () => changes++)
  drive(edge, 6000, (scale) => (scale === 1 ? 34 : 16.7))
  assert.ok(changes <= 14, "changes: " + changes)
})

test("pauses and damaged settings do not confuse it", () => {
  assert.equal(new Pacer(9).level, 0)
  assert.equal(new Pacer(NaN).level, 0)
  const pacer = new Pacer()
  for (let i = 0; i < 200; i++) pacer.frame(i % 10 ? 16.7 : 5000)
  assert.equal(pacer.level, 0)
})
