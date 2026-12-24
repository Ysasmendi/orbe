import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { audible } from "../src/ambience.ts"
import { Journey, keyAt, modes, sing, thickness } from "../src/journey.ts"
import { Places, sense, travel } from "../src/places.ts"
import { atRest } from "../src/score.ts"
import type { SoundLocation } from "../src/score.ts"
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

const flat = { lon: -60, lat: -3, range: 120, height: 0.05, moving: false, green: 1, offshore: false }
const ridge = Array.from({ length: 48 }, (_, i) => 1 + 3 * Math.abs(Math.sin(i / 5)) + (i % 7) * 0.1)
const alps = { ...flat, lon: 8, lat: 46, height: 2.6, green: 0.3, profile: ridge }
const plain = { ...flat, profile: Array.from({ length: 48 }, (_, i) => 0.05 + i * 0.0005) }
const sea = { ...flat, lon: -150, offshore: true, height: 0, green: 0, profile: Array(48).fill(0) }
const bank = JSON.parse(readFileSync("public/music/samples.json", "utf8")) as Record<string, number[][]>
const perform = (scene: SoundLocation, bars = 48, journey = new Journey()) =>
  Array.from({ length: bars }, () => journey.next(scene))

test("the melody draws the relief: it follows the heights, and mountains move more than plains", () => {
  for (const beats of [3, 4, 5]) {
    const line = sing(ridge, beats)
    const heard = Array<number>(beats * 4).fill(0)
    for (const t of line) heard.fill(t.degree, t.start, t.start + t.length)
    // Correlation between the height of the land and of the sounding note.
    const land = heard.map((_, i) => ridge[Math.floor(((i + 0.5) / heard.length) * 48)])
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
    const [a, b] = [mean(heard), mean(land)]
    const sum = (f: (i: number) => number) => heard.reduce((x, _, i) => x + f(i), 0)
    const r =
      sum((i) => (heard[i] - a) * (land[i] - b)) /
      Math.sqrt(sum((i) => (heard[i] - a) ** 2) * sum((i) => (land[i] - b) ** 2))
    assert.ok(r > 0.5, beats + " beats: " + r.toFixed(2))
    const calm = sing(plain.profile, beats)
    const ambit = (tones: typeof line) =>
      Math.max(...tones.map((t) => t.degree)) - Math.min(...tones.map((t) => t.degree))
    assert.ok(ambit(line) > ambit(calm) && line.length > calm.length)
    assert.ok(sing(sea.profile, beats).length >= 3)
  }
})

test("a turn around the world passes through twelve keys, each a fifth from the last", () => {
  const keys = Array.from({ length: 13 }, (_, i) => keyAt(-180 + i * 30))
  assert.equal(new Set(keys).size, 12)
  assert.equal(keys[0], keys[12])
  for (let i = 1; i < 13; i++) assert.equal((keys[i] - keys[i - 1] + 12) % 12, 7)
})

test("the living score is playable, in tune with its chords and the same on every visit", () => {
  const scenes: SoundLocation[] = [
    alps,
    plain,
    sea,
    { ...atRest, lon: 18, profile: ridge },
    { ...alps, hour: 0 },
    { ...plain, lat: 78, surface: "snow" },
    { ...plain, dry: 1, green: 0 },
    { ...alps, moving: true },
    { ...alps, year: 100 },
  ]
  for (const scene of scenes) {
    const bars = perform(scene)
    assert.deepEqual(bars, perform(scene))
    for (const { notes, seconds, plan } of bars) {
      assert.ok(seconds > 2 && seconds < 7)
      const { scale } = modes[plan.mode]
      for (const n of notes) {
        assert.ok(n.time >= 0 && n.time < seconds && n.seconds > 0 && n.level > 0 && n.level < 1)
        assert.ok(n.pitch >= 24 && n.pitch < 100, n.part + " " + n.pitch)
        assert.ok(bank[n.part] || ["pedal", "halo", "impact", "swell"].includes(n.part))
        if (["drum", "cymbal", "swell"].includes(n.part) || plan.pivot) continue
        assert.ok(scale.includes((n.pitch - plan.tonic + 120) % 12), n.part + " leaves the scale")
      }
      for (const t of plan.line) {
        if (t.start % plan.beats) continue
        const step = (((t.degree - plan.chords[t.start / plan.beats]) % 7) + 7) % 7
        assert.ok([0, 2, 4].includes(step))
      }
    }
  }
})

test("each era only has the instruments that already existed", () => {
  const parts = (year?: number) =>
    new Set(perform({ ...alps, year }).flatMap((b) => b.notes.map((n) => n.part)))
  const ancient = parts(-300)
  for (const late of ["violin", "cello", "piano", "horn", "celloShort", "trombone"] as const)
    assert.ok(!ancient.has(late), late)
  assert.ok(ancient.has("flute") || ancient.has("harp"))
  assert.ok(parts(1600).has("cello") && !parts(1600).has("horn"))
  assert.ok(parts().has("horn") && parts().has("celloShort"))
  assert.ok(thickness(-300) < thickness(1500) && thickness(1500) < thickness())
})

test("a flight changes the score at once, and the next place recalls the last one", () => {
  const journey = new Journey()
  perform(alps, 6, journey)
  const [leaving] = perform({ ...alps, moving: true }, 1, journey)
  assert.equal(leaving.plan.section, "vuelo")
  perform({ ...alps, moving: true }, 1, journey)
  const there = perform(plain, 24, journey)
  assert.equal(there[0].plan.section, "llegada")
  assert.equal(there[0].plan.chapter, 1)
  assert.ok(there[0].plan.arriving)
  assert.ok(there.some((b) => b.plan.section === "recuerdo"))
})

test("the ambience knows coasts, rivers, forests and deserts", () => {
  const grid = (w: number, h: number, paint: (x: number, y: number) => number[]) => {
    const rgba = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgba.set(paint(x, y), 4 * (y * w + x))
    return { w, h, rgba }
  }
  // Land to the east of Greenwich, sea to the west, a river along 10° E.
  const places = new Places(
    grid(720, 360, (x) => (x >= 360 ? [255, 0, 64, 255] : [0, 0, 0, 255])),
    grid(720, 360, (x) => (x === 380 ? [255, 255, 255, 255] : [0, 0, 0, 255])),
  )
  const listen = (lon: number, bearing = 0): SoundLocation => {
    const pose = { lon, lat: 40, range: 100, bearing }
    return { ...pose, ...sense(pose, () => 0.2, places), height: 0.2, moving: false }
  }
  const coast = listen(0.05)
  assert.ok(coast.shore! < -0.5 && listen(0.05, 180).shore! > 0.5)
  assert.ok(audible(coast).includes("olas"))
  assert.ok(audible(listen(10.2)).includes("río") && !audible(listen(30)).includes("río"))
  assert.ok(audible(listen(30)).includes("pájaros"))
  assert.ok(audible({ ...listen(30), hour: 0 }).includes("grillos"))
  assert.ok(audible(listen(-30)).includes("mar abierto"))
  const away = travel({ lon: 0, lat: 0 }, 90, 1000)
  assert.ok(Math.abs(away.lon - 8.993) < 0.01 && Math.abs(away.lat) < 0.001)
})
