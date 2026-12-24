import { R, clamp, smooth, fromWorld, RAD } from "../geo.ts"
import type { Painter, RenderState } from "./renderer.ts"
import { TileCache, readImage } from "./tiles.ts"
import type { Pixels, Raster } from "./tiles.ts"
import { ancestor, visibleCells } from "./quadtree.ts"
import type { Sheet } from "../time/sheet.ts"

// Bilinear lookup for CPU-projected maps. Preserve the two-pixel buffer
// around each local patch so that the joins remain invisible.
function sample(data: Pixels, x: number, y: number, offset: number) {
  const { w, h, rgba } = data
  x = clamp(x, 0, w - 1.00001)
  y = clamp(y, 0, h - 1.00001)
  const ax = x % 1,
    ay = y % 1
  const i = ((x | 0) + (y | 0) * w) * 4 + offset
  const a = rgba[i] + (rgba[i + 4] - rgba[i]) * ax
  const j = i + w * 4
  const b = rgba[j] + (rgba[j + 4] - rgba[j]) * ax
  return a + (b - a) * ay
}

/** The same test as in terrain.frag.glsl. */
const isSea = (red: number, green: number, blue: number) =>
  smooth(10, 43, blue - red) * smooth(-17, 17, blue - green) > 0.4

function shade(r: Raster, z: number, row: number) {
  const { w, h, rgba } = r.data!
  const values = new Uint8ClampedArray(rgba.length)
  const metres =
    ((R * 2 * Math.PI * 1000) / (w * 2 ** z)) * Math.cos(fromWorld(0, (row + 0.5) / 2 ** z).lat * RAD)
  const read = (i: number) => rgba[i] * 256 + rgba[i + 1]
  for (let i = 0; i < values.length; i += 4) {
    if (read(i) <= 32768) {
      values[i] = 128
      continue
    }
    const east = ((i / 4) % w < w - 1 ? read(i + 4) : read(i)) - ((i / 4) % w > 0 ? read(i - 4) : read(i))
    const south =
      (i + 4 * w < values.length ? read(i + 4 * w) : read(i)) - (i >= 4 * w ? read(i - 4 * w) : read(i))
    values[i] = 128 + clamp(((east + south) / metres) * 70, -76, 45)
  }
  return { w, h, rgba: values }
}

/** Software projection for browsers where a WebGL2 context cannot be created. */
export class CanvasRenderer implements Painter {
  readonly lowPower = true
  readonly tiles: TileCache
  private ctx: CanvasRenderingContext2D
  private buffer = document.createElement("canvas")
  private ratio = 1
  private shades = new WeakMap<Raster, Pixels>()
  private overview = new WeakMap<Raster, Pixels>()
  private pasts = new WeakMap<Sheet, Pixels>()
  constructor(canvas: HTMLCanvasElement, redraw: () => void) {
    this.ctx = canvas.getContext("2d", { alpha: true, willReadFrequently: true })!
    this.tiles = new TileCache(redraw, (r) => r.bitmap.close())
    this.tiles.detail = false
  }

  resize(w: number, h: number, ratio: number) {
    this.ratio = Math.min(ratio, Math.sqrt(2350000 / (w * h)))
    this.ctx.canvas.width = Math.round(w * this.ratio)
    this.ctx.canvas.height = Math.round(h * this.ratio)
  }

  /** A small copy of a date that can be read pixel by pixel. */
  private past(sheet?: Sheet) {
    if (!sheet) return
    let pixels = this.pasts.get(sheet)
    if (!pixels) {
      const small = document.createElement("canvas")
      const w = (small.width = 1440),
        h = (small.height = 720)
      const ctx = small.getContext("2d", { willReadFrequently: true })!
      ctx.drawImage(sheet.canvas, 0, 0, w, h)
      pixels = { w, h, rgba: ctx.getImageData(0, 0, w, h).data }
      this.pasts.set(sheet, pixels)
    }
    return pixels
  }

