import type { Atlas, Category } from "../atlas.ts"
import { marks, meets } from "./simulate.ts"
import type { Ground, Rules, Seed } from "./simulate.ts"
import type { Point } from "../geo.ts"

/** Mountains 0 to 2, rivers and sea 0 or 1. */
export type Choice = { mountains: number; rivers: number; sea: number }
export const natural: Choice = { mountains: 2, rivers: 1, sea: 0 }

export const rulesOf = ({ mountains, rivers, sea }: Choice): Rules => ({
  climb: [0, 150, 400][mountains],
  river: [0, 100][rivers],
  sea: [3, 1][sea],
  harbour: [200, 50][sea],
})
export const keyOf = ({ mountains, rivers, sea }: Choice) => `${mountains}${rivers}${sea}`
export const everyChoice = [0, 1, 2].flatMap((mountains) =>
  [0, 1].flatMap((rivers) => [0, 1].map((sea): Choice => ({ mountains, rivers, sea }))),
)

/** Seven quiet hues. They only tell neighbours apart, and every country is
 * also named and outlined. */
export const palette = ["#e8a04c", "#5aa7e0", "#d9695f", "#7cc07a", "#b58be0", "#e3cf6a", "#56bfb4"] as const

/** The file written by tools/worlds.ts. */
export type Origins = {
  /** Code, capital, longitude, latitude, colour and present area in km². */
  seeds: [string, string, number, number, number, number][]
  /** Head starts in km for each choice of rules, in the order of the seeds. */
  leads: Record<string, number[]>
}

/** A border counts as repeated where the same two countries meet this close. */
export const MARGIN = 50

/** Consecutive places of a border that do, or do not, appear again. */
export type Stretch = { points: Point[]; hit: boolean }
export type Verdict = {
  /** Share of the length of the real borders that appears again. */
  share: number
  pairs: Map<string, { share: number; km: number }>
  types: Map<Category, { share: number; km: number }>
  stretches: Stretch[]
}

const sampled = new WeakMap<Atlas, { pair: string; type: Category; km: number; points: Point[] }[]>()

/** Compare with today's borders, stretch by stretch. */
export function judge(atlas: Atlas, ground: Ground, owner: Uint16Array, codes: string[]): Verdict {
  let sections = sampled.get(atlas)
  if (!sections) {
    sections = atlas.sections.map(({ pair, type, km, points }) => ({ pair, type, km, points: marks(points) }))
    sampled.set(atlas, sections)
  }
  const index = new Map(codes.map((code, i) => [code, i + 1]))
  const pairs = new Map<string, { hit: number; km: number }>(),
    types = new Map<Category, { hit: number; km: number }>()
  const stretches: Stretch[] = []
  let total = 0,
    repeated = 0
  const add = <K>(map: Map<K, { hit: number; km: number }>, key: K, hit: number, km: number) => {
    const entry = map.get(key) ?? { hit: 0, km: 0 }
    map.set(key, { hit: entry.hit + hit, km: entry.km + km })
  }
  for (const { pair, type, km, points } of sections) {
    const [a, b] = pair.split("-").map((code) => index.get(code))
    if (!a || !b) continue
    const hits = points.map((p) => meets(ground, owner, p, a, b, MARGIN))
    const hit = (km * hits.filter(Boolean).length) / hits.length
    total += km
    repeated += hit
    add(pairs, pair, hit, km)
    add(types, type, hit, km)
    let from = 0
    for (let i = 1; i <= hits.length; i++) {
      if (i < hits.length && hits[i] === hits[from]) continue
      stretches.push({ points: points.slice(from, i + 1), hit: hits[from] })
      from = i
    }
  }
  const shares = <K>(map: Map<K, { hit: number; km: number }>) =>
    new Map([...map].map(([key, { hit, km }]) => [key, { share: hit / km, km }]))
  return { share: total ? repeated / total : 0, pairs: shares(pairs), types: shares(types), stretches }
}

export const seedsOf = ({ seeds, leads }: Origins, choice: Choice, level: boolean): Seed[] =>
  seeds.map(([, , lon, lat], i) => ({ lon, lat, lead: level ? 0 : leads[keyOf(choice)][i] }))
