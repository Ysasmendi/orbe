import type { Position } from "../geo.ts"
import { RAD, toWorld } from "../geo.ts"
import { t } from "../i18n.ts"

export type FileList = Record<string, [hash: string, bytes: number]>
export type PackId = "world" | "close" | "sound"

export const packs: { id: PackId; title: string; line: string }[] = [
  {
    id: "world",
    title: t("El atlas entero", "The whole atlas"),
    line: t(
      "Todas las fronteras, los mapas históricos, los relatos, las capas y el relieve de los continentes.",
      "Every border, historical map, story and layer, and the relief of the continents.",
    ),
  },
  {
    id: "close",
    title: t("Paisajes de cerca", "Landscapes up close"),
    line: t(
      "El detalle de los viajes, los vuelos y las grandes cumbres.",
      "The detail of the journeys, the flights and the great summits.",
    ),
  },
  {
    id: "sound",
    title: t("Música y voces", "Music and voices"),
    line: t(
      "La música y la narración de los cuatro documentales en español.",
      "Music and the English narration of all four documentaries.",
    ),
  },
]

const audio = /\.(?:mp3|ogg|opus|m4a|wav)$/
// Finished recordings are for keeping outside the app. It never plays them.
const recording = /^music\/(?!orchestra\.mp3$).*\.mp3$/

/** Sort every published file into a pack. New folders join the atlas by
 * themselves, so a feature added later also works without a connection. */
export function packOf(
  path: string,
  { phone, english }: { phone: boolean; english: boolean },
  all: FileList,
) {
  if (recording.test(path)) return
  const narration = /^films\/voice\/(es|en)\//.exec(path)
  if (narration) return narration[1] === (english ? "en" : "es") ? ("sound" as const) : undefined
  const inEnglish = /(?:^|\/)en\//.test(path)
  if (inEnglish !== english) {
    if (inEnglish) return
    if (Object.hasOwn(all, path.replace(/([^/]+)$/, "en/$1"))) return
  }
  const planet = /^earth\/(preview|globe|clouds)(-phone)?\.webp$/.exec(path)
  if (planet && !!planet[2] !== phone) return
  if (audio.test(path) || path.startsWith("music/")) return "sound" as const
  if (/^earth\/(?:guides|details)\//.test(path)) return "close" as const
  return "world" as const
}

export function filesOf(id: PackId, device: { phone: boolean; english: boolean }, all: FileList) {
  return Object.keys(all).filter((path) => packOf(path, device, all) === id)
}

export type Area = Position & { name: string; radius: number; tiles: string[] }
export const MAX_AREAS = 12

/** Map squares for a circle around a place, from the regional view down to
 * the closest level that still fits in a modest number of downloads. */
export function areaTiles(center: Position, radius: number, limit = 100) {
  const { x, y } = toWorld(center)
  // Squares shrink towards the poles. Keep a smaller circle there.
  const widest = (0.5 * (Math.sqrt(limit) - 2) * 40075 * Math.max(0.08, Math.cos(center.lat * RAD))) / 2 ** 7
  radius = Math.min(radius, widest)
  const ids: { z: number; x: number; y: number }[] = []
  for (let z = 7; z <= 13; z++) {
    const n = 2 ** z
    const reach = (radius * n) / (40075 * Math.max(0.08, Math.cos(center.lat * RAD)))
    const left = Math.floor(x * n - reach),
      right = Math.floor(x * n + reach)
    const top = Math.max(0, Math.floor(y * n - reach)),
      bottom = Math.min(n - 1, Math.floor(y * n + reach))
    if ((right - left + 1) * (bottom - top + 1) > limit) break
    for (let row = top; row <= bottom; row++)
      for (let column = left; column <= right; column++) ids.push({ z, x: (column + n) % n, y: row })
  }
  return ids
}
