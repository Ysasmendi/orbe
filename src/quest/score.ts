import { t } from "../i18n.ts"
import { countryAt } from "../atlas.ts"
import type { Areas, Border } from "../atlas.ts"
import { angular, R } from "../geo.ts"
import type { Position } from "../geo.ts"
import { resample } from "../trace.ts"

export const FULL = 1000
export type PlaceScore = {
  km: number
  flag: number
  country: number
  reason: number
  saved: number
  total: number
}

/** Distance to the nearest point of the line, over the curve of the Earth. */
export function awayFrom(border: Border, place: Position) {
  let best = Infinity,
    at: Position = border.frame
  for (const { points } of border.sections)
    for (const [lon, lat] of resample(points, 60)) {
      const d = angular({ lon, lat }, place)
      if (d < best) {
        best = d
        at = { lon, lat }
      }
    }
  return { km: best * R, at }
}
/** Full marks within 60 km, half of them at some 1300 km. */
export const nearness = (km: number) => (km <= 60 ? 1 : Math.exp(-(km - 60) / 1800))

export function placeScore(
  border: Border,
  flag: Position,
  areas: Areas,
  right: boolean,
  left: number,
  supplies: number,
): PlaceScore {
  const { km } = awayFrom(border, flag)
  const near = nearness(km)
  const code = countryAt(areas, flag)
  const country = km <= 60 || code === border.a.code || code === border.b.code ? 100 : 0
  const points = Math.round(600 * near)
  const reason = right ? 150 : 0
  // Supplies are worth something only if they brought you near the place.
  const saved = Math.round(150 * (left / supplies) * near)
  return { km, flag: points, country, reason, saved, total: points + country + reason + saved }
}
export const linesScore = (tries: number, asked: boolean) =>
  tries === 1 ? FULL - (asked ? 250 : 0) : tries === 2 ? 350 - (asked ? 100 : 0) : 0
export function yearScore(steps: number, asked: number) {
  const base = [1000, 800, 620, 460, 320, 200, 100][Math.abs(steps)] ?? 0
  return Math.max(0, base - 50 * asked)
}

export type Tier = 0 | 1 | 2 | 3
export const tiers = [
  t("Sin recuperar", "Not recovered"),
  t("Bronce", "Bronze"),
  t("Plata", "Silver"),
  t("Oro", "Gold"),
] as const
export const tierOf = (points: number): Tier =>
  points >= 850 ? 3 : points >= 700 ? 2 : points >= 500 ? 1 : 0
/** A drawn border counts in the same collection. */
export const fromTrace = (share: number) =>
  share >= 0.8 ? 900 : share >= 0.55 ? 750 : share >= 0.3 ? 550 : 0
export const square = (points: number) => ["⬛", "🟫", "⬜", "🟨"][tierOf(points)]
