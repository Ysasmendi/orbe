import { fetchAreas, fetchAtlas } from "../atlas.ts"
import type { Areas, Atlas } from "../atlas.ts"
import type { Point } from "../geo.ts"
import { t } from "../i18n.ts"
import { collection } from "../layers.ts"
import type { Layers, Plate } from "./model.ts"
import { featured, fenced, quakeSize, sandWall } from "./plates.ts"

export type Relief = { w: number; h: number; height: Uint8Array }
export type Scenery = { areas: Areas; borders: Point[][]; relief: Relief; atlas: Atlas }

async function relief(): Promise<Relief> {
  const reply = await fetch("./earth/height.webp")
  if (!reply.ok) throw new Error("Falta el relieve")
  const image = await createImageBitmap(await reply.blob(), { colorSpaceConversion: "none" })
  const canvas = document.createElement("canvas")
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const height = Uint8Array.from({ length: canvas.width * canvas.height }, (_, i) => data[i * 4])
  return { w: canvas.width, h: canvas.height, height }
}

let pending: Promise<Scenery> | undefined
export function scenery() {
  pending ??= Promise.all([fetchAtlas(), fetchAreas(), relief()])
    .then(([atlas, areas, relief]) => ({
      atlas,
      areas,
      relief,
      borders: atlas.sections.map((s) => s.points),
    }))
    .catch((error) => {
      pending = undefined
      throw error
    })
  return pending
}

const ready = new Map<string, Layers>()
export async function layersOf(plate: Plate, { atlas }: Scenery): Promise<Layers> {
  const known = ready.get(plate.id)
  if (known) return known
  const layers: Layers = { lines: [], dots: [] }
  const add = (pairs: string[], strong: boolean) => {
    for (const pair of pairs)
      for (const { points } of atlas.borders[pair].sections)
        layers.lines.push({ points, strong, tone: strong ? "gold" : "coral", pair })
  }
  if (plate.id === "muros") {
    add(fenced, false)
    add(featured, true)
    layers.lines.push({ points: sandWall, strong: true, tone: "gold" })
  } else if (plate.id === "rectas") {
    const africa = t("África", "Africa")
    for (const { points, type, pair } of atlas.sections) {
      const { a, b } = atlas.borders[pair]
      if (a.region !== africa && b.region !== africa) continue
      const straight = type === "straight"
      layers.lines.push({ points, pair, strong: straight, tone: straight ? "gold" : "blue" })
    }
  } else if (plate.id === "telon") {
    const reply = await fetch("./plates/telon.json")
    if (!reply.ok) throw new Error("Falta el trazado")
    for (const points of (await reply.json()) as Point[][])
      layers.lines.push({ points, strong: true, tone: "gold" })
  } else if (plate.id === "sacudida") {
    const own = new Set(plate.marks.map((m) => m.link))
    for (const { id, lon, lat, badge } of await collection("quake"))
      if (!own.has("#capa/quake/" + id))
        layers.dots.push({ id, lon, lat, size: quakeSize(Number(badge.slice(2).replace(",", "."))) })
  }
  ready.set(plate.id, layers)
  return layers
}
