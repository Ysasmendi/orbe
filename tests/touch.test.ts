import assert from "node:assert/strict"
import test from "node:test"

// The module asks the browser about the screen as it loads.
Object.assign(globalThis, { matchMedia: () => ({ matches: false }) })
const { restingSnap } = await import("../src/touch.ts")
const sizes = { peek: 124, half: 370, full: 700 }

test("a panel rests at the nearest height when it is let go", () => {
  assert.equal(restingSnap(380, 0, "half", sizes), "half")
  assert.equal(restingSnap(600, 0, "half", sizes), "full")
  assert.equal(restingSnap(200, 0, "half", sizes), "peek")
  assert.equal(restingSnap(130, 0, "peek", sizes), "peek")
})
test("a flick changes the height even when it is short", () => {
  assert.equal(restingSnap(385, 0.6, "half", sizes), "full")
  assert.equal(restingSnap(350, -0.6, "half", sizes), "peek")
  assert.equal(restingSnap(690, -0.6, "full", sizes), "half")
  assert.equal(restingSnap(130, 0.6, "peek", sizes), "half")
})
test("only the strip closes, or a panel dragged past it", () => {
  assert.equal(restingSnap(120, -0.6, "peek", sizes), "closed")
  assert.equal(restingSnap(200, -3, "half", sizes), "peek")
  assert.equal(restingSnap(40, 0, "half", sizes), "closed")
})
