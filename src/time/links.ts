import { epochById, epochByYear, mapId } from "../epochs.ts"
import type { Epoch } from "../epochs.ts"
import type { Position } from "../geo.ts"

/** A tool of the time machine, as the address bar describes it. */
export type Age =
  /** The centuries as a film, or only the life of one state. */
  | { mode: "film"; life?: string }
  | { mode: "place" }
  | { mode: "life"; life?: string }
  | { mode: "dates"; other: Epoch }

const roots = { film: "#pelicula", place: "#lugar", life: "#vida", dates: "#fechas" } as const
export const agePattern = /^#(?:pelicula|lugar|vida|fechas)(?:\/|$)/

export function ageLink(age: Age, date: Epoch, spot?: Position) {
  const parts: string[] = [roots[age.mode]]
  if (age.mode === "place" && spot) parts.push(spot.lat.toFixed(4) + "," + spot.lon.toFixed(4))
  if ((age.mode === "life" || age.mode === "film") && age.life) parts.push(encodeURIComponent(age.life))
  parts.push(mapId(date))
  if (age.mode === "dates") parts.push(mapId(age.other))
  return parts.join("/")
}

const world = (id?: string) => {
  const epoch = id ? epochById.get(id) : undefined
  return epoch?.year && !epoch.regional ? epoch : undefined
}
const text = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return
  }
}

export function readAge(hash: string) {
  if (!agePattern.test(hash)) return
  const [root, ...parts] = hash.split("/")
  const mode = (Object.keys(roots) as Age["mode"][]).find((key) => roots[key] === root)!
  let age: Age, spot: Position | undefined
  if (mode === "place") {
    age = { mode }
    const point = parts[0]?.split(",").map(Number)
    if (point?.length === 2 && Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180) {
      spot = { lat: point[0], lon: point[1] }
      parts.shift()
    }
  } else if (mode === "dates") {
    const other = world(parts[1]) ?? epochByYear.get(1919)!
    age = { mode, other }
    parts.splice(1, 1)
  } else age = { mode, life: parts[0] && !world(parts[0]) ? text(parts.shift()!) : undefined }
  const start = { film: age.mode === "film" && !age.life ? -500 : 1914, place: 1914, life: 1914, dates: 1914 }
  const date = world(parts[0]) ?? epochByYear.get(start[mode])!
  return { age, date, spot, camera: parts[1] as string | undefined, dated: !!world(parts[0]) }
}