  draw({ view, layers, moving, time, allowDownload, world, past, heavens, studio }: RenderState) {
    const base = this.tiles.base?.color
    if (!base) return
    const cells = view.range < 6500 ? visibleCells(view) : []
    const tiles = this.tiles
    if (cells.length) tiles.plan(cells, view, allowDownload)
    const colors: Pixels[] = []
    const shading = new Map<number, Map<number, Pixels>>()
    if (!moving)
      for (const cell of cells) {
        if (cell.z < 5 || cell.cap) continue
        const map = tiles.surface(cell)
        if (map !== tiles.base && map.color) {
          const [, x, y] = ancestor(cell, 5).split("/").map(Number)
          map.color.data ??= readImage(map.color.bitmap)
          colors[y * 32 + x] = map.color.data
        }
        const fine = tiles.remote(cell)
        if (!fine) continue
        let light = this.shades.get(fine.height)
        if (!light) {
          light = shade(fine.height, fine.z, fine.y)
          this.shades.set(fine.height, light)
        }
        const size = 2 ** fine.z
        if (!shading.has(size)) shading.set(size, new Map())
        shading.get(size)!.set(fine.y * size + Math.floor(cell.x / 2 ** (cell.z - fine.z)), light)
      }
    const levels = [...shading.keys()].sort((a, b) => b - a)
    const small = view.range > 16000
    if (small && !this.overview.has(base)) this.overview.set(base, readImage(base.bitmap, 2048))
    const source = small ? this.overview.get(base)! : (base.data ??= readImage(base.bitmap))
    const clouds = this.tiles.clouds
    if (clouds) clouds.data ??= readImage(clouds.bitmap, 2048)
    const c = clouds?.data
    const ratio = moving ? Math.min(0.6, this.ratio) : this.ratio
    const w = (this.buffer.width = Math.round(view.width * ratio))
    const h = (this.buffer.height = Math.round(view.height * ratio))
    const surface = this.buffer.getContext("2d", { willReadFrequently: true })!
    const output = surface.createImageData(w, h)
    const { eye, right, up, back, range } = view
    const f = view.opticalFocal * ratio
    const local = 1 - smooth(500, 6600, range)
    const edge = eye[0] ** 2 + eye[1] ** 2 + eye[2] ** 2 - R * R
    const sun = heavens.sun
    const night = this.tiles.night
    if (night) night.data ??= readImage(night.bitmap, 2048)
    const lamps = layers.lamps && !studio ? night?.data : undefined
    const settled = world?.pixels
    const front = world ? world.progress() * 65535 : 0
    const land = tiles.base?.height.data
    const before = this.past(past?.a),
      after = this.past(past?.b)
    const edgeX = past?.split === undefined ? undefined : past.split * w
    const tints = world?.tints()
    const chosen = world?.chosen
    const covers = world?.covers
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const index = (j * w + i) * 4
        const u = (i + 0.5 - view.cx * ratio) / f,
          v = (view.cy * ratio - j - 0.5) / f
        const a = u * right[0] + v * up[0] - back[0],
          b = u * right[1] + v * up[1] - back[1],
          d = u * right[2] + v * up[2] - back[2]
        const len = 1 + u * u + v * v
        const dot = -(a * eye[0] + b * eye[1] + d * eye[2])
        const det = dot * dot - len * edge
        if (det < 0) {
          const halo = Math.exp((det / len / (R * R)) * 15)
          if (halo < 0.003) continue
          output.data[index] = 40
          output.data[index + 1] = 133
          output.data[index + 2] = 239
          output.data[index + 3] = 255 * halo
          continue
        }
        const k = (dot - Math.sqrt(det)) / len
        const x = (eye[0] + k * a) / R,
          y = (eye[1] + k * b) / R,
          z = (eye[2] + k * d) / R
        const lon = (Math.atan2(x, z) / (2 * Math.PI) + 0.5) % 1
        const lat = 0.5 - Math.asin(clamp(y, -1, 1)) / Math.PI
        let image = source,
          sx = lon * source.w - 0.5,
          sy = lat * source.h - 0.5,
          shadeFactor = 1
        if (colors.length && lat > 0.0275 && lat < 0.9725) {
          const merc = 0.5 - Math.atanh(y) / (2 * Math.PI)
          const patch = colors[Math.floor(merc * 32) * 32 + Math.floor(lon * 32)]
          if (patch) {
            image = patch
            sx = 1.5 + ((lon * 32) % 1) * (image.w - 4)
            sy = 1.5 + ((merc * 32) % 1) * (image.h - 4)
          }
          for (const n of levels) {
            const light = shading.get(n)!.get(Math.floor(merc * n) * n + Math.floor(lon * n))
            if (!light) continue
            shadeFactor =
              sample(light, ((lon * n) % 1) * light.w - 0.5, ((merc * n) % 1) * light.h - 0.5, 0) / 128
            break
          }
        }
        const facing = Math.sqrt(det / len) / R
        const lum = x * sun[0] + y * sun[1] + z * sun[2]
        const day = 0.2 + 0.86 * smooth(-0.14, 0.42, lum)
        const light = (studio ? Math.max(0.6, day) : day) * (1 - local) + local
        const dusk = lamps ? (1 - smooth(-0.1, 0.03, lum)) * (1 - local) : 0
        const lamp =
          dusk && lamps
            ? lamps.rgba[4 * (Math.floor(lat * lamps.h) * lamps.w + Math.floor(lon * lamps.w))] * dusk
            : 0
        const haze = (1 - facing) ** 5 * (1 - local)
        const cloud =
          c && layers.clouds
            ? (c.rgba[
                4 * (Math.floor(((lon + 1 - ((time / 2250000) % 1)) % 1) * c.w) + Math.floor(lat * c.h) * c.w)
              ] /
                650) *
              (1 - local)
            : 0
        let tint: number[] | undefined
        if (settled && tints) {
          const cell =
            Math.min(world.height - 1, Math.floor(lat * world.height)) * world.width +
            Math.floor(lon * world.width)
          const at = cell * 4
          if (settled[at + 3] && settled[at + 1] * 256 + settled[at + 2] <= front)
            tint = tints[settled[at] - 1]
          if (tint && !tint[3]) tint = undefined
          if (tint && chosen !== undefined && chosen !== settled[at])
            tint = [tint[0] * 0.62, tint[1] * 0.62, tint[2] * 0.62]
          if (tint && covers !== "all") {
            const wet = isSea(sample(image, sx, sy, 0), sample(image, sx, sy, 1), sample(image, sx, sy, 2))
            if (wet !== (covers === "sea")) tint = undefined
          }
        }
        // No dissolve here: each pixel shows whichever date weighs more.
        const old = (edgeX === undefined ? past && past.mix >= 0.5 : i >= edgeX) ? after : before
        let strength = 0
        if (old) {
          const at =
            4 * (Math.min(old.h - 1, Math.floor(lat * old.h)) * old.w + (Math.floor(lon * old.w) % old.w))
          const dry = !land || sample(land, lon * land.w - 0.5, lat * land.h - 0.5, 0) > 0
          if (dry && old.rgba[at + 3]) {
            strength = old.rgba[at + 3] / 255
            tint = [old.rgba[at], old.rgba[at + 1], old.rgba[at + 2]]
          }
        }
        for (let t = 0; t < 3; t++) {
          let color = sample(image, sx, sy, t) * shadeFactor * (1 - cloud) + 255 * cloud
          if (tint && strength) color += (color * 0.5 + tint[t] * 0.42 - color) * strength
          else if (tint) color = color * 0.45 + tint[t] * 0.45
          output.data[index + t] =
            color * light + haze * light * (t === 0 ? 78 : t === 1 ? 150 : 230) + lamp * [1.5, 1, 0.5][t]
        }
        output.data[index + 3] = 255
      }
    surface.putImageData(output, 0, 0)
    this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height)
    this.ctx.drawImage(this.buffer, 0, 0, this.ctx.canvas.width, this.ctx.canvas.height)
  }

  destroy() {
    this.tiles.dispose()
  }
}
