import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"
import { unpack } from "../src/atlas.ts"
import { angular, R, wrap } from "../src/geo.ts"
import { Course } from "../src/globe/flight.ts"
import { chapterAbout, filmAbout, films, readFilm } from "../src/films/index.ts"
import { filmLink } from "../src/films/director.ts"
import { references } from "../src/films/sources.ts"
import { bibliography, chapterAt, compile, cueAt, poseAt, spoken, takeAt } from "../src/films/timeline.ts"
import { pickVoice } from "../src/films/voice.ts"

const read = (name: string) => JSON.parse(readFileSync(`public/atlas/${name}.json`, "utf8"))
const atlas = unpack(read("countries"), read("borders"))
const lines = (pair: string) => atlas.borders[pair].sections.map((s) => s.points)
const timelines = films.map((film) => compile(film, (pair) => new Course(atlas.borders[pair]), lines))

test("Every film lasts several minutes and tells its story in short subtitles", () => {
  assert.equal(new Set(films.map((f) => f.id)).size, films.length)
  for (const { film, duration, cues, chapters } of timelines) {
    assert.ok(duration > 180 && duration < 420, film.id + " " + duration)
    assert.ok(chapters.length >= 4, film.id)
    assert.equal(new Set(chapters.map((c) => c.id)).size, chapters.length)
    for (const { say, start, end } of cues) {
      assert.ok(say.length <= 145, say)
      // Nobody should have to read faster than this.
      assert.ok(say.length / (end - start) < 15, say)
    }
  }
})

test("Every sentence and figure names its source, and every source is used", () => {
  const used = new Set(films.flatMap(bibliography).map((b) => b.source))
  assert.deepEqual([...used].sort(), Object.keys(references).sort())
  for (const [id, [name, url]] of Object.entries(references)) {
    assert.ok(name)
    if (id !== "orbe") assert.equal(new URL(url).protocol, "https:", id)
  }
  // A figure on the screen always rests on a page that can be opened.
  for (const film of films)
    for (const { shots } of film.chapters)
      for (const { fact } of shots) if (fact) assert.ok(references[fact.source][1], fact.figure)
})

test("The clock covers the film without gaps", () => {
  for (const t of timelines) {
    assert.equal(cueAt(t, 0), -1)
    t.takes.forEach((take, i) => {
      assert.equal(take.start, i ? t.takes[i - 1].end : 0)
      assert.ok(take.end - take.start > take.travel + 2)
      assert.equal(takeAt(t, take.start), i)
    })
    t.chapters.forEach((chapter, i) => assert.equal(chapterAt(t, chapter.start), i))
    t.cues.forEach((cue, i) => {
      const take = t.takes[cue.shot]
      assert.ok(cue.start >= take.start && cue.end <= take.end)
      assert.ok(!i || cue.start >= t.cues[i - 1].end)
      assert.equal(cueAt(t, cue.start), i)
    })
  }
  assert.ok(spoken("Sí.") >= 2)
})

test("The camera never jumps", () => {
  const step = 1 / 30
  for (const t of timelines) {
    let last = poseAt(t, 0)
    for (let time = step; time < t.duration; time += step) {
      const pose = poseAt(t, time)
      const where = t.film.id + " " + time.toFixed(2)
      const scale = Math.max(pose.range, last.range)
      assert.ok(Object.values(pose).every(Number.isFinite), where)
      assert.ok((R * angular(last, pose)) / scale < 0.12, where + " moves")
      assert.ok(Math.abs(Math.log(pose.range / last.range)) < 0.12, where + " zooms")
      assert.ok(Math.abs(wrap(pose.bearing - last.bearing)) < 4, where + " turns")
      assert.ok(pose.tilt >= 0 && pose.tilt < 85, where + " tilts")
      last = pose
    }
  }
})

test("The camera looks at the place it talks about", () => {
  for (const { takes, film } of timelines)
    for (const { shot, path } of takes) {
      if (!shot.marks) continue
      const pose = path.at(-1)!
      const near = Math.min(...shot.marks.map((m) => R * angular(m, pose)))
      assert.ok(near < pose.range * 0.75, `${film.id}: ${shot.marks[0].label}`)
    }
})

test("The borders of a film exist and lead back to it", () => {
  for (const { film, takes } of timelines) {
    for (const pair of film.pairs) {
      assert.ok(atlas.borders[pair], pair)
      assert.ok(filmAbout(pair))
    }
    for (const { shot, glow, reveal } of takes) {
      assert.ok(!shot.borders || glow.length, film.id)
      assert.ok(!shot.reveal || reveal.length === 40, film.id)
    }
  }
  const [moving] = films
  assert.equal(moving.chapters[chapterAbout(moving, "CHE-ITA")].id, "theodul")
  assert.equal(filmAbout("NOR-SWE"), undefined)
})

test("Links open a film at a given second", () => {
  const [film] = films
  assert.deepEqual(readFilm(filmLink(film, 73.8)), { film, time: 73 })
  assert.deepEqual(readFilm(filmLink(film)), { film, time: 0 })
  assert.equal(readFilm("#documental/" + film.id + "/nunca")!.time, 0)
  assert.equal(readFilm("#documental/toString"), undefined)
})

test("Each film has a cover", () => {
  for (const { id } of films) assert.ok(existsSync(`public/films/${id}.webp`), id)
})

test("The voice speaks the language of the page and stays on the device", () => {
  const voice = (name: string, lang: string, localService = true) => ({ name, lang, localService })
  const online = voice("Google español", "es-ES", false)
  const mexico = voice("Paulina", "es-MX")
  const spain = voice("Mónica", "es_ES")
  const london = voice("Daniel", "en-GB")
  assert.equal(pickVoice([online, mexico, spain, london], "es"), spain)
  assert.equal(pickVoice([online, mexico], "es"), mexico)
  assert.equal(pickVoice([online], "es"), online)
  assert.equal(pickVoice([online, mexico, spain, london], "en"), london)
  assert.equal(pickVoice([london, voice("Rare", "est-EE")], "es"), undefined)
})
