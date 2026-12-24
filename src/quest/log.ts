import { t } from "../i18n.ts"
import type { Atlas } from "../atlas.ts"
import { readChallenge } from "./codec.ts"
import type { Mark } from "./codec.ts"
import { campaigns, hasLines, inRegion, playable, regionNames, regions, starsOf, years } from "./rounds.ts"
import type { Region, Round } from "./rounds.ts"
import { fromTrace, tierOf } from "./score.ts"
import type { Tier } from "./score.ts"

export type Mode =
  | { kind: "daily"; day: number }
  | { kind: "campaign"; id: string }
  | { kind: "free"; region?: Region; level: number }
  | { kind: "review" }
  | { kind: "endless"; seed: number }
  | { kind: "duel"; code: string }
/** An expedition that has started. It survives closing the page. */
export type Run = { mode: Mode; rounds: Round[]; marks: Mark[]; lives?: number }

export type Entry = { best: number; tries: number; seen: number; due?: number; gap?: number }
export type Log = {
  version: 1
  borders: Record<string, Entry>
  years: Record<string, number>
  campaigns: Record<string, number>
  daily: Record<string, { points: number; marks: number[] }>
  endless: { stages: number; points: number }
  duels: { won: number; lost: number }
  medals: Record<string, number>
  run?: Run
}
export const emptyLog = (): Log => ({
  version: 1,
  borders: {},
  years: {},
  campaigns: {},
  daily: {},
  endless: { stages: 0, points: 0 },
  duels: { won: 0, lost: 0 },
  medals: {},
})

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)
const count = (v: unknown, most = 1e7) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(most, Math.max(0, Math.round(v))) : 0
const table = <T>(v: unknown, read: (item: unknown) => T | undefined): Record<string, T> => {
  if (!isObject(v)) return {}
  const list: [string, T][] = []
  for (const [key, item] of Object.entries(v)) {
    const value = key === "__proto__" ? undefined : read(item)
    if (value !== undefined) list.push([key, value])
  }
  return Object.fromEntries(list)
}
/** Whatever comes from storage or from a file may be damaged. Keep what can
 * be read. The run is checked apart, because it needs the atlas. */
export function readLog(raw: unknown): Log {
  const log = emptyLog()
  if (!isObject(raw) || raw.version !== 1) return log
  log.borders = table(raw.borders, (v) => {
    if (!isObject(v)) return
    const entry: Entry = { best: count(v.best, 1000), tries: count(v.tries), seen: count(v.seen) }
    if (typeof v.due === "number") {
      entry.due = count(v.due)
      entry.gap = Math.max(1, count(v.gap, 60))
    }
    return entry
  })
  log.years = table(raw.years, (v) => count(v, 1000))
  log.campaigns = table(raw.campaigns, (v) => count(v, 5000))
  log.daily = table(raw.daily, (v) =>
    isObject(v)
      ? {
          points: count(v.points, 5000),
          marks: Array.isArray(v.marks) ? v.marks.slice(0, 5).map((m) => count(m, 1000)) : [],
        }
      : undefined,
  )
  if (isObject(raw.endless))
    log.endless = { stages: count(raw.endless.stages), points: count(raw.endless.points) }
  if (isObject(raw.duels)) log.duels = { won: count(raw.duels.won), lost: count(raw.duels.lost) }
  log.medals = table(raw.medals, (v) => count(v))
  return log
}
/** The unfinished expedition, if it can still go on. */
export function readRun(raw: unknown, atlas: Atlas, day: number): Run | undefined {
  if (!isObject(raw) || !isObject(raw.mode) || !Array.isArray(raw.rounds) || !Array.isArray(raw.marks)) return
  const run = raw as unknown as Run
  const { mode, rounds, marks } = run
  const pairs = new Set(playable(atlas).map((b) => b.pair))
  const fine = rounds.every(
    (r) =>
      isObject(r) &&
      (r.kind === "year"
        ? years.includes(r.year)
        : pairs.has(r.pair) &&
          Number.isInteger(r.variant) &&
          (r.kind === "place" || hasLines(atlas.borders[r.pair]))),
  )
  if (!fine || !marks.every((m) => isObject(m) && Number.isFinite(m.points))) return
  if (marks.length >= rounds.length || run.lives === 0) return
  const known: Record<Mode["kind"], () => boolean> = {
    daily: () => (mode as { day: number }).day === day,
    campaign: () => campaigns.some((c) => c.id === (mode as { id: string }).id),
    duel: () => !!readChallenge(String((mode as { code: string }).code), atlas),
    endless: () => Number.isFinite((mode as { seed: number }).seed) && run.lives! > 0,
    free: () => true,
    review: () => true,
  }
  return Object.hasOwn(known, mode.kind) && known[mode.kind]() ? run : undefined
}

