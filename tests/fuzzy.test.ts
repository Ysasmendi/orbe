import test from "node:test"
import assert from "node:assert/strict"
import { distance, spelling } from "../src/fuzzy.ts"

test("counts slips of the finger", () => {
  assert.equal(distance("everest", "everest"), 0)
  assert.equal(distance("evereset", "everest"), 1)
  assert.equal(distance("eveerst", "everest"), 1)
  assert.equal(distance("imalaya", "himalaya"), 1)
  assert.equal(distance("teide", "kilimanjaro"), 3)
})

test("repairs only the words it does not know", () => {
  const repair = spelling(["El Himalaya", "Kilimanjaro", "España", "Francia", "Portugal"])
  assert.equal(repair("imalaya"), "himalaya")
  assert.equal(repair("Kilimanyaro"), "kilimanjaro")
  assert.equal(repair("espana frnacia"), "espana francia")
  assert.equal(repair("España Francia"), undefined)
  assert.equal(repair("1914"), undefined)
  assert.equal(repair("xyzxyzxyz"), undefined)
})
