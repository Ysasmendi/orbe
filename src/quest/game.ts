import { t } from "../i18n.ts"
import type { Areas, Atlas, Border } from "../atlas.ts"
import { categories, countryAt } from "../atlas.ts"
import { epochByYear } from "../epochs.ts"
import { angular, arc, R } from "../geo.ts"
import type { Point, Position } from "../geo.ts"
import type { Snapshot } from "../layers.ts"
import type { RecordEntry } from "../records.ts"
import { nameSpots, routeOf } from "../trace.ts"
import type { Pose } from "../globe/camera.ts"
import { costOf, landmark, nameNow, pageOf, reasons, rulersAt, silhouette } from "./clues.ts"
import type { ClueId, Page, Reason } from "./clues.ts"
import { readChallenge, writeChallenge } from "./codec.ts"
import type { Challenge, Mark } from "./codec.ts"
import { threeLines } from "./decoys.ts"
import type { Candidate } from "./decoys.ts"
import type { Run } from "./log.ts"
import { atlasVocabulary } from "./redact.ts"
import { campaigns, dropPoint, endlessRound, levelOf, terms, years } from "./rounds.ts"
import type { Round } from "./rounds.ts"
import { awayFrom, linesScore, placeScore, yearScore } from "./score.ts"
import type { PlaceScore } from "./score.ts"
import { blank, gold, letters, lineColors, mine, rival } from "./sketch.ts"
import type { Sketch } from "./sketch.ts"

export type Leash = Position & { km: number; range: number }
/** The camera and the files, seen from the game. */
export type Crew = {
  areas: () => Areas
  /** Jump without showing the way, and stay near the place. */
  drop: (pose: Pose, leash?: Leash) => void
  loosen: (leash?: Leash) => void
  frame: (center: Position, points: Position[]) => void
  orbit: () => void
  photo: () => string | undefined
  records: () => Promise<Record<string, RecordEntry>>
  profiles: () => Promise<Record<string, number[][]>>
  map: (year: number) => Promise<Snapshot>
  tell: (text: string) => void
}

export type Stage = "intro" | "field" | "globe" | "why" | "lines" | "year" | "reveal" | "summary"
export type Found = {
  page?: Page
  profile?: ReturnType<typeof silhouette>
  rulers?: ReturnType<typeof rulersAt>
  name?: ReturnType<typeof landmark>
}
export type State = {
  stage: Stage
  index: number
  loading: boolean
  failed: boolean
  supplies: number
  whole: number
  used: ClueId[]
  busy?: ClueId
  found: Found
  photo?: string
  flag?: Position
  reasons: Reason[]
  reason?: number
  candidates: Candidate[]
  tried: number[]
  asked: { name: string; place: Position }[]
  year: number
  score?: PlaceScore
  points: number
  lives?: number
  sketch: Sketch
}

const middleYear = years.indexOf(1600)
export const ASKS = 4
/** Below this, «Sin retorno» takes a tent away. */
export const SAFE = 450

export class Game {
  readonly atlas: Atlas
  readonly run: Run
  readonly title: string
  readonly rival?: Challenge
  /** The number that names this expedition in a link. */
  readonly code: number
  private crew: Crew
  private state: State
  private listeners = new Set<() => void>()
  private leash?: Leash
  private book: Record<string, RecordEntry> = {}
  private known = new Set<string>()
  private snapshot?: Snapshot
  private ticket = 0
  /** Called once for each finished stage, before the reveal. */
  onStage: (round: Round, points: number, spent: number, km?: number) => void = () => {}

  constructor(atlas: Atlas, run: Run, crew: Crew) {
    this.atlas = atlas
    this.run = run
    this.crew = crew
    const { mode } = run
    const duel = mode.kind === "duel" ? readChallenge(mode.code, atlas) : undefined
    this.rival = duel
    this.code =
      duel?.code ??
      (mode.kind === "campaign"
        ? 10 + campaigns.findIndex((c) => c.id === mode.id)
        : { daily: 1, free: 2, review: 3, endless: 4, duel: 2 }[mode.kind])
    this.title =
      duel?.title ??
      (mode.kind === "campaign"
        ? campaigns.find((c) => c.id === mode.id)!.name
        : {
            daily: t("Expedición del día", "Daily expedition"),
            free: t("Expedición libre", "Free expedition"),
            review: t("Cuentas pendientes", "Unfinished business"),
            endless: t("Sin retorno", "No return"),
            duel: t("Duelo", "Duel"),
          }[mode.kind])
    this.state = this.fresh(run.marks.length)
  }