/** Everything recovered so far, in the game or by drawing it. */
export function shelfOf(atlas: Atlas, log: Log, traces: Record<string, { best: number }>): Shelf {
  const tiers = new Map<string, Tier>()
  const perRegion: Shelf["perRegion"] = Object.fromEntries(regions.map((r) => [r, [0, 0]]))
  const all = playable(atlas)
  for (const border of all) {
    const { pair } = border
    const points = Math.max(
      Object.hasOwn(log.borders, pair) ? log.borders[pair].best : 0,
      Object.hasOwn(traces, pair) ? fromTrace(traces[pair].best) : 0,
    )
    const tier = tierOf(points)
    if (tier) tiers.set(pair, tier)
    for (const region of regions)
      if (inRegion(border, region)) {
        perRegion[region][1]++
        if (tier) perRegion[region][0]++
      }
  }
  return { tiers, perRegion, total: all.length }
}

/** Joining a copy never loses what was already on this device. */
export function mergeLogs(a: Log, b: Log): Log {
  const best = (x: Record<string, number>, y: Record<string, number>, choose = Math.max) => {
    const all = { ...x }
    for (const [key, value] of Object.entries(y))
      all[key] = Object.hasOwn(x, key) ? choose(x[key], value) : value
    return all
  }
  const borders = { ...a.borders }
  for (const [pair, entry] of Object.entries(b.borders)) {
    const mine = Object.hasOwn(borders, pair) ? borders[pair] : undefined
    const latest = mine && mine.seen >= entry.seen ? mine : entry
    borders[pair] = {
      ...latest,
      best: Math.max(entry.best, mine?.best ?? 0),
      tries: Math.max(entry.tries, mine?.tries ?? 0),
    }
  }
  return {
    ...a,
    borders,
    years: best(a.years, b.years),
    campaigns: best(a.campaigns, b.campaigns),
    daily: { ...b.daily, ...a.daily },
    endless: {
      stages: Math.max(a.endless.stages, b.endless.stages),
      points: Math.max(a.endless.points, b.endless.points),
    },
    duels: { won: Math.max(a.duels.won, b.duels.won), lost: Math.max(a.duels.lost, b.duels.lost) },
    medals: best(a.medals, b.medals, Math.min),
  }
}

/** Write one stage down. A border that got away comes back after a day, and
 * later each time it is recognised: 3, 7, 16 and 35 days. */
export function note(log: Log, round: Round, points: number, day: number): Log {
  if (round.kind === "year") {
    const id = String(round.year)
    return { ...log, years: { ...log.years, [id]: Math.max(points, log.years[id] ?? 0) } }
  }
  const old = Object.hasOwn(log.borders, round.pair) ? log.borders[round.pair] : undefined
  const entry: Entry = { best: Math.max(points, old?.best ?? 0), tries: (old?.tries ?? 0) + 1, seen: day }
  if (!tierOf(points)) Object.assign(entry, { due: day + 1, gap: 1 })
  else if (old?.gap) {
    const gap = old.due! <= day ? Math.round(old.gap * 2.2) + 1 : old.gap
    if (gap <= 35) Object.assign(entry, { due: day + gap, gap })
  }
  return { ...log, borders: { ...log.borders, [round.pair]: entry } }
}
export const pending = (log: Log, day: number) =>
  Object.entries(log.borders)
    .filter(([, e]) => e.due !== undefined && e.due <= day)
    .sort(([, a], [, b]) => a.due! - b.due!)
    .map(([pair]) => pair)

/** Days in a row. Today only counts once it has been played, but not having
 * played yet does not break the row. */
export function streak(log: Log, day: number) {
  const has = (d: number) => Object.hasOwn(log.daily, String(d))
  let d = has(day) ? day : day - 1,
    n = 0
  while (has(d)) {
    n++
    d--
  }
  return n
}
export const allStars = (log: Log) => campaigns.reduce((sum, c) => sum + starsOf(log.campaigns[c.id] ?? 0), 0)

export const ranks = [
  { name: t("Aprendiz", "Apprentice"), from: 0 },
  { name: t("Caminante", "Wayfarer"), from: 5 },
  { name: t("Guía", "Guide"), from: 15 },
  { name: t("Navegante", "Navigator"), from: 35 },
  { name: t("Cronista", "Chronicler"), from: 70 },
  { name: t("Atlante", "Atlas-bearer"), from: 120 },
  { name: t("Leyenda de los mapas", "Legend of the maps"), from: 200 },
  { name: t("Memoria del mundo", "Memory of the world"), from: 290 },
] as const
export function rankOf(recovered: number) {
  const i = ranks.filter((r) => recovered >= r.from).length - 1
  return { ...ranks[i], next: ranks[i + 1] as (typeof ranks)[number] | undefined }
}

