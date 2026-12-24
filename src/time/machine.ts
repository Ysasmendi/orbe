import type { Epoch } from "../epochs.ts"
import { t } from "../i18n.ts"
import { countryAt } from "../atlas.ts"
import { clamp } from "../geo.ts"
import type { Position } from "../geo.ts"
import { peek, snapshot as fetchMap } from "../layers.ts"
import type { Snapshot } from "../layers.ts"
import { beatsOf, maps, yearBetween } from "./beats.ts"
import type { Beat } from "./beats.ts"
import { kinds } from "./events.ts"
import type { Happening } from "./events.ts"
import type { Ledger, Subject } from "./ledger.ts"
import { plain } from "./palette.ts"
import { paintSheet } from "./sheet.ts"
import type { Paint, Sheet, Veil } from "./sheet.ts"

export type Mode = "film" | "place" | "life" | "dates"
export const paces = [
  { label: t("Despacio", "Slow"), event: 8000, map: 3000 },
  { label: t("Normal", "Normal"), event: 5000, map: 2200 },
  { label: t("Rápido", "Fast"), event: 1500, map: 1100 },
] as const

export type MachineState = {
  mode?: Mode
  ledger?: Ledger
  failed: boolean
  playing: boolean
  /** The next date has come, but its map has not arrived yet. */
  waiting: boolean
  ended: boolean
  pace: number
  follow: boolean
  /** What the film has just gone past, the latest first. */
  recent: Happening[]
  /** The life that is lit up on the map. */
  subject?: Subject
  /** The right-hand date of the comparison, and its map. */
  other?: Epoch
  otherMap?: Snapshot
  /** A chosen place, and who rules it on the second date. */
  spot?: Position
  ruler?: string
}

const DISSOLVE = 700
const PULSE = 2600

/** The clock of the film, the tints of the globe and the open tool. */
export class Machine {
  /** Called when the film reaches the date of the next map. */
  arrive: (epoch: Epoch) => void = () => {}
  /** Called when the film goes past an event. */
  pass: (event: Happening) => void = () => {}
  private listeners = new Set<() => void>()
  private watchers = new Set<() => void>()
  private painters = new Set<() => void>()
  private beats: Beat[] = []
  private at = 0
  private spent = 0
  private epoch?: Epoch
  private map?: Snapshot
  private visible = false
  private veil: Veil = { mix: 1 }
  private sheets = new Map<string, Sheet>()
  private pulse?: { event: Happening; age: number }
  private line = 0.5
  private readonly still: boolean
  private readonly width: number
  private state: MachineState = {
    failed: false,
    playing: false,
    waiting: false,
    ended: false,
    pace: 1,
    follow: true,
    recent: [],
  }

  constructor({ still = false, width = 4096 } = {}) {
    this.still = still
    this.width = width
    this.state.follow = !still
  }

  snapshot = () => this.state
  subscribe = (notify: () => void) => join(this.listeners, notify)
  /** The clock moves many times a second and has its own subscribers. */
  watch = (notify: () => void) => join(this.watchers, notify)
  /** For the globe, when its tints or marks change. */
  onPaint = (notify: () => void) => join(this.painters, notify)
  private report(change: Partial<MachineState>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((f) => f())
  }
  private repaint() {
    this.painters.forEach((f) => f())
  }

  setLedger(ledger?: Ledger) {
    this.report({ ledger, failed: !ledger })
    this.cover()
  }

  /** The year on the clock, which runs between two maps. */
  year = () => {
    const beat = this.beats[this.at],
      next = this.beats[this.at + 1]
    if (!beat) return this.epoch?.year ?? 0
    return next ? yearBetween(beat.year, next.year, this.spent) : beat.year
  }
  /** The date of the borders on the globe. */
  mapYear = () => (this.reached() ?? this.epoch)?.year ?? 0
  /** How far the film has gone, from nought to one. */
  progress = () => (this.beats.length < 2 ? 0 : (this.at + this.spent) / (this.beats.length - 1))

  // The map that is open. A dissolve joins it to the one before.