  snapshotState = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private report(change: Partial<State>) {
    const next = { ...this.state, ...change }
    next.sketch = this.draw(next)
    this.state = next
    this.listeners.forEach((f) => f())
  }

  get round(): Round {
    return this.run.rounds[Math.min(this.state.index, this.run.rounds.length - 1)]
  }
  get border(): Border | undefined {
    const { round } = this
    return round.kind === "year" ? undefined : this.atlas.borders[round.pair]
  }
  get record() {
    const { border } = this
    return border && this.book[border.pair]
  }
  get total() {
    return this.run.marks.reduce((sum, m) => sum + m.points, 0)
  }
  get endless() {
    return this.run.mode.kind === "endless"
  }
  /** Campaigns fix how hard their stages are; elsewhere the border decides. */
  private get level() {
    const { mode } = this.run
    const { border } = this
    if (mode.kind === "campaign") return campaigns.find((c) => c.id === mode.id)!.level
    return border ? levelOf(border) : 1
  }

  private fresh(index: number): State {
    const round = this.run.rounds[index]
    const over = !round || this.run.lives === 0
    const border = round && round.kind !== "year" ? this.atlas.borders[round.pair] : undefined
    const { supplies } = terms(
      this.run.mode.kind === "campaign" ? this.levelOfRun() : border ? levelOf(border) : 1,
    )
    const whole = round?.kind === "place" ? supplies : round?.kind === "year" ? ASKS : 1
    return {
      stage: over ? "summary" : "intro",
      index: over ? Math.max(0, this.run.rounds.length - 1) : index,
      loading: !over,
      failed: false,
      supplies: whole,
      whole,
      used: [],
      found: {},
      reasons: [],
      candidates: [],
      tried: [],
      asked: [],
      year: middleYear,
      points: 0,
      lives: this.run.lives,
      sketch: blank,
    }
  }
  private levelOfRun() {
    const { mode } = this.run
    return mode.kind === "campaign" ? campaigns.find((c) => c.id === mode.id)!.level : 1
  }

  /** Prepare the stage behind the curtain. */
  async open() {
    const ticket = ++this.ticket
    if (this.state.stage === "summary") return this.report({ loading: false })
    this.report({ loading: true, failed: false })
    const { round, border } = this
    try {
      if (!this.known.size) {
        this.book = await this.crew.records()
        this.known = atlasVocabulary(this.atlas, Object.values(this.book))
      }
      if (round.kind === "year") this.snapshot = await this.crew.map(round.year)
    } catch {
      if (ticket === this.ticket) this.report({ loading: false, failed: true })
      return
    }
    if (ticket !== this.ticket) return
    if (round.kind === "place") {
      const { range } = terms(this.level)
      const here = dropPoint(border!, round.variant)
      this.leash = { ...here, km: range * 0.75, range }
      this.crew.drop({ ...here, range: range * 0.8, tilt: 34, bearing: 0 }, this.leash)
      this.report({ loading: false, reasons: reasons(this.atlas, border!, this.known, round.variant) })
    } else if (round.kind === "lines") {
      const route = routeOf(border!)!
      this.report({ loading: false, candidates: threeLines(route, round.variant) })
    } else {
      this.crew.loosen()
      this.report({ loading: false })
    }
  }
  begin = () => {
    if (this.state.stage !== "intro" || this.state.loading || this.state.failed) return
    const { round } = this
    this.report({ stage: round.kind === "place" ? "field" : round.kind })
    if (round.kind === "lines") this.frameLines()
    else if (round.kind === "year") this.crew.orbit()
  }
  /** Fit the three candidates again when the free part of the map changes. */
  frameLines() {
    const { stage, candidates } = this.state
    if (this.round.kind !== "lines" || !candidates.length || stage === "summary") return
    const { frame } = routeOf(this.border!)!
    const points = candidates.flatMap((c) => c.points.filter((_, i) => i % 7 === 0))
    this.crew.frame(
      frame,
      points.map(([lon, lat]) => ({ lon, lat })),
    )
  }

