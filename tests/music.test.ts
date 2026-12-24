import assert from "node:assert/strict"
import { test } from "node:test"
import { onSoften, softening, softenMusic } from "../src/soften.ts"

test("the music stays low until the last overlapping voice ends", () => {
  const heard: number[] = []
  const stop = onSoften((level) => heard.push(level))
  const first = softenMusic(0.4)
  const second = softenMusic(0.2)
  assert.equal(softening(), 0.2)
  second()
  assert.equal(softening(), 0.4)
  second()
  assert.equal(softening(), 0.4)
  first()
  assert.equal(softening(), 1)
  assert.deepEqual(heard, [1, 0.4, 0.2, 0.4, 1])
  stop()
  softenMusic()()
  assert.equal(heard.length, 5)
})
