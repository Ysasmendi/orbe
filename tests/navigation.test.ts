import { test } from "node:test"
import assert from "node:assert/strict"
import { angular } from "../src/geo.ts"
import { CameraRig, MAX_TILT, MIN_RANGE } from "../src/globe/camera.ts"
import { TouchPair, Trackpad } from "../src/globe/navigation.ts"

const close = (a: number, b: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`)
const scroll = (x: number, y: number, timeStamp = 0) => ({
  deltaX: x,
  deltaY: y,
  timeStamp,
  deltaMode: 0,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
})

test("trackpad axes stay independent with diagonal noise, browser remapping and wheel units", () => {
  const pad = new Trackpad()
  assert.equal(pad.read(scroll(0, 0), 800), undefined)
  assert.deepEqual(pad.read(scroll(100, 4), 800), { turn: 24, tilt: 0 })
  assert.deepEqual(pad.read(scroll(12, 13, 16), 800), { turn: 2.88, tilt: 0 })
  assert.deepEqual(pad.read(scroll(0, -50, 20), 800), { zoom: Math.exp(-0.135) })
  assert.deepEqual(pad.read(scroll(11, 10, 40), 800), { zoom: Math.exp(10 * 0.0027) })
  assert.deepEqual(pad.read(scroll(11, 10, 500), 800), { turn: 11 * 0.24, tilt: 0 })
  const tilt = pad.read({ ...scroll(0, -80), shiftKey: true }, 800)
  assert.deepEqual(tilt, { turn: 0, tilt: 80 * 0.14 })
  assert.deepEqual(pad.read({ ...scroll(-80, 0), shiftKey: true }, 800), tilt)
  assert.deepEqual(pad.read({ ...scroll(0, -50), altKey: true }, 800), { turn: -12, tilt: 0 })
  assert.deepEqual(pad.read({ ...scroll(33, 8), ctrlKey: true }, 800), { zoom: Math.exp(0.08) })
  assert.deepEqual(pad.read({ ...scroll(0, -3), deltaMode: 1 }, 800), { zoom: Math.exp(-66 * 0.0027) })
  assert.deepEqual(pad.read({ ...scroll(0, 1), deltaMode: 2 }, 800), { zoom: Math.exp(0.73) })
})

test("two-finger tilt is independent of pinch, rotation and the order of the contacts", () => {
  const a = { x: 122, y: 153 },
    b = { x: 230, y: 149 }
  for (const [first, second] of [
    [a, b],
    [b, a],
  ]) {
    const tilt = new TouchPair(first, second)
    assert.equal(tilt.update({ ...first, y: first.y - 12 }, second), undefined)
    const move = tilt.update({ ...first, y: first.y - 12 }, { ...second, y: second.y - 12 })
    close(move!.tilt!, 3.84)
    const more = tilt.update({ ...first, y: first.y - 32 }, { ...second, y: second.y - 28 })
    close(more!.tilt!, 5.76)
    const pinch = new TouchPair(first, second)
    const change = pinch.update({ ...first, y: first.y - 13 }, { ...second, y: second.y + 13 })!
    assert.ok(change.factor! < 1)
    assert.ok(Math.abs(change.rotation!) > 10)
    assert.equal(change.tilt, undefined)
    assert.deepEqual(change.from, change.to)
  }
  const seam = new TouchPair({ x: 100, y: 0 }, { x: 0, y: 5 })
  const wrapped = seam.update({ x: 100, y: 6 }, { x: 0, y: -1 })!
  assert.ok(Math.abs(wrapped.rotation!) < 10)
})

test("turning during a flight takes control, stays on target and respects tilt bounds across scales", () => {
  const rig = new CameraRig()
  rig.resize(1412, 880)
  rig.fly({ lon: 50, lat: 50, span: 680 })
  const origin = { ...rig.pose }
  rig.turnBy(160, 20)
  rig.turnBy(70, 55)
  assert.equal(rig.flying, undefined)
  for (let i = 0; i < 100; i++) rig.tick(i * 16, 16)
  close(rig.pose.bearing, -130)
  close(rig.pose.tilt, 75)
  close(angular(rig.pose, origin), 0)
  close(rig.pose.range, rig.home)
  rig.turnBy(9, 25)
  rig.zoomBy(1e-6)
  for (let i = 0; i < 160; i++) rig.tick(1600 + i * 16, 16)
  close(rig.pose.bearing, -121)
  close(rig.pose.tilt, MAX_TILT)
  close(rig.pose.range, MIN_RANGE)
  close(angular(rig.pose, origin), 0)
  rig.reducedMotion = true
  rig.turnBy(121, -500)
  rig.tick(4500, 16)
  close(rig.pose.tilt, 0)
  close(rig.pose.bearing, 0)
  rig.turnBy(42, 23)
  rig.cancel()
  rig.tick(4600, 16)
  close(rig.pose.tilt, 0)
  close(rig.pose.bearing, 0)
})

test("a pinch can rotate and translate around the same point while the information sheet is open", () => {
  const rig = new CameraRig()
  rig.resize(1366, 800)
  rig.reducedMotion = true
  rig.sheet = true
  rig.fly({ lon: 179.98, lat: 32, span: 211 }, 35, 18)
  rig.tick(0, 16)
  const from = { x: rig.projection.cx + 72, y: rig.projection.cy + 35 }
  const to = { x: from.x - 31, y: from.y - 10 }
  const place = rig.projection.pick(from)!
  const range = rig.pose.range
  rig.pinch(0.85, to, 28, from)
  close(angular(place, rig.projection.pick(to)!), 0, 1e-5)
  close(rig.pose.range, range * 0.85)
  close(rig.pose.tilt, 35)
  close(rig.pose.bearing, -10)
})

test("camera focus is visible beside narrow cards and above phone sheets", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [768, 1024],
    [1180, 760],
    [1440, 900],
  ]) {
    const rig = new CameraRig()
    rig.reducedMotion = true
    rig.resize(w, h)
    rig.sheet = true
    rig.fly({ lon: 0.47, lat: 42.71, span: 188 }, 60, 30)
    rig.tick(0, 16)
    const target = rig.projection.project(0.47, 42.71)
    const width = (rig.projection.focal * 188) / rig.pose.range
    if (w < h && w < 730) {
      assert.ok(target.y > 60 && target.y < h * 0.56 - 18)
      assert.ok(target.x > 0 && target.x < w - 110)
    } else {
      const sheet = w < 730 ? 256 : Math.min(284, Math.max(264, w * 0.22))
      assert.ok(target.x - width / 2 > sheet + 12)
      assert.ok(target.x + width / 2 < w - 56)
    }
  }
})
