import { t } from "../i18n.ts"
import type { Atlas } from "../atlas.ts"
import type { Position } from "../geo.ts"
import { clamp, wrap } from "../geo.ts"
import { campaigns, hasLines, playable, years } from "./rounds.ts"
import type { Round } from "./rounds.ts"

/** What someone did in one stage: the points, and where the flag went, which
 * line was chosen or which year was given. */
export type Mark = { points: number; flag?: Position; choice?: number }
export type Challenge = { title: string; rounds: Round[]; marks: Mark[] }

const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
const MOST = 12
const number = (n: number, size: number) =>
  Array.from({ length: size }, (_, i) => digits[Math.floor(n / 64 ** (size - 1 - i)) % 64]).join("")

function digest(text: string) {
  let h = 7
  for (const c of text) h = (h * 31 + digits.indexOf(c)) % 4093
  return number(h, 2)
}
// The address must not say which borders are inside. This is a curtain, not
// a lock: anybody who reads this file can lift it.
function veil(text: string, sign: 1 | -1) {
  let k = 23
  return [...text]
    .map((c) => {
      const i = digits.indexOf(c)
      const out = (i + sign * k + 64 * 64) % 64
      k = (k * 5 + (sign > 0 ? i : out) + 11) % 64
      return digits[out]
    })
    .join("")
}

/** The name of the expedition, in one character. */
export function titleOf(code: number) {
  if (code === 1) return t("Expedición del día", "Daily expedition")
  if (code === 2) return t("Expedición libre", "Free expedition")
  if (code === 3) return t("Cuentas pendientes", "Unfinished business")
  if (code === 4) return t("Sin retorno", "No return")
  return campaigns[code - 10]?.name ?? t("Expedición", "Expedition")
}

export function writeChallenge(code: number, rounds: Round[], marks: Mark[]) {
  let text = "B" + number(code, 1)
  rounds.forEach((round, i) => {
    if (round.kind === "year") text += "c" + number(round.year + 2000, 3)
    else text += (round.kind === "place" ? "a" : "b") + round.pair.replace("-", "") + number(round.variant, 1)
    const { points, flag, choice } = marks[i]
    text += number(points, 2)
    if (round.kind === "place") {
      const { lon, lat } = flag ?? { lon: 0, lat: 0 }
      text += number(Math.round((wrap(lon) + 180) * 100), 3) + number(Math.round((lat + 90) * 100), 3)
    } else text += number((choice ?? 0) + 2000, 2)
  })
  return veil(text + digest(text), 1)
}

/** Undefined for damaged links and for borders that no longer exist. */
export function readChallenge(link: string, atlas: Atlas): (Challenge & { code: number }) | undefined {
  if (!/^[\w-]{8,400}$/.test(link)) return
  const whole = veil(link, -1)
  const text = whole.slice(0, -2)
  if (digest(text) !== whole.slice(-2) || text[0] !== "B") return
  let at = 1
  const read = (size: number) => {
    let n = 0
    for (let i = 0; i < size; i++) n = n * 64 + digits.indexOf(text[at++] ?? "A")
    return n
  }
  const code = read(1)
  const rounds: Round[] = [],
    marks: Mark[] = []
  const pairs = new Set(playable(atlas).map((b) => b.pair))
  while (at < text.length) {
    const kind = text[at++]
    if (kind === "c") {
      const year = read(3) - 2000
      if (!years.includes(year)) return
      rounds.push({ kind: "year", year, variant: 0 })
      const points = read(2)
      marks.push({ points: clamp(points, 0, 1000), choice: read(2) - 2000 })
      continue
    }
    if (kind !== "a" && kind !== "b") return
    const pair = text.slice(at, at + 3) + "-" + text.slice(at + 3, at + 6)
    at += 6
    const variant = read(1)
    if (!pairs.has(pair) || (kind === "b" && !hasLines(atlas.borders[pair]))) return
    rounds.push({ kind: kind === "a" ? "place" : "lines", pair, variant })
    const points = clamp(read(2), 0, 1000)
    if (kind === "a") {
      const lon = clamp(read(3) / 100 - 180, -180, 180)
      marks.push({ points, flag: { lon, lat: clamp(read(3) / 100 - 90, -90, 90) } })
    } else marks.push({ points, choice: read(2) - 2000 })
  }
  if (at !== text.length || !rounds.length || rounds.length > MOST) return
  return { code, title: titleOf(code), rounds, marks }
}
