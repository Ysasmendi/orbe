import test from "node:test"
import assert from "node:assert/strict"
import { placeIn } from "../src/steps.ts"

test("only another place is a step back", () => {
  const same = (a: string, b: string) => assert.equal(placeIn(a), placeIn(b))
  const other = (a: string, b: string) => assert.notEqual(placeIn(a), placeIn(b))
  same("#tiempo/1914/48.2,16.37,2200,0,0", "#tiempo/1919/40,10,2200,0,0/comparar")
  same("#vuelo/ESP-FRA/0", "#vuelo/ESP-FRA/306.300/1,0,1")
  same("#viaje/everest", "#viaje/everest/amanecer")
  same("#relato/roma/tiber", "#relato/roma/adriano")
  other("", "#pais/ESP")
  other("#pais/ESP", "#pais/FRA")
  other("#capa/active/a", "#capa/active/b")
  other("#frontera/ESP-FRA", "#vuelo/ESP-FRA/0")
})