  show(epoch: Epoch | undefined, map: Snapshot | undefined, visible: boolean) {
    this.epoch = epoch
    this.visible = visible && !!epoch?.year && !epoch.regional
    this.map = map
    if (this.state.mode === "film" && this.visible && epoch !== this.reached()) this.wind(epoch)
    if (!this.visible) {
      if (!this.veil.a && !this.veil.b) return
      this.veil = { mix: 1 }
      this.sheets.clear()
      this.repaint()
      return
    }
    if (map) this.cover()
  }

  private paint({ year }: Snapshot): Paint {
    const { ledger, subject } = this.state
    return (name) => {
      if (!ledger) return [plain, 0.3]
      const region = ledger.isRegion(name)
      if (subject) {
        const span = subject.lineage?.names.find((s) => s.name === name && year >= s.from && year <= s.to)
        if (subject.lineage ? span : name === subject.id) return [subject.colour, span?.colony ? 0.62 : 1]
        return [plain, region ? 0.1 : 0.24]
      }
      return region ? [plain, 0.26] : [ledger.tint(name, year), 1]
    }
  }
  private sheet(map: Snapshot) {
    const { ledger, subject } = this.state
    const key = [map.year, !!ledger, subject?.id].join("|")
    let sheet = this.sheets.get(key)
    if (!sheet) sheet = paintSheet(key, map, this.paint(map), this.width)
    this.sheets.delete(key)
    this.sheets.set(key, sheet)
    if (this.sheets.size > 3) this.sheets.delete(this.sheets.keys().next().value!)
    return sheet
  }
  private cover() {
    const { map } = this
    if (!this.visible || !map || !this.state.ledger) return
    const { mode, otherMap } = this.state
    const next = this.sheet(map)
    if (mode === "dates") {
      this.veil = { a: next, b: otherMap ? this.sheet(otherMap) : next, mix: 1, split: this.line }
    } else {
      const { a, b, mix, split } = this.veil
      const last = split !== undefined || mix < 0.5 ? a : b
      if (last === next && split === undefined) return
      this.veil = { a: last, b: next, mix: this.still || last === next ? 1 : 0 }
    }
    this.repaint()
  }
  /** The tints for the painter, or nothing outside history. */
  veiled = () => (this.visible && this.veil.b ? this.veil : undefined)
  /** The names to write on each side, with the maps they come from. */
  labels() {
    const { ledger, mode, otherMap } = this.state
    if (!ledger || !this.map || !this.visible) return
    return {
      ledger,
      left: this.map,
      right: mode === "dates" ? otherMap : undefined,
      split: mode === "dates" ? this.line : undefined,
      subject: this.state.subject,
      ruler: this.state.ruler,
      spot: this.state.spot,
      fade: this.veil.split === undefined ? this.veil.mix : 1,
    }
  }
  mark = () => {
    const { pulse } = this
    if (!pulse) return
    const { lon, lat, kind } = pulse.event
    return { lon, lat, color: kinds[kind].color, share: clamp(pulse.age / PULSE, 0, 1) }
  }

  // Tools

  open(mode?: Mode, change: Partial<MachineState> = {}) {
    const film = mode === "film"
    this.pulse = undefined
    this.report({
      mode,
      playing: false,
      waiting: false,
      ended: false,
      recent: [],
      subject: undefined,
      other: undefined,
      otherMap: undefined,
      ...change,
    })
    if (film) this.wind(this.epoch)
    else this.beats = []
    this.cover()
    this.repaint()
  }

  focus(subject?: Subject) {
    this.report({ subject })
    this.cover()
  }

  setOther(other: Epoch) {
    const ready = peek(other)
    this.report({ other, otherMap: ready, ruler: this.rulerOf(ready) })
    this.cover()
    if (ready) return
    fetchMap(other)
      .then((otherMap) => {
        if (this.state.other !== other) return
        this.report({ otherMap, ruler: this.rulerOf(otherMap) })
        this.cover()
      })
      .catch(() => {
        if (this.state.other === other) this.report({ failed: true })
      })
  }
  choose(spot?: Position) {
    if (spot === this.state.spot) return
    this.state = { ...this.state, spot }
    this.report({ ruler: this.rulerOf(this.state.otherMap) })
    this.repaint()
  }
  private rulerOf(map?: Snapshot) {
    const { spot } = this.state
    return map && spot && countryAt(map.areas, spot)
  }
  split = () => this.line
  setSplit(line: number) {
    this.line = clamp(line, 0.02, 0.98)
    if (this.veil.split !== undefined) this.veil = { ...this.veil, split: this.line }
    this.watchers.forEach((f) => f())
    this.repaint()
  }