  async buy(id: ClueId) {
    const { stage, supplies, used, busy, found } = this.state
    const { round, border } = this
    const cost = costOf(id)
    const again = id === "balloon" && used.filter((u) => u === "balloon").length < 2
    if (stage !== "field" || round.kind !== "place" || busy || supplies < cost) return
    if (used.includes(id) && !again) return
    const pay = (extra: Found = {}) =>
      this.report({
        busy: undefined,
        supplies: supplies - cost,
        used: [...used, id],
        found: { ...found, ...extra },
      })
    if (id === "balloon") {
      const { leash } = this
      this.leash = { ...leash!, km: leash!.km * 1.9, range: leash!.range * 1.9 }
      this.crew.loosen(this.leash)
      return pay()
    }
    if (id === "archive") return pay({ page: pageOf(border!, this.record, this.known, round.variant) })
    if (id === "name") return pay({ name: landmark(this.atlas, dropPoint(border!, round.variant)) })
    if (id !== "height" && id !== "old") return pay()
    const ticket = this.ticket
    this.report({ busy: id })
    try {
      const extra: Found =
        id === "height"
          ? { profile: silhouette((await this.crew.profiles())[border!.pair]) }
          : {
              rulers: rulersAt(
                this.atlas,
                (await this.crew.map(1914)).areas,
                dropPoint(border!, round.variant),
                border!,
              ),
            }
      if (ticket === this.ticket && this.state.stage === "field") pay(extra)
    } catch {
      if (ticket !== this.ticket) return
      this.report({ busy: undefined })
      this.crew.tell(
        t(
          "No se pudo abrir esa pista. No has gastado víveres",
          "That clue could not be opened. You have not spent any supplies",
        ),
      )
    }
  }

  /** Leave the place for the whole globe, with a picture in the notebook. */
  guess = () => {
    if (this.state.stage !== "field" || this.state.busy) return
    const photo = this.state.photo ?? this.crew.photo()
    this.crew.loosen()
    this.report({ stage: "globe", photo })
    this.crew.orbit()
  }
  back = () => {
    const { round, border } = this
    if (this.state.stage !== "globe" || round.kind !== "place") return
    const here = dropPoint(border!, round.variant)
    this.report({ stage: "field" })
    this.crew.drop({ ...here, range: this.leash!.range * 0.8, tilt: 34, bearing: 0 }, this.leash)
  }
  /** A touch on the globe. What it means depends on the stage. */
  touch(place?: Position) {
    const { stage, asked, supplies } = this.state
    if (!place) return
    if (stage === "globe") this.report({ flag: place })
    else if (stage === "year" && this.snapshot) {
      const found = countryAt(this.snapshot.areas, place)
      if (!found)
        return this.crew.tell(t("Ahí el mapa no dice quién gobierna", "The map does not say who rules there"))
      const name = nameNow(this.atlas, found)
      if (asked.some((a) => a.name === name)) return
      if (!supplies) return this.crew.tell(t("Ya no te quedan preguntas", "You have no questions left"))
      this.report({ asked: [...asked, { name, place }], supplies: supplies - 1 })
    }
  }
  plant = () => {
    if (this.state.stage === "globe" && this.state.flag) this.report({ stage: "why" })
  }
  answer(index: number) {
    const { stage, reasons, flag, supplies, whole } = this.state
    if (stage !== "why" || !flag || !reasons[index]) return
    const border = this.border!
    const score = placeScore(border, flag, this.crew.areas(), reasons[index].right, supplies, whole)
    this.finish({ points: score.total, flag }, { reason: index, score }, whole - supplies, score.km)
    const { at, km } = awayFrom(border, flag)
    // Beyond the horizon there is no view with both places.
    const far = km > 6500
    const points = border.sections.flatMap((s) => s.points.filter((_, i) => i % 12 === 0))
    const spots = points.map(([lon, lat]) => ({ lon, lat }))
    if (far || km < 250) this.crew.frame(border.frame, spots)
    else this.crew.frame(arc(flag, at, 0.5), [flag, at, ...spots.filter((p) => angular(p, at) * R < km)])
  }

  hint = () => {
    if (this.state.stage === "lines" && this.state.supplies) this.report({ supplies: 0 })
  }
  choose(index: number) {
    const { stage, candidates, tried, supplies } = this.state
    if (stage !== "lines" || !candidates[index] || tried.includes(index)) return
    const all = [...tried, index]
    if (!candidates[index].real && all.length < 2) return this.report({ tried: all })
    const points = candidates[index].real ? linesScore(all.length, !supplies) : 0
    this.finish({ points, choice: all[0] }, { tried: all }, supplies ? 0 : 1)
  }

  turnTo(index: number) {
    if (this.state.stage === "year" && years[index] !== undefined) this.report({ year: index })
  }
  date = () => {
    const { round } = this
    const { stage, year, asked } = this.state
    if (stage !== "year" || round.kind !== "year") return
    const points = yearScore(year - years.indexOf(round.year), asked.length)
    this.finish({ points, choice: years[year] }, {}, asked.length)
  }

