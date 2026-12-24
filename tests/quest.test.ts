import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { unpack, unpackAreas } from "../src/atlas.ts"
import { angular, R } from "../src/geo.ts"
import { unpackTime } from "../src/layers.ts"
import { distanceToPath } from "../src/geo.ts"
import { greenwichNoon, landmark, pageOf, reasons, rulersAt, sourcesOf } from "../src/quest/clues.ts"
import { readChallenge, writeChallenge } from "../src/quest/codec.ts"
import type { Mark } from "../src/quest/codec.ts"
import { threeLines } from "../src/quest/decoys.ts"
import { Game } from "../src/quest/game.ts"
import type { Crew } from "../src/quest/game.ts"
import {
  award,
  emptyLog,
  mergeLogs,
  note,
  pending,
  rankOf,
  readLog,
  readRun,
  shelfOf,
  streak,
} from "../src/quest/log.ts"
import type { Run } from "../src/quest/log.ts"
import { atlasVocabulary, redact } from "../src/quest/redact.ts"
import {
  campaigns,
  dailyRounds,
  dropPoint,
  endlessRound,
  freeRounds,
  hasLines,
  inRegion,
  levelOf,
  playable,
  today,
  years,
} from "../src/quest/rounds.ts"
import type { Round } from "../src/quest/rounds.ts"
import { awayFrom, linesScore, nearness, placeScore, yearScore } from "../src/quest/score.ts"
import type { RecordEntry } from "../src/records.ts"
import { closeness, routeOf, toleranceOf } from "../src/trace.ts"

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../public/${name}.json`, import.meta.url), "utf8"))
const atlas = unpack(read("atlas/countries"), read("atlas/borders"), read("atlas/landscapes"))
const areas = unpackAreas(read("atlas/areas"))
const book: Record<string, RecordEntry> = read("atlas/chronicles")
const known = atlasVocabulary(atlas, Object.values(book))
const all = playable(atlas)
const valid = (round: Round) =>
  round.kind === "year"
    ? years.includes(round.year)
    : all.some((b) => b.pair === round.pair) &&
      (round.kind === "place" || hasLines(atlas.borders[round.pair]))

test("most borders can be recovered and every one has a source to check", () => {
  assert.ok(all.length > 290, String(all.length))
  for (const border of all) {
    const sources = sourcesOf(border, book[border.pair])
    assert.ok(sources.length, border.pair)
    for (const { url } of sources) assert.match(url, /^https:\/\//)
  }
  for (const level of [1, 2, 3, 4, 5])
    assert.ok(all.filter((b) => levelOf(b) === level).length > 10, "level " + level)
})

test("visitors are dropped on the line itself", () => {
  for (const border of all)
    for (const variant of [0, 1, 2]) {
      const here = dropPoint(border, variant)
      const km = Math.min(...border.sections.map((s) => distanceToPath(here, s.points)))
      assert.ok(km < 3, border.pair + " " + km)
    }
})

test("crossed-out papers never name either neighbour", () => {
  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  for (const border of all) {
    for (const text of [border.note, ...book[border.pair].events.map(([, t]) => t)]) {
      const shown = redact(text, border, known)
      assert.equal(shown.map((p) => p.text).join(""), text, "nothing is lost")
      const legible = plain(shown.map((p) => (p.blot ? "#" : p.text)).join(""))
      for (const { name } of [border.a, border.b])
        assert.doesNotMatch(legible, new RegExp("(?<!\\p{L})" + plain(name) + "(?!\\p{L})", "u"), border.pair)
    }
    assert.ok(pageOf(border, book[border.pair], known, 1), border.pair)
  }
  const spain = redact("La corona española y Francia firmaron en Bayona.", atlas.borders["ESP-FRA"], known)
  assert.deepEqual(
    spain.filter((p) => p.blot).map((p) => p.text),
    ["española y Francia", "Bayona"],
  )
})

test("the English notes hide the neighbours too, and old maps match today's names", () => {
  const english = unpack(
    read("atlas/countries"),
    read("atlas/borders"),
    read("atlas/landscapes"),
    read("atlas/en/names"),
  )
  const words = atlasVocabulary(english, [])
  const list = playable(english)
  assert.deepEqual(
    list.map((b) => b.pair),
    all.map((b) => b.pair),
  )
  for (const border of list) {
    const shown = redact(border.note, border, words)
      .map((p) => (p.blot ? "#" : p.text))
      .join("")
    for (const { name } of [border.a, border.b]) assert.ok(!shown.includes(name), border.pair + " " + shown)
    assert.equal(reasons(english, border, words, 0).length, 3, border.pair)
  }
  const pyrenees = english.borders["ESP-FRA"]
  const map = unpackTime(1914, read("layers/time-1914"))
  assert.deepEqual(rulersAt(english, map.areas, dropPoint(pyrenees, 0), pyrenees), { names: [], same: 2 })
})

test("only one of the three reasons is true and the others are about something else", () => {
  for (const border of all) {
    const list = reasons(atlas, border, known, 0)
    assert.equal(list.length, 3, border.pair)
    assert.deepEqual(
      list.filter((r) => r.right).map((r) => r.border.pair),
      [border.pair],
    )
    assert.equal(new Set(list.map((r) => r.border.pair)).size, 3)
  }
})

test("invented lines share the ends and stay clearly apart from the real one", () => {
  for (const border of all.filter(hasLines)) {
    const route = routeOf(border)!
    const lines = threeLines(route, 1)
    assert.deepEqual(lines, threeLines(route, 1))
    assert.equal(lines.filter((l) => l.real).length, 1)
    for (const { points, real } of lines) {
      if (real) continue
      for (const [i, end] of [points[0], points.at(-1)!].entries()) {
        const [lon, lat] = i ? route.points.at(-1)! : route.points[0]
        assert.ok(angular({ lon: end[0], lat: end[1] }, { lon, lat }) * R < 1, border.pair)
      }
      const { share } = closeness(route, points)
      assert.ok(share < 0.72, border.pair + " " + share + " " + toleranceOf(route))
    }
  }
})

test("everyone gets the same daily stages, always valid and never repeated soon", () => {
  const now = today(new Date(2026, 11, 24, 23, 50))
  assert.equal(today(new Date(2026, 11, 24, 0, 5)), now)
  const first = new Set<string>()
  for (let day = now; day < now + 400; day++) {
    const rounds = dailyRounds(atlas, day)
    assert.deepEqual(rounds, dailyRounds(atlas, day))
    assert.equal(rounds.length, 5)
    assert.ok(rounds.every(valid), String(day))
    if (day < now + 30) first.add(JSON.stringify(rounds[4]))
  }
  assert.ok(first.size > 26, String(first.size))
})

test("routes, free expeditions and the endless one only use playable stages", () => {
  assert.equal(new Set(campaigns.map((c) => c.id)).size, campaigns.length)
  campaigns.forEach((c, i) => {
    assert.equal(c.rounds.length, 5)
    for (const round of c.rounds) assert.ok(valid(round), c.id + " " + JSON.stringify(round))
    assert.ok(c.needs <= i * 3, "it can be opened with the stars before it")
  })
  for (const region of [undefined, "europa", "africa", "asia", "america"] as const)
    for (const level of [1, 3, 5])
      for (let seed = 0; seed < 25; seed++) {
        const rounds = freeRounds(atlas, seed, { region, level, known: new Set() })
        assert.ok(rounds.every(valid))
        const pairs = rounds.flatMap((r) => (r.kind === "year" ? [] : [r.pair]))
        if (!region) assert.equal(new Set(pairs).size, pairs.length)
        if (region) for (const pair of pairs) assert.ok(inRegion(atlas.borders[pair], region))
      }
  const stages = Array.from({ length: 60 }, (_, n) => endlessRound(atlas, 77, n))
  assert.ok(stages.every(valid))
  const places = stages.flatMap((r) => (r.kind === "place" ? [r.pair] : []))
  assert.ok(new Set(places).size > places.length * 0.9)
})

test("points fall with distance, with help and with each mistake", () => {
  const border = atlas.borders["ESP-FRA"]
  assert.equal(nearness(10), 1)
  assert.ok(nearness(1300) > 0.48 && nearness(1300) < 0.52)
  const near = placeScore(border, { lon: 0.5, lat: 42.7 }, areas, true, 12, 12)
  assert.equal(near.total, 1000)
  const madrid = placeScore(border, { lon: -3.7, lat: 40.4 }, areas, true, 6, 12)
  assert.equal(madrid.country, 100)
  assert.ok(madrid.total < near.total && madrid.total > 750)
  const far = placeScore(border, { lon: 150, lat: -30 }, areas, false, 12, 12)
  assert.ok(far.total < 10)
  // Across the 180th meridian the way is short.
  assert.ok(awayFrom(atlas.borders["CHN-RUS"], { lon: -179, lat: 50 }).km < 4000)
  assert.deepEqual(
    [linesScore(1, false), linesScore(1, true), linesScore(2, false), linesScore(3, true)],
    [1000, 750, 350, 0],
  )
  assert.ok(
    yearScore(0, 0) > yearScore(1, 0) && yearScore(-1, 0) === yearScore(1, 0) && yearScore(9, 4) === 0,
  )
})

test("the sun, the names nearby and the map of 1914 tell the truth", () => {
  assert.equal(greenwichNoon(0), "12:00")
  assert.equal(greenwichNoon(90), "6:00")
  assert.equal(greenwichNoon(-75), "17:00")
  assert.equal(greenwichNoon(-179.9), "0:00")
  assert.ok(landmark(atlas, { lon: 86.9, lat: 27.9 })!.km < 60)
  const map = unpackTime(1914, read("layers/time-1914"))
  const border = atlas.borders["CZE-SVK"]
  const { names } = rulersAt(atlas, map.areas, dropPoint(border, 0), border)
  assert.deepEqual(names, ["Austria-Hungría"])
  const spain = rulersAt(atlas, map.areas, dropPoint(atlas.borders["ESP-FRA"], 0), atlas.borders["ESP-FRA"])
  assert.deepEqual(spain, { names: [], same: 2 })
})

test("challenge links keep the stages and the marks, hide the names and reject damage", () => {
  const rounds = dailyRounds(atlas, 20811)
  const marks = rounds.map((r, i): Mark => ({
    points: i * 250,
    ...(r.kind === "place"
      ? { flag: { lon: -179.99 + i * 80, lat: -56.12 + i * 20 } }
      : { choice: r.kind === "year" ? -500 : 2 }),
  }))
  const link = writeChallenge(1, rounds, marks)
  assert.match(link, /^[\w-]+$/)
  assert.ok(link.length < 120, String(link.length))
  for (const r of rounds)
    if (r.kind !== "year") assert.ok(!link.includes(r.pair.slice(0, 3)) || !link.includes(r.pair.slice(4)))
  const back = readChallenge(link, atlas)!
  assert.equal(back.title, "Expedición del día")
  assert.deepEqual(back.rounds, rounds)
  back.marks.forEach((m, i) => {
    assert.equal(m.points, marks[i].points)
    assert.equal(m.choice, marks[i].choice)
    const { flag } = marks[i]
    if (flag) assert.ok(Math.abs(m.flag!.lon - flag.lon) < 0.01 && Math.abs(m.flag!.lat - flag.lat) < 0.01)
  })
  for (let i = 0; i < link.length; i++) {
    const wrong = link.slice(0, i) + (link[i] === "A" ? "B" : "A") + link.slice(i + 1)
    const got = readChallenge(wrong, atlas)
    if (got) assert.ok(got.rounds.every(valid) && got.marks.every((m) => m.points <= 1000))
  }
  for (const text of ["", "x", link.slice(0, -1), link + "A", "A".repeat(500), "../../etc"])
    assert.equal(readChallenge(text, atlas), undefined, text.slice(0, 20))
})

test("borders that got away come back later and later", () => {
  const round: Round = { kind: "place", pair: "ESP-FRA", variant: 0 }
  let log = note(emptyLog(), round, 200, 100)
  assert.deepEqual(pending(log, 100), [])
  assert.deepEqual(pending(log, 101), ["ESP-FRA"])
  const days = [101]
  for (let i = 0; i < 6; i++) {
    log = note(log, round, 800, days.at(-1)!)
    const { due } = log.borders["ESP-FRA"]
    if (due === undefined) break
    days.push(due)
  }
  assert.deepEqual(
    days.slice(1).map((d, i) => d - days[i]),
    [3, 8, 19],
  )
  assert.deepEqual(pending(log, 9999), [], "learnt for good")
  assert.equal(note(emptyLog(), round, 900, 5).borders["ESP-FRA"].due, undefined)
})

test("progress survives damaged storage and joins copies without losses", () => {
  for (const raw of [
    undefined,
    null,
    3,
    [],
    {},
    { version: 2 },
    { version: 1, borders: [], daily: { 1: 4 } },
  ])
    assert.deepEqual(readLog(raw), emptyLog())
  const mine = note(emptyLog(), { kind: "place", pair: "ESP-FRA", variant: 0 }, 900, 10)
  const other = note(
    note(emptyLog(), { kind: "place", pair: "ESP-FRA", variant: 0 }, 300, 12),
    { kind: "year", year: 1914, variant: 0 },
    800,
    12,
  )
  const both = mergeLogs(mine, readLog(JSON.parse(JSON.stringify(other))))
  assert.equal(both.borders["ESP-FRA"].best, 900)
  assert.equal(both.years["1914"], 800)
  const log = {
    ...emptyLog(),
    daily: Object.fromEntries([5, 6, 7].map((d) => [d, { points: 1, marks: [] }])),
  }
  assert.deepEqual([streak(log, 7), streak(log, 8), streak(log, 9)], [3, 3, 0])
  const run = { mode: { kind: "daily", day: 9 }, rounds: dailyRounds(atlas, 9), marks: [] }
  assert.ok(readRun(run, atlas, 9))
  assert.equal(readRun(run, atlas, 10), undefined, "yesterday's expedition is over")
  assert.equal(
    readRun({ ...run, rounds: [{ kind: "place", pair: "XXX-YYY", variant: 0 }] }, atlas, 9),
    undefined,
  )
})

test("drawn borders join the collection and fill the ranks", () => {
  const log = note(emptyLog(), { kind: "place", pair: "LAO-THA", variant: 0 }, 720, 1)
  const shelf = shelfOf(atlas, log, { "ESP-FRA": { best: 0.9 }, "EGY-SDN": { best: 0.1 } })
  assert.deepEqual([...shelf.tiers].sort(), [
    ["ESP-FRA", 3],
    ["LAO-THA", 2],
  ])
  assert.deepEqual([shelf.perRegion.europa[0], shelf.perRegion.asia[0], shelf.perRegion.africa[0]], [1, 1, 0])
  assert.equal(rankOf(0).name, "Aprendiz")
  assert.equal(rankOf(all.length).next, undefined)
  const { fresh, log: after } = award({ log, shelf, day: 3 })
  assert.deepEqual(fresh, ["bandera"])
  assert.deepEqual(award({ log: after, shelf, day: 4 }).fresh, [])
})

const crew = (calls: string[] = []): Crew => ({
  areas: () => areas,
  drop: () => calls.push("drop"),
  loosen: (leash) => calls.push(leash ? "loosen " + Math.round(leash.range) : "free"),
  frame: () => calls.push("frame"),
  orbit: () => calls.push("orbit"),
  photo: () => "photo",
  records: async () => book,
  profiles: async () => {
    throw new Error("offline")
  },
  map: async (year) => unpackTime(year, read("layers/time-" + year)),
  tell: (text) => calls.push(text),
})

test("a whole expedition can be played, with help that costs supplies", async () => {
  const calls: string[] = []
  const run: Run = {
    mode: { kind: "free", level: 1 },
    rounds: [
      { kind: "place", pair: "ESP-FRA", variant: 0 },
      { kind: "lines", pair: "LAO-THA", variant: 1 },
      { kind: "year", year: 1914, variant: 0 },
    ],
    marks: [],
  }
  const game = new Game(atlas, run, crew(calls))
  const state = () => game.snapshotState()
  await game.open()
  assert.equal(state().stage, "intro")
  game.begin()
  assert.equal(state().stage, "field")
  assert.equal(state().supplies, 12)
  await game.buy("balloon")
  await game.buy("balloon")
  await game.buy("balloon")
  assert.equal(state().supplies, 10, "the balloon only goes up twice")
  await game.buy("height")
  assert.equal(state().supplies, 10, "a clue that fails is not charged")
  await game.buy("old")
  await game.buy("archive")
  assert.equal(state().supplies, 6)
  assert.ok(state().found.page)
  assert.ok(state().sketch.paths.length)
  game.guess()
  assert.deepEqual(state().sketch.paths, [], "the line would show the place on the globe")
  game.plant()
  assert.equal(state().stage, "globe", "without a flag there is nothing to plant")
  game.touch({ lon: 0.5, lat: 42.7 })
  game.plant()
  game.answer(state().reasons.findIndex((r) => r.right))
  assert.equal(state().stage, "reveal")
  assert.equal(state().points, 925)
  game.next()
  await new Promise((r) => setTimeout(r))
  game.begin()
  const real = state().candidates.findIndex((c) => c.real)
  game.choose((real + 1) % 3)
  assert.equal(state().stage, "lines")
  game.choose(real)
  assert.equal(state().points, 350)
  game.next()
  await new Promise((r) => setTimeout(r, 50))
  game.begin()
  game.touch({ lon: 16, lat: 48 })
  assert.deepEqual(
    state().asked.map((a) => a.name),
    ["Austria-Hungría"],
  )
  game.turnTo(years.indexOf(1914))
  game.date()
  assert.equal(state().points, 950)
  assert.ok(game.last)
  game.next()
  assert.equal(state().stage, "summary")
  assert.equal(game.total, 925 + 350 + 950)
  const duel = readChallenge(game.link().split("/")[2], atlas)!
  assert.deepEqual(duel.rounds, run.rounds)
  assert.equal(duel.title, "Expedición libre")
})

test("the endless expedition stops with the third tent", async () => {
  const run: Run = {
    mode: { kind: "endless", seed: 5 },
    rounds: [endlessRound(atlas, 5, 0)],
    marks: [],
    lives: 3,
  }
  const game = new Game(atlas, run, crew())
  for (let i = 0; i < 3; i++) {
    await game.open()
    game.begin()
    const { stage, candidates } = game.snapshotState()
    if (stage === "field") {
      game.guess()
      game.touch({ lon: -150, lat: -60 })
      game.plant()
      game.answer(game.snapshotState().reasons.findIndex((r) => !r.right))
    } else {
      candidates.forEach((c, j) => c.real || game.choose(j))
    }
    assert.equal(game.snapshotState().lives, 2 - i)
    game.next()
  }
  assert.equal(game.snapshotState().stage, "summary")
  assert.equal(run.marks.length, 3)
})
