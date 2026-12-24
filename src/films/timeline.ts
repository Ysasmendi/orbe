import { arc, angular, clamp, mix, R, smooth, wrap } from "../geo.ts"
import type { Point } from "../geo.ts"
import type { Pose } from "../globe/camera.ts"
import type { Course } from "../globe/flight.ts"
import { narrationTimes } from "./timings.ts"
import type { Chapter, Film, Line, Mark, Reference, Shot } from "./model.ts"

export type Cue = Line & { start: number; end: number; shot: number }
export type Take = {
  shot: Shot
  chapter: number
  start: number
  end: number
  /** Seconds spent flying from the previous take. */
  travel: number
  path: Pose[]
  /** Places that were not on the screen a moment ago. */
  fresh: Set<Mark>
  glow: Point[][]
  reveal: Point[][]
}
export type ChapterTime = Chapter & { start: number; end: number }
export type Timeline = {
  film: Film
  cues: Cue[]
  takes: Take[]
  chapters: ChapterTime[]
  duration: number
}

const TITLE = 4.2
const LEAD = 1.3
const TAIL = 0.7
/** Reading and speaking time of a sentence, in seconds. */
export const spoken = (text: string) => Math.max(2.6, text.length / 13.6 + 0.6)

/** How eagerly a flight rises to cross a long distance. */
const RISE = 1.2
/** The flight of van Wijk and Nuij (2003). It rises, crosses and descends so
 * that the ground always seems to pass at the same speed. */
function crossing(a: Pose, b: Pose) {
  const distance = R * angular(a, b)
  const zoom = Math.log(b.range / a.range)
  const span = distance * RISE ** 2
  if (distance < Math.min(a.range, b.range) * 0.02) {
    const at = (t: number) => ({ part: t, range: a.range * Math.exp(zoom * t) })
    return { length: Math.abs(zoom) / RISE, at }
  }
  const spread = b.range ** 2 - a.range ** 2
  const r0 = -Math.asinh((spread + span * span) / (2 * a.range * span))
  const r1 = -Math.asinh((spread - span * span) / (2 * b.range * span))
  const length = (r1 - r0) / RISE
  const at = (t: number) => {
    const r = r0 + RISE * length * t
    return {
      part: (a.range * (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0))) / span,
      range: (a.range * Math.cosh(r0)) / Math.cosh(r),
    }
  }
  return { length, at }
}

/** A moment of the flight between two poses. */
export function travelPose(a: Pose, b: Pose, t: number): Pose {
  const value = smooth(0, 1, t)
  const { part, range } = crossing(a, b).at(value)
  // Look straight down from high above, where a tilted view shows only sky.
  const lift = clamp(Math.log(range / Math.max(a.range, b.range)), 0, 1)
  return {
    ...arc(a, b, clamp(part, 0, 1)),
    range,
    tilt: mix(a.tilt, b.tilt, value) * (1 - 0.7 * lift),
    bearing: wrap(a.bearing + wrap(b.bearing - a.bearing) * value),
  }
}

const travelTime = (a: Pose, b: Pose) => clamp(1.6 + crossing(a, b).length * 0.62, 2.2, 7.5)

function between(a: Pose, b: Pose, t: number): Pose {
  return {
    ...arc(a, b, t),
    range: Math.exp(mix(Math.log(a.range), Math.log(b.range), t)),
    tilt: mix(a.tilt, b.tilt, t),
    bearing: wrap(a.bearing + wrap(b.bearing - a.bearing) * t),
  }
}

/** Constant speed with soft ends, so that no cut in speed is visible. */
export function glide(t: number) {
  const e = 0.14
  const speed = 1 / (1 - e)
  if (t < e) return (speed * t * t) / (2 * e)
  if (t > 1 - e) return 1 - (speed * (1 - t) ** 2) / (2 * e)
  return speed * (t - e / 2)
}

const STEPS = 48
/** A low pass along a border. The course already filters small bends. Average
 * the poses again, because a film cannot correct its heading frame by frame. */
function rideAlong(course: Course, from: Point, to: Point, height: number, hardware: boolean) {
  const place = ([lon, lat]: Point) => course.nearest({ lon, lat })
  const a = place(from),
    b = place(to)
  const raw = Array.from({ length: STEPS + 1 }, (_, i) =>
    course.camera(mix(a, b, i / STEPS), b > a ? 1 : -1, height, hardware),
  )
  return raw.map((pose, i) => {
    let lon = 0,
      lat = 0,
      turn = 0,
      total = 0
    for (let j = -7; j <= 7; j++) {
      const p = raw[clamp(i + j, 0, STEPS)]
      const w = 8 - Math.abs(j)
      lon += wrap(p.lon - pose.lon) * w
      lat += p.lat * w
      turn += wrap(p.bearing - pose.bearing) * w
      total += w
    }
    return {
      ...pose,
      lon: wrap(pose.lon + lon / total),
      lat: lat / total,
      bearing: wrap(pose.bearing + turn / total),
    }
  })
}

