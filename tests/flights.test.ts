import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { unpack } from "../src/atlas.ts"
import { trackOf, routes } from "../src/flights/index.ts"
import { prose as spanish } from "../src/flights/prose.es.ts"
import { prose as english } from "../src/flights/prose.en.ts"
import { apart } from "../src/flights/track.ts"
import { MARGIN, CEILING, Pilot, SPEEDS, readSpot } from "../src/globe/pilot.ts"
import { CameraRig } from "../src/globe/camera.ts"
import { canopySurface, rockSurface } from "../src/globe/ground.ts"
import { hasVoid } from "../src/globe/tiles.ts"
import type { Position } from "../src/geo.ts"

const read = (name: string) => JSON.parse(readFileSync("public/atlas/" + name + ".json", "utf8"))
const atlas = unpack(read("countries"), read("borders"), {})

// Ridges up to three kilometres high, with walls as steep as real ones.
const ridges = ({ lon, lat }: Position) =>
  1.4 + 1.1 * Math.sin(lon * 170) * Math.cos(lat * 140) + 0.4 * Math.sin(lon * 610 + lat * 420)

test("every flight has a sourced note at each landmark, in both languages", () => {
  assert.equal(new Set(routes.map((r) => r.id)).size, routes.length)
  for (const { id, milestones } of routes) {
    assert.ok(existsSync("public/places/volar-" + id + ".webp"), id)
    for (const book of [spanish, english]) {
      assert.deepEqual(Object.keys(book[id]).sort(), milestones.map((m) => m.id).sort(), id)
      for (const note of Object.values(book[id])) {
        assert.ok(note.when && note.place && note.source && note.text.length > 60)
        assert.equal(new URL(note.link).protocol, "https:")
      }
    }
    for (const m of milestones) assert.equal(spanish[id][m.id].link, english[id][m.id].link)
  }
})

test("the tracks pass by their landmarks in order and turn gently", () => {
  for (const route of routes) {
    const track = trackOf(route, atlas)
    assert.ok(track.length > 20 && track.length < 60, route.id)
    let last = -1
    for (const m of route.milestones) {
      const km = track.nearest(m)
      assert.ok(apart(track.at(km), m) < 2.4, route.id + " misses " + m.id)
      assert.ok(km > last, route.id + " visits " + m.id + " out of order")
      last = km
    }
    for (let km = 1; km < track.length - 1; km += 0.5) {
      const turn = Math.abs(((track.bearing(km + 0.5) - track.bearing(km) + 540) % 360) - 180)
      assert.ok(turn < 100, route.id + " turns " + turn + " at " + km)
    }
  }
})

test("the automatic pilot reaches the end without touching the ground", () => {
  for (const route of routes) {
    const track = trackOf(route, atlas)
    const start = { ...track.at(0), bearing: track.bearing(0) }
    const pilot = new Pilot(start, { ground: ridges, country: () => "ESP" }, track)
    pilot.board()
    let seconds = 0
    for (; seconds < 900 && !pilot.snapshot().arrived; seconds += 0.05) {
      pilot.tick(50)
      assert.ok(pilot.snapshot().clearance > 0, route.id)
    }
    assert.ok(pilot.snapshot().arrived, route.id)
    assert.ok(pilot.ledger.km > track.length * 0.8)
  }
})

test("a reckless pilot cannot crash or leave the sky, and gets the way back", () => {
  const track = trackOf(routes[0], atlas)
  for (const speed of [SPEEDS.least, SPEEDS.usual, SPEEDS.most]) {
    const pilot = new Pilot(
      { ...track.at(0), bearing: 0 },
      { ground: ridges, country: () => undefined },
      track,
    )
    pilot.board()
    pilot.setSpeed(speed)
    let seed = 1
    for (let i = 0; i < 4000; i++) {
      if (i % 40 === 0) {
        seed = (seed * 48271) % 2147483647
        pilot.steer("keys", (seed % 200) / 100 - 1 || 0.1, i < 3000 ? -1 : 1)
      }
      pilot.tick(33)
      const { clearance, altitude, auto } = pilot.snapshot()
      assert.ok(clearance > MARGIN * 0.25, speed + " km/h: " + clearance)
      assert.ok(altitude < CEILING + 0.5)
      assert.ok(!auto)
    }
    pilot.release()
    pilot.handOver()
    assert.ok(pilot.snapshot().auto)
  }
})

test("a shared link restores the seat and rejects nonsense", () => {
  assert.deepEqual(readSpot("45.98,7.65,3200,-90"), { lat: 45.98, lon: 7.65, altitude: 3.2, bearing: -90 })
  for (const bad of [undefined, "", "1,2,3", "95,0,10,0", "1,900,10,0", "a,b,c,d"])
    assert.equal(readSpot(bad), undefined)
})

test("the seated camera sees what lies ahead at the centre and the horizon tilts with the wings", () => {
  const rig = new CameraRig()
  rig.resize(1000, 600)
  const seat = { lon: 7, lat: 46, altitude: 3, bearing: 0, pitch: 0, roll: 0, fov: 56 }
  rig.seat = () => seat
  rig.refresh()
  const height = seat.altitude * rig.projection.verticalScale
  const ahead = rig.projection.project(7, 46.05, height)
  assert.ok(ahead.visible && Math.abs(ahead.x - 500) < 1 && Math.abs(ahead.y - 300) < 4)
  assert.ok(rig.projection.project(7.02, 46.05, height).x > 600)
  seat.roll = 30
  rig.refresh()
  const left = rig.projection.project(6.98, 46.05, height),
    right = rig.projection.project(7.02, 46.05, height)
  assert.ok(right.y < left.y - 50, "banking right lifts the right side of the view")
})

test("rock and leaf textures repeat without a seam", () => {
  const size = 128
  for (const bytes of [rockSurface(size), canopySurface(size)]) {
    const step = (a: number, b: number) => Math.abs(bytes[a] - bytes[b])
    let seam = 0,
      inside = 0
    for (let y = 0; y < size; y++) {
      const row = y * size * 4
      seam += step(row + 2, row + (size - 1) * 4 + 2)
      for (let x = 0; x < size - 1; x++) inside += step(row + x * 4 + 2, row + x * 4 + 6) / (size - 1)
    }
    assert.ok(seam < inside * 1.8, seam + " against " + inside)
  }
})

test("height tiles with holes are recognised", () => {
  const land = new Uint8ClampedArray([128, 20, 0, 255, 127, 200, 0, 255])
  assert.equal(hasVoid({ w: 2, h: 1, rgba: land }, 14), false)
  assert.equal(
    hasVoid({ w: 2, h: 1, rgba: new Uint8ClampedArray([128, 20, 0, 255, 0, 0, 0, 255]) }, 14),
    true,
  )
  // The sea bed is real at the coarser levels.
  assert.equal(hasVoid({ w: 1, h: 1, rgba: new Uint8ClampedArray([110, 0, 0, 255]) }, 9), false)
})