  private finish(mark: Mark, change: Partial<State>, spent: number, km?: number) {
    const { round } = this
    this.run.marks.push(mark)
    if (this.run.lives !== undefined && mark.points < SAFE) this.run.lives--
    if (this.run.mode.kind === "endless" && this.run.lives)
      this.run.rounds.push(endlessRound(this.atlas, this.run.mode.seed, this.run.rounds.length))
    this.onStage(round, mark.points, spent, km)
    this.crew.loosen()
    this.report({ ...change, stage: "reveal", points: mark.points, lives: this.run.lives })
  }
  get last() {
    return this.run.marks.length >= this.run.rounds.length || this.run.lives === 0
  }
  next = () => {
    if (this.state.stage !== "reveal") return
    if (this.last)
      return this.report({ ...this.fresh(this.run.rounds.length), stage: "summary", loading: false })
    this.snapshot = undefined
    this.state = this.fresh(this.run.marks.length)
    void this.open()
  }
  get rivalMark(): Mark | undefined {
    return this.rival?.marks[this.state.index]
  }
  get rivalTotal() {
    return this.rival?.marks.reduce((sum, m) => sum + m.points, 0)
  }

  /** A link can hold twelve stages. */
  link() {
    const n = Math.min(12, this.run.marks.length)
    return (
      "#expedicion/reto/" + writeChallenge(this.code, this.run.rounds.slice(0, n), this.run.marks.slice(0, n))
    )
  }
  /** Stop answering to work that was still on its way. */
  close() {
    this.ticket++
    this.crew.loosen()
  }

  private draw(state: State): Sketch {
    const { round, border } = this
    const { stage, flag, used, candidates, tried, asked } = state
    if (stage === "intro" || stage === "summary") return blank
    const revealed = stage === "reveal"
    if (round.kind === "year") {
      if (!this.snapshot) return blank
      const { areas, borders } = this.snapshot
      return {
        ...blank,
        paths: [
          // Older reconstructions leave gaps between territories. Their
          // outlines tell those edges from the shared borders.
          ...(round.year < 1886
            ? areas
                .filter((p) => p.maxY - p.minY > 0.6)
                .flatMap((p) =>
                  p.rings.map((points) => ({
                    points,
                    color: gold,
                    width: 0.9,
                    alpha: 0.5,
                    bare: true as const,
                  })),
                )
            : []),
          ...borders.map(({ points }) => ({ points, color: gold, width: 2 })),
        ],
        tags: asked.map(({ name, place }) => ({ place, text: name })),
      }
    }
    if (round.kind === "lines") {
      const route = routeOf(border!)!
      return {
        ...blank,
        paths: candidates.map(({ points, real }, i) => ({
          points,
          color: lineColors[i],
          width: revealed ? (real ? 4.6 : 2) : tried.includes(i) ? 1.6 : 3.2,
          alpha: (revealed && !real) || tried.includes(i) ? 0.5 : 1,
          dash: [[], [11, 6], [2, 6]][i],
        })),
        tags: [
          ...nameSpots(route, this.crew.areas()).map(({ name, place }) => ({ place, text: name })),
          ...candidates.map(({ points }, i) => ({
            place: spot(points, i),
            text: letters[i],
            small: true as const,
          })),
        ],
      }
    }
    const lines = border!.sections.map(({ points, type }) => ({
      points,
      color: revealed || used.includes("ground") ? categories[type].color : gold,
      width: 3.4,
    }))
    if (stage === "field") return { ...blank, paths: lines }
    const flags = flag ? [{ place: flag, color: mine, label: revealed ? t("Tú", "You") : undefined }] : []
    if (!revealed || !flag) return { ...blank, flags }
    const other = this.rivalMark?.flag
    const goal = (place: Position) => awayFrom(border!, place).at
    return {
      paths: lines,
      flags: [
        ...flags,
        ...(other ? [{ place: other, color: rival, label: t("Tu rival", "Your rival") }] : []),
      ],
      arcs: [
        { from: flag, to: goal(flag), color: mine },
        ...(other ? [{ from: other, to: goal(other), color: rival }] : []),
      ],
      tags: [border!.a, border!.b].map((c) => ({ place: this.nameplate(c.code), text: c.name })),
    }
  }
  private nameplate(code: string) {
    const route = routeOf(this.border!)
    const spots = route && nameSpots(route, this.crew.areas())
    return spots?.find((s) => s.code === code)?.place ?? this.atlas.countries[code]
  }
}

/** Letters sit at different places of each line to stay apart. */
function spot(points: Point[], i: number): Position {
  const [lon, lat] = points[Math.round((points.length - 1) * [0.5, 0.36, 0.64][i])]
  return { lon, lat }
}
export const epochOf = (round: Round) => (round.kind === "year" ? epochByYear.get(round.year) : undefined)