export type Shelf = { tiers: Map<string, Tier>; perRegion: Record<string, [number, number]>; total: number }
export type Feat = {
  log: Log
  shelf: Shelf
  day: number
  run?: Run
  points?: number
  /** Details of the stage that has just ended. */
  last?: { round: Round; points: number; spent: number; km?: number }
}
export const medals: { id: string; name: string; how: string; won: (f: Feat) => boolean }[] = [
  {
    id: "bandera",
    name: t("Primera bandera", "First flag"),
    how: t("Recupera tu primera frontera.", "Recover your first border."),
    won: (f) => f.shelf.tiers.size > 0,
  },
  {
    id: "clavada",
    name: t("Aquí mismo", "Right here"),
    how: t("Clava la bandera a menos de 60 km.", "Plant the flag less than 60 km away."),
    won: (f) => (f.last?.km ?? Infinity) <= 60,
  },
  {
    id: "ayunas",
    name: t("En ayunas", "On an empty stomach"),
    how: t(
      "Consigue 700 puntos en una frontera sin nombre sin gastar víveres.",
      "Score 700 points on a border without a name without spending supplies.",
    ),
    won: (f) => f.last?.round.kind === "place" && f.last.spent === 0 && f.last.points >= 700,
  },
  {
    id: "relojero",
    name: t("Ojo de relojero", "A watchmaker’s eye"),
    how: t("Acierta la fecha exacta de un mapa.", "Get the exact date of a map."),
    won: (f) => f.last?.round.kind === "year" && f.last.points >= 850,
  },
  {
    id: "antiguo",
    name: t("Memoria de pergamino", "Parchment memory"),
    how: t(
      "Consigue 600 puntos en un mapa anterior al año 1000.",
      "Score 600 points on a map from before the year 1000.",
    ),
    won: (f) => f.last?.round.kind === "year" && f.last.round.year < 1000 && f.last.points >= 600,
  },
  {
    id: "semana",
    name: t("Siete amaneceres", "Seven sunrises"),
    how: t("Siete días seguidos de expedición.", "Seven days of expeditions in a row."),
    won: (f) => streak(f.log, f.day) >= 7,
  },
  {
    id: "mes",
    name: t("Una luna entera", "A whole moon"),
    how: t("Veintiocho días seguidos.", "Twenty-eight days in a row."),
    won: (f) => streak(f.log, f.day) >= 28,
  },
  {
    id: "redonda",
    name: t("Jornada redonda", "A perfect day"),
    how: t("Pasa de 4500 puntos en cinco etapas.", "Score 4500 points or more in five stages."),
    won: (f) => f.run?.rounds.length === 5 && (f.points ?? 0) >= 4500,
  },
  {
    id: "tenaz",
    name: t("Cuenta saldada", "Settled score"),
    how: t("Recupera una frontera que se te había escapado.", "Recover a border that had got away."),
    won: (f) =>
      f.last?.round.kind !== "year" &&
      !!f.last &&
      f.last.points >= 500 &&
      (f.log.borders[(f.last.round as { pair: string }).pair]?.tries ?? 0) > 1 &&
      f.log.borders[(f.last.round as { pair: string }).pair].gap !== undefined,
  },
  {
    id: "lejos",
    name: t("Sin retorno", "No return"),
    how: t("Llega a la etapa 15 de Sin retorno.", "Reach stage 15 of No return."),
    won: (f) => f.log.endless.stages >= 15,
  },
  {
    id: "duelo",
    name: t("Buen duelo", "Well fought"),
    how: t("Supera a quien te ha retado.", "Beat somebody who challenged you."),
    won: (f) => f.log.duels.won > 0,
  },
  {
    id: "estrellas",
    name: t("Cielo despejado", "Clear skies"),
    how: t("Reúne 18 estrellas en las rutas.", "Collect 18 stars on the routes."),
    won: (f) => allStars(f.log) >= 18,
  },
  ...regions.map((region) => ({
    id: "mitad-" + region,
    name: {
      europa: t("Del Tajo al Dniéper", "From the Tagus to the Dnieper"),
      africa: t("Del Atlas al Limpopo", "From the Atlas to the Limpopo"),
      asia: t("Del Éufrates al Mekong", "From the Euphrates to the Mekong"),
      america: t("Del Yukón a la Patagonia", "From the Yukon to Patagonia"),
    }[region],
    how: t(
      `Recupera la mitad de las fronteras de ${regionNames[region]}.`,
      `Recover half of the borders of ${region === "america" ? "the " : ""}${regionNames[region]}.`,
    ),
    won: (f: Feat) => {
      const [have, all] = f.shelf.perRegion[region] ?? [0, 1]
      return have * 2 >= all
    },
  })),
]
export function award(feat: Feat): { log: Log; fresh: string[] } {
  const fresh = medals.filter((m) => !Object.hasOwn(feat.log.medals, m.id) && m.won(feat)).map((m) => m.id)
  if (!fresh.length) return { log: feat.log, fresh }
  return {
    log: {
      ...feat.log,
      medals: { ...feat.log.medals, ...Object.fromEntries(fresh.map((id) => [id, feat.day])) },
    },
    fresh,
  }
}
