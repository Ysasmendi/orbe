import type { Point } from "../geo.ts"

/** Whose army it is. The third side is an ally, a rival of both or a people
 * in between, and the legend of each campaign says which. */
export type Side = "own" | "foe" | "third"
/** The land that a stage adds to the map wears its own colour. */
export type Tone = Side | "fresh"
type Names = Record<string, 1>

/** One of Orbe's historical maps, and who wears which colour on it. The
 * names are the keys of that map. No map is ever drawn for the years between. */
export type Ground = {
  map: string
  /** The colour of everybody who is not named. */
  rest?: Tone
  /** What the colours of this map mean, where it is not the side itself. */
  called?: Partial<Record<Tone, string>>
} & Partial<Record<Tone, Names>>

/** How much is known about what a stage tells. */
export type Trust = "known" | "debated" | "legend"

export type Spot = { at: Point; name: string }
export type MarkKind = "battle" | "siege" | "city" | "event" | "pass"
export type Mark = Spot & {
  kind: MarkKind
  side?: Side
  /** A second line under the name. */
  note?: string
  /** Makes the mark a circle whose area follows this number. */
  size?: number
}
export type Leg = {
  side: Side
  points: Point[]
  /** The path is a guess between places that are known. */
  loose?: boolean
  /** People at each point, or at both ends. The line gets as wide as that. */
  force?: number[]
  /** The points are data already and must not be smoothed. */
  exact?: boolean
  /** One of several paths that are still discussed. */
  rival?: boolean
}
export type Stage = {
  id: string
  /** Years with decimals. Before Christ they are negative. */
  when: number
  ground?: Ground
  legs?: Leg[]
  marks?: Mark[]
  /** Places that must fit on the screen. Without them, the legs and marks do. */
  look?: Point[]
  trust: Trust
  links: string[]
  plan?: PlanId
}
export type Campaign = {
  id: string
  /** The map before anything happened, to compare it with the last one. */
  before?: Ground
  stages: Stage[]
  /** Another campaign that tells the same war from the other side. */
  twin?: string
  /** One that goes on, or that looks closer. */
  related?: string
  /** The number of people drawn as the widest line. */
  widest?: number
  /** What each colour means. */
  sides: Partial<Record<Side, string>>
  /** What the circles count. */
  circles?: string
}
export type PlanId = "cannae" | "lepanto" | "austerlitz"

/** The texts of one campaign. */
export type Tale = {
  title: string
  subtitle: string
  years: string
  lead: string
  big: [value: string, meaning: string][]
  method: string
  stages: Record<string, StageText>
}
export type StageText = {
  date: string
  title: string
  text: string
  figure?: [value: string, meaning: string]
  /** What is not known, or not agreed on. */
  doubt?: string
}

/** Every stage of a campaign stands somewhere on its ruler. Two dates that
 * are close keep a small distance, so that a finger can tell them apart. */
export function ruler(stages: Pick<Stage, "when">[], least = 0.045) {
  const first = stages[0].when,
    long = stages.at(-1)!.when - first || 1
  const gap = Math.min(least, 1 / Math.max(1, stages.length - 1))
  const at = stages.map(({ when }) => (when - first) / long)
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + gap)
  at[at.length - 1] = Math.min(1, at.at(-1)!)
  for (let i = at.length - 2; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - gap)
  return at.map((x) => Math.max(0, x))
}

/** A curve through every point, for routes that no army walked in straight
 * lines. */
export function smooth(points: Point[], steps = 8): Point[] {
  const last = points.length - 1
  const slope = (i: number, k: 0 | 1) => {
    if (i === 0 || i === last) return 0
    return 0.38 * (points[i + 1][k] - points[i - 1][k])
  }
  const result: Point[] = []
  for (let i = 0; i < last; i++)
    for (let n = 0; n < steps; n++) {
      const f = n / steps,
        g = 1 - f
      const mix = (k: 0 | 1) =>
        (1 + 2 * f) * g * g * points[i][k] +
        f * g * g * slope(i, k) +
        f * f * (3 - 2 * f) * points[i + 1][k] -
        f * f * g * slope(i + 1, k)
      result.push([mix(0), mix(1)])
    }
  result.push(points[last])
  return result
}

/** "#campana/anibal/cannas" is a stage, "#campana/anibal" the cover. */
export function readMarch(hash: string) {
  const [, id = "", stage] = hash.split("/")
  return { id, stage }
}