  // Film

  /** Start the reel at the map that is open. */
  wind(epoch?: Epoch) {
    const { subject, ledger } = this.state
    const lived = subject && ledger?.moments(subject)
    const from = lived?.[0]?.year ?? maps[0].year,
      to = lived?.at(-1)?.year ?? maps.at(-1)!.year
    // Let a life go on for one more map, to see it disappear.
    const last = maps[Math.min(maps.length - 1, maps.findIndex((m) => m.year === to) + 1)].year
    const names = subject && new Set(subject.lineage?.names.map((s) => s.name) ?? [subject.id])
    this.beats = beatsOf(from, last, names && ((event) => event.states.some((s) => names.has(s))))
    this.at = Math.max(
      0,
      epoch ? this.beats.findIndex((b) => b.map === epoch) : 0,
    )
    this.spent = 0
    this.pulse = undefined
    this.report({ ended: false, waiting: false, recent: [] })
    const { map } = this.beats[this.at]
    if (map && map !== this.epoch) this.arrive(map)
    this.preload()
    this.watchers.forEach((f) => f())
    this.repaint()
  }
  /** The last map that the film has shown. */
  private reached() {
    for (let i = this.at; i >= 0; i--) if (this.beats[i]?.map) return this.beats[i].map
  }
  private preload() {
    const next = this.beats.slice(this.at + 1).find((b) => b.map)?.map
    if (next && !peek(next)) fetchMap(next).catch(() => {})
  }
  play = () => {
    if (this.state.mode !== "film") return
    if (this.state.ended) this.wind(this.beats.find((b) => b.map)?.map)
    this.report({ playing: !this.state.playing })
  }
  pause() {
    if (this.state.playing) this.report({ playing: false })
  }
  setPace = (pace: number) => this.report({ pace })
  setFollow = (follow: boolean) => {
    if (follow !== this.state.follow) this.report({ follow })
  }
  /** Go straight to the next event or map. */
  skip = () => {
    if (this.state.mode === "film" && !this.state.ended) this.advance()
  }

  private advance() {
    const next = this.beats[this.at + 1]
    if (!next) return this.report({ playing: false, ended: true, waiting: false })
    if (next.map && !peek(next.map)) {
      // Never show a date with the borders of another one.
      if (!this.state.waiting) {
        this.report({ waiting: true })
        fetchMap(next.map).catch(() => this.report({ playing: false, waiting: false, failed: true }))
      }
      this.spent = 0.999
      return
    }
    this.at++
    this.spent = 0
    if (next.map) {
      this.report({ waiting: false, failed: false })
      this.arrive(next.map)
      this.preload()
    } else {
      this.pulse = { event: next.event, age: 0 }
      this.report({ waiting: false, recent: [next.event, ...this.state.recent].slice(0, 5) })
      this.pass(next.event)
      this.repaint()
    }
    if (this.at === this.beats.length - 1) this.report({ playing: false, ended: true })
  }

  tick(dt: number) {
    if (this.visible && this.veil.split === undefined && this.veil.mix < 1) {
      this.veil = { ...this.veil, mix: Math.min(1, this.veil.mix + dt / DISSOLVE) }
      if (this.veil.mix === 1) this.veil = { b: this.veil.b, mix: 1 }
      this.repaint()
    }
    const { pulse } = this
    if (pulse && pulse.age < PULSE) {
      pulse.age = this.still ? PULSE : pulse.age + dt
      this.repaint()
    }
    if (!this.state.playing) return
    if (this.state.waiting) return this.advance()
    const pace = paces[this.state.pace]
    this.spent += dt / (this.beats[this.at].event ? pace.event : pace.map)
    if (this.spent >= 1) this.advance()
    this.watchers.forEach((f) => f())
  }
}

function join(set: Set<() => void>, notify: () => void) {
  set.add(notify)
  return () => {
    set.delete(notify)
  }
}
