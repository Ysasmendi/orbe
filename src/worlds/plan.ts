import { t } from "../i18n.ts"
import { clamp } from "../geo.ts"
import { everyChoice, keyOf, natural } from "./rules.ts"
import type { Choice } from "./rules.ts"

export type Founded = { name: string; lon: number; lat: number }
/** Everything that distinguishes one simulated world from another. */
export type Plan = {
  choice: Choice
  /** Everyone starts at the same time, instead of ending with their size. */
  level: boolean
  removed: string[]
  founded: Founded[]
}
export const firstPlan: Plan = { choice: natural, level: false, removed: [], founded: [] }

export const MOST_FOUNDED = 12
export const LONGEST_NAME = 24
export const cleanName = (text: string) =>
  [...text.replace(/[\p{C}\s]+/gu, " ").trim()].slice(0, LONGEST_NAME).join("").trim()

const coordinate = (value: number) => String(Math.round(value * 100))

/** #mundo/210/sin-FRA-ESP/con-4038_-370_Nombre */
export function writePlan({ choice, level, removed, founded }: Plan) {
  const parts = ["#mundo", keyOf(choice) + (level ? "i" : "")]
  if (removed.length) parts.push(["sin", ...removed].join("-"))
  for (const { name, lon, lat } of founded)
    parts.push("con_" + [coordinate(lat), coordinate(lon), encodeURIComponent(name)].join("_"))
  return parts.join("/")
}

export function readPlan(hash: string, codes: (code: string) => boolean): Plan {
  const [, rules = "", ...rest] = hash.split("/")
  const choice = everyChoice.find((c) => rules.startsWith(keyOf(c)))
  const plan: Plan = { ...firstPlan, choice: choice ?? natural, level: !!choice && rules.endsWith("i") }
  for (const part of rest) {
    if (part.startsWith("sin-")) plan.removed = [...new Set(part.slice(4).split("-"))].filter(codes)
    else if (part.startsWith("con_") && plan.founded.length < MOST_FOUNDED) {
      const [, lat, lon, ...words] = part.split("_")
      let name = ""
      try {
        name = cleanName(decodeURIComponent(words.join("_")))
      } catch {
        // A cut link still keeps the place.
      }
      const [y, x] = [Number(lat || NaN) / 100, Number(lon || NaN) / 100]
      if (!Number.isFinite(y) || !Number.isFinite(x)) continue
      plan.founded = [
        ...plan.founded,
        { name: name || t("País nuevo", "New country"), lat: clamp(y, -89, 89), lon: clamp(x, -180, 180) },
      ]
    }
  }
  return plan
}