/** Cut a stretch of border into short pieces that can appear one by one. */
function pieces(course: Course, from: Point, to: Point) {
  const place = ([lon, lat]: Point) => course.nearest({ lon, lat })
  const a = place(from),
    b = place(to)
  const count = 40
  const length = Math.abs(b - a) / count
  const samples = clamp(Math.ceil(length / 0.6), 2, 24)
  return Array.from({ length: count }, (_, i) =>
    Array.from({ length: samples + 1 }, (_, j): Point => {
      const p = course.at(mix(a, b, (i + j / samples) / count))
      return [p.lon, p.lat]
    }),
  )
}

export function compile(
  film: Film,
  courseOf: (pair: string) => Course,
  linesOf: (pair: string) => Point[][],
  hardware = true,
): Timeline {
  const cues: Cue[] = []
  const takes: Take[] = []
  const chapters: ChapterTime[] = []
  const times = narrationTimes(film.id)
  let now = 0
  let last: Pose | undefined
  let before: Mark[] = []
  film.chapters.forEach((chapter, index) => {
    const opening = now
    chapter.shots.forEach((shot, i) => {
      const { ride, reveal } = shot
      const path = ride
        ? rideAlong(courseOf(ride.pair), ride.from, ride.to, ride.height, hardware)
        : [shot.from!, shot.to ?? shot.from!].map((p) => (hardware ? p : { ...p, tilt: 0 }))
      const travel = last ? travelTime(last, path[0]) : 0
      const start = now
      // The title of a chapter covers the flight that takes us there.
      now += i ? Math.max(LEAD, travel - 1.6) : Math.max(TITLE, travel - 0.6)
      const offsets = times?.[takes.length]
      shot.lines.forEach(({ say, source }, line) => {
        const end = now + spoken(say)
        cues.push({
          say,
          source,
          start: now + (offsets?.[line] ?? 0) / 1000,
          end: end + (offsets?.[line + 1] ?? 0) / 1000,
          shot: takes.length,
        })
        now = end
      })
      now += TAIL
      const marks = shot.marks ?? []
      const known = before.map((m) => m.label)
      takes.push({
        shot,
        chapter: index,
        start,
        end: now,
        travel,
        path,
        fresh: new Set(marks.filter((m) => !known.includes(m.label))),
        glow: (shot.borders ?? []).flatMap(linesOf),
        reveal: reveal ? pieces(courseOf(reveal.pair), reveal.from, reveal.to) : [],
      })
      before = marks
      last = path.at(-1)
    })
    chapters.push({ ...chapter, start: opening, end: now })
  })
  return { film, cues, takes, chapters, duration: now }
}

function find<T extends { start: number; end: number }>(list: T[], time: number) {
  let lo = 0,
    hi = list.length - 1
  while (lo < hi) {
    const middle = (lo + hi + 1) >> 1
    if (list[middle].start <= time) lo = middle
    else hi = middle - 1
  }
  return lo
}
export const takeAt = (t: Timeline, time: number) => find(t.takes, time)
export const chapterAt = (t: Timeline, time: number) => find(t.chapters, time)
/** The sentence on screen, or the last one before a silence. */
export const cueAt = (t: Timeline, time: number) => (time < t.cues[0].start ? -1 : find(t.cues, time))

/** The camera depends only on the time. Any moment can be opened directly. */
export function poseAt(t: Timeline, time: number, still = false): Pose {
  const index = takeAt(t, time)
  const { start, end, travel, path } = t.takes[index]
  if (still) return path[path.length >> 1]
  const passed = clamp(time, 0, t.duration) - start
  if (passed < travel) return travelPose(t.takes[index - 1].path.at(-1)!, path[0], passed / travel)
  const f = glide(clamp((passed - travel) / (end - start - travel), 0, 1)) * (path.length - 1)
  const i = Math.min(path.length - 2, Math.floor(f))
  return between(path[i], path[i + 1], f - i)
}

export type Bibliography = { source: Reference; chapters: number[] }
export function bibliography(film: Film): Bibliography[] {
  const used = new Map<Reference, Set<number>>()
  film.chapters.forEach((chapter, i) => {
    for (const { lines, fact } of chapter.shots)
      for (const { source } of [...lines, ...(fact ? [fact] : [])]) {
        if (!used.has(source)) used.set(source, new Set())
        used.get(source)!.add(i)
      }
  })
  return [...used].map(([source, set]) => ({ source, chapters: [...set] }))
}
