import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { angular, geographic, R, wrap } from "../src/geo.ts"
import { readStars } from "../src/globe/stars.ts"
import { SkyClock, readSky } from "../src/sky/clock.ts"
import {
  centralEclipses,
  centralLine,
  dayAt,
  eclipseAt,
  heavensAt,
  moonAt,
  seasonsOf,
  shadowCentre,
} from "../src/sky/ephemeris.ts"
import { almanac, atlasLight, daylight, solarHour } from "../src/sky/heavens.ts"
import { eclipsePlaces, seasonText } from "../src/sky/text.ts"

const near = (value: number, expected: number, margin: number) =>
  assert.ok(Math.abs(value - expected) <= margin, value + " is not within " + margin + " of " + expected)

test("the sun stands over the tropics at the solstices and over the equator at the equinoxes", () => {
  const [march, june, september, december] = seasonsOf(2027).map((ms) => geographic(...heavensAt(ms).sun).lat)
  near(march, 0, 0.01)
  near(june, 23.44, 0.01)
  near(september, 0, 0.01)
  near(december, -23.44, 0.01)
  // The short formula used by the default light agrees with the ephemeris.
  for (const day of [3, 90, 181, 266, 340]) {
    const ms = Date.UTC(2027, 0, day, 5, 40)
    const { sun, aries } = heavensAt(ms)
    const exact = geographic(...sun),
      quick = almanac(ms)
    near(quick.dec, exact.lat, 0.03)
    near(wrap(quick.lon - exact.lon), 0, 0.03)
    near(wrap(quick.aries - aries), 0, 0.02)
  }
})

test("atlas light keeps the solar hour of the centre and the stars of the day", () => {
  for (const [lon, hour] of [
    [18, 15],
    [-170, 6.5],
    [175, 23],
  ]) {
    const { sun } = atlasLight(lon + 15 * (12 - hour), Date.UTC(2026, 11, 24))
    near(solarHour(sun, lon), hour, 1e-6)
  }
  near(daylight(0, 0), 12.11, 0.02)
  assert.equal(daylight(80, 23.4), 24)
  assert.equal(daylight(-80, 23.4), 0)
})

test("the eclipse of August 2027 follows its published path", () => {
  const eclipse = centralEclipses(Date.UTC(2027, 6, 1), 1)[0]
  assert.equal(eclipse.kind, "total")
  // NASA: greatest eclipse at 10:06:50 UT, 25.5° N 33.2° E.
  near(eclipse.peak, Date.UTC(2027, 7, 2, 10, 6, 50), 40_000)
  assert.ok(angular(eclipse.place!, { lat: 25.5, lon: 33.2 }) * R < 15)
  assert.ok(angular(shadowCentre(eclipse.peak)!, eclipse.place!) * R < 15)
  const line = centralLine(eclipse.peak)
  assert.ok(line.length > 80)
  assert.ok(line.some(([lon, lat]) => angular({ lon, lat }, { lat: 25.7, lon: 32.64 }) * R < 80))
  assert.equal(eclipseAt({ lat: 25.7, lon: 32.64 }, eclipse.peak)?.share, 1)
  assert.equal(eclipseAt({ lat: 35.89, lon: -5.32 }, eclipse.peak)?.share, 1)
  const madrid = eclipseAt({ lat: 40.42, lon: -3.7 }, eclipse.peak)!.share
  assert.ok(madrid > 0.8 && madrid < 0.95, String(madrid))
  assert.equal(eclipseAt({ lat: -34, lon: -151 }, eclipse.peak), undefined)
  assert.ok(moonAt(eclipse.peak).share < 0.001)
})

test("sunrise and sunset match a summer day in Madrid and the polar night", () => {
  const { rise, set } = dayAt({ lat: 40.42, lon: -3.7 }, Date.UTC(2027, 5, 21, 12))
  near(rise!, Date.UTC(2027, 5, 21, 4, 45), 3 * 60000)
  near(set!, Date.UTC(2027, 5, 21, 19, 49), 3 * 60000)
  assert.deepEqual(dayAt({ lat: 78, lon: 15 }, Date.UTC(2027, 5, 21, 12)), {
    rise: undefined,
    set: undefined,
    high: true,
  })
  assert.equal(dayAt({ lat: 78, lon: 15 }, Date.UTC(2027, 11, 21, 12)).high, false)
})

test("the clock plays, stops being live and restores a shared sky", () => {
  const clock = new SkyClock(Date.UTC(2027, 7, 2, 10, 6))
  assert.ok(clock.line.length > 80)
  clock.play(true, 60)
  clock.tick(1000)
  assert.equal(clock.snapshot().time, Date.UTC(2027, 7, 2, 11, 6))
  const link = clock.link({ lat: 25.5, lon: 33.2, range: 16000 })
  assert.equal(link, "#cielo/2027-08-02T11:06Z/25.50,33.20,16000")
  assert.deepEqual(readSky(link), {
    time: clock.snapshot().time,
    view: { lat: 25.5, lon: 33.2, range: 16000 },
  })
  clock.set(Date.UTC(2027, 7, 20))
  assert.equal(clock.line.length, 0)
  assert.equal(new SkyClock().link({ lat: 0, lon: 0, range: 1 }), "#cielo")
  for (const bad of [
    "#cielo",
    "#cielo/ayer",
    "#cielo/2027-99-99T10:00Z/1,2",
    "#cielo/3000-01-01T00:00Z/x,2,3",
  ])
    assert.deepEqual(readSky(bad), { time: undefined, view: undefined })
})

test("every moment on the list has its text", () => {
  const moments = new SkyClock(0).moments(Date.UTC(2026, 11, 24))
  assert.equal(moments.length, 10)
  for (const { id, kind } of moments)
    assert.ok(kind === "total" || kind === "annular" ? eclipsePlaces[id.slice(8)] : seasonText[id], id)
})

test("the star catalogue starts with Sirius", () => {
  const file = readFileSync(new URL("../public/earth/stars.bin", import.meta.url))
  const { position, look, count } = readStars(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
  )
  assert.ok(count > 13000)
  const { lon, lat } = geographic(position[0], position[1], position[2])
  near(lon, 101.29, 0.05)
  near(lat, -16.72, 0.05)
  near(look[0], -1.44, 0.03)
})
