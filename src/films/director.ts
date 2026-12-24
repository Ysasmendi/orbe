import type { Atlas } from "../atlas.ts"
import { clamp } from "../geo.ts"
import type { CameraRig } from "../globe/camera.ts"
import { Course } from "../globe/flight.ts"
import type { Film } from "./model.ts"
import { chapterAt, compile, cueAt, poseAt, takeAt } from "./timeline.ts"
import type { Take, Timeline } from "./timeline.ts"
import { Narrator } from "./voice.ts"

export type Reel = {
  time: number
  playing: boolean
  /** The visitor has moved the map and the film waits. */
  away: boolean
  voice: boolean
  /** The recording is unavailable. The film can continue with subtitles. */
  mute: boolean
  ended: boolean
  cue: number
  take: number
  chapter: number
}
export type Scenery = { take: Take; alpha: number; progress: number }

export const filmLink = (film: Film, time = 0) =>
  "#documental/" + film.id + (time >= 1 ? "/" + Math.floor(time) : "")

/** The recording is the clock. With the voice off, frames advance the
 * same timeline so the camera, chapters and shared links stay in sync. */
export class Director {
  readonly timeline: Timeline
  private rig: CameraRig
  private narrator = new Narrator(() => {
    this.state.voice = false
    this.state.mute = true
    this.report()
  })
  private listeners = new Set<() => void>()
  private state: Reel
  private current: Reel
  private sinceReport = 0

  constructor(film: Film, atlas: Atlas, rig: CameraRig, hardware: boolean, voice: boolean, time = 0) {
    this.rig = rig
    const courses = new Map<string, Course>()
    const courseOf = (pair: string) => {
      if (!courses.has(pair)) courses.set(pair, new Course(atlas.borders[pair]))
      return courses.get(pair)!
    }
    this.timeline = compile(film, courseOf, (id) => atlas.borders[id].sections.map((s) => s.points), hardware)
    this.state = this.current = {
      time: clamp(time, 0, this.timeline.duration),
      playing: false,
      away: false,
      voice: voice && Narrator.available,
      mute: !Narrator.available,
      ended: false,
      cue: -1,
      take: 0,
      chapter: 0,
    }
    this.locate()
    this.rejoin()
  }

  get film() {
    return this.timeline.film
  }
  get playing() {
    return this.state.playing
  }
  snapshot = () => this.current
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private report() {
    this.sinceReport = 0
    this.current = { ...this.state }
    this.listeners.forEach((f) => f())
  }
  private locate() {
    const { state: s, timeline } = this
    s.cue = cueAt(timeline, s.time)
    s.take = takeAt(timeline, s.time)
    s.chapter = chapterAt(timeline, s.time)
  }
  private pose() {
    return poseAt(this.timeline, this.state.time, this.rig.reducedMotion)
  }
  private rejoin(duration?: number) {
    this.rig.move(this.pose(), duration)
    this.state.away = false
    this.report()
  }

  play = () => {
    const s = this.state
    if (s.playing) return
    if (s.ended || s.time >= this.timeline.duration) s.time = 0
    s.ended = false
    s.playing = true
    this.locate()
    if (s.voice) this.narrator.play(this.film.id, s.time)
    this.rejoin(s.away ? undefined : 700)
  }
  private syncVoice() {
    const s = this.state
    if (s.playing && s.voice) {
      s.time = this.narrator.time(s.time, this.timeline.duration)
      this.locate()
    }
  }
  pause = () => {
    this.syncVoice()
    this.narrator.pause()
    this.state.playing = false
    this.report()
  }
  toggle = () => (this.state.playing ? this.pause() : this.play())
  /** Moving the map stops the film where it is. */
  interrupt() {
    this.state.away = true
    this.pause()
  }
  seek = (time: number) => {
    const s = this.state
    s.time = clamp(time, 0, this.timeline.duration - 0.05)
    s.ended = false
    this.locate()
    if (s.playing && s.voice) this.narrator.play(this.film.id, s.time)
    this.rejoin()
  }
  skip = (step: number) => {
    const { chapters } = this.timeline
    const { chapter, time } = this.state
    // «Previous» first returns to the beginning of this chapter.
    const back = step < 0 && time - chapters[chapter].start > 5 ? 0 : step
    const next = chapter + back
    if (next < chapters.length) this.seek(chapters[Math.max(0, next)].start)
  }
  setVoice = (voice: boolean) => {
    const s = this.state
    this.syncVoice()
    s.voice = voice && Narrator.available
    s.mute = !Narrator.available
    if (s.voice && s.playing) this.narrator.play(this.film.id, s.time)
    else this.narrator.pause()
    this.report()
  }
  close() {
    this.narrator.close()
    this.state.playing = false
    this.listeners.clear()
  }

  link() {
    return filmLink(this.film, this.state.ended ? 0 : this.state.time)
  }

  /** Lines and names for the current moment. */
  scenery(): Scenery {
    const { time, take } = this.state
    const t = this.timeline.takes[take]
    if (this.rig.reducedMotion) return { take: t, alpha: 1, progress: 1 }
    const arrival = t.start + t.travel * 0.72
    return {
      take: t,
      alpha: clamp((time - arrival) / 0.9, 0, 1),
      progress: clamp((time - t.start - t.travel) / Math.max(1, (t.end - t.start - t.travel) * 0.55), 0, 1),
    }
  }

  /** Where the camera is going, and whether it has already left. */
  next() {
    const { playing, time, take } = this.state
    const { takes } = this.timeline
    const urgent = time < takes[take].start + takes[take].travel
    const goal = takes[urgent ? take : take + 1]
    return playing && goal ? { pose: goal.path[0], urgent } : undefined
  }

  tick(dt: number) {
    const { state: s, timeline, narrator } = this
    if (!s.playing || (this.rig.flying && !s.voice)) return false
    s.time = s.voice
      ? narrator.time(s.time, timeline.duration)
      : Math.min(s.time + dt / 1000, timeline.duration)
    const before = s.cue,
      chapter = s.chapter,
      take = s.take
    this.locate()
    const cue = timeline.cues[s.cue]
    narrator.speak(s.voice && !!cue && s.time < cue.end + 0.1)
    // Without motion the picture only changes from one shot to the next.
    const still = this.rig.flying || (this.rig.reducedMotion && take === s.take)
    if (!still) this.rig.follow(this.pose())
    this.sinceReport += dt
    if (s.time >= timeline.duration) {
      s.ended = true
      this.pause()
    } else if (before !== s.cue || chapter !== s.chapter || take !== s.take || this.sinceReport > 200)
      this.report()
    return !still
  }
}
