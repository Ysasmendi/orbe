import type { Snapshot } from "../layers.ts"
import type { Point } from "../geo.ts"
import { SEAM } from "./ledger.ts"

/** The territories of one date, painted flat for the globe to wear. */
export type Sheet = {
  key: string
  canvas: HTMLCanvasElement
  /** Blurs the edges of the maps whose lines are only a guide. */
  soft: number
}
/** What the globe wears now. The second sheet covers the first one by
 * dissolving over it or from a line on the screen to the right. */
export type Veil = { a?: Sheet; b?: Sheet; mix: number; split?: number }

export type Paint = (name: string) => [colour: string, strength: number]

export function paintSheet(key: string, { year, areas }: Snapshot, paint: Paint, width: number): Sheet {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = width / 2
  const ctx = canvas.getContext("2d")!
  const scale = width / 360
  ctx.setTransform(scale, 0, 0, -scale, width / 2, width / 4)
  const trace = (ring: Point[], path: Path2D) => {
    let x = Infinity,
      y = Infinity
    ring.forEach(([lon, lat], i) => {
      // Skip the corners that would fall on the same dot.
      if (i && i < ring.length - 1 && Math.abs(lon - x) + Math.abs(lat - y) < 0.35 / scale) return
      if (i) path.lineTo(lon, lat)
      else path.moveTo(lon, lat)
      x = lon
      y = lat
    })
    path.closePath()
  }
  // Where territories overlap, the first one of the source wins.
  for (let i = areas.length - 1; i >= 0; i--) {
    const { code, rings } = areas[i]
    const [colour, strength] = paint(code)
    const path = new Path2D()
    for (const ring of rings) trace(ring, path)
    // Remove whatever lies beneath instead of mixing both tints.
    ctx.globalCompositeOperation = "destination-out"
    ctx.globalAlpha = 1
    ctx.fill(path, "evenodd")
    ctx.globalCompositeOperation = "lighter"
    ctx.globalAlpha = strength
    ctx.fillStyle = colour
    ctx.fill(path, "evenodd")
  }
  return { key, canvas, soft: year >= SEAM ? 0 : year >= 1492 ? 0.9 : 1.8 }
}
