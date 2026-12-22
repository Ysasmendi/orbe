import { angular, clamp, fromWorld, R, RAD, toWorld } from "../geo.ts"
import type { Position } from "../geo.ts"
import type { Projection } from "./camera.ts"
import { ancestor, tileId } from "./quadtree.ts"
import type { Cell } from "./quadtree.ts"
import regions from "./regions.json" with { type: "json" }

const guides = { dem: new Set(regions.dem as string[]), cover: new Set(regions.cover as string[]) }

export type Pixels = { w: number; h: number; rgba: Uint8ClampedArray }
export type Raster = { bitmap: ImageBitmap; data?: Pixels }
export type Surface = { color?: Raster; height: Raster; remote: boolean; id: string }
type JobType = "local" | "dem" | "cover"
type Request = { id: string; priority: number; type: JobType; bundled?: string }
type Tile = Surface | { cover: Raster; id: string }

export function coverUrl(id: string) {
  const [z, x, y] = id.split("/")
  return (
    "https://wmts.terrascope.be/?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&" +
    "LAYER=esa-worldcover-map-10m-2021-v2_map&STYLE=default&TIME=2021-01-01&" +
    "TILEMATRIXSET=EPSG:3857&TILEMATRIX=" +
    z +
    "&TILECOL=" +
    x +
    "&TILEROW=" +
    y +
    "&FORMAT=image/png"
  )
}

// Normalized coordinates of a mesh inside the available source image.
export function sourceCrop(cell: Cell, z: number) {
  const scale = 1 / 2 ** (cell.z - z)
  return { x: (cell.x * scale) % 1, y: (cell.y * scale) % 1, scale }
}

export function readImage(bitmap: ImageBitmap, limit = Infinity): Pixels {
  const c = document.createElement("canvas")
  const w = (c.width = Math.min(bitmap.width, limit)),
    h = (c.height = Math.round((bitmap.height * w) / bitmap.width))
  const ctx = c.getContext("2d", { willReadFrequently: true })!
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(bitmap, 0, 0, w, h)
  return { w, h, rgba: ctx.getImageData(0, 0, w, h).data }
}

export async function raster(url: string, signal: AbortSignal, read = false): Promise<Raster> {
  const res = await fetch(url, { signal, credentials: "same-origin", referrerPolicy: "no-referrer" })
  if (!res.ok) throw new Error("No se pudo leer el mosaico")
  const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none" })
  if (signal.aborted) {
    bitmap.close()
    throw new DOMException("Cancelado", "AbortError")
  }
  return { bitmap, data: read ? readImage(bitmap) : undefined }
}

function heightSample(data: Pixels, u: number, v: number, remote = false) {
  const { w, h, rgba } = data
  const x = clamp(w * u - 0.5, 0, w - 1.00001),
    y = clamp(h * v - 0.5, 0, h - 1.00001)
  const tx = x % 1,
    ty = y % 1
  const pos = (Math.floor(y) * w + Math.floor(x)) * 4
  function read(i: number) {
    return remote ? (rgba[i] * 256 + rgba[i + 1] + rgba[i + 2] / 256 - 32768) * 0.001 : rgba[i] / 255
  }
  const a = read(pos) * (1 - tx) + read(pos + 4) * tx
  const b = read(pos + w * 4) * (1 - tx) + read(pos + w * 4 + 4) * tx
  const raw = a * (1 - ty) + b * ty
  return remote ? clamp(raw, 0, 9) : raw * raw * 9
}

/** Bounds CPU memory and GPU lifetime together. Never queue a pyramid on a flyby. */
export class TileCache {
  base?: Surface
  clouds?: Raster
  detail = true
  relief = true
  private wanted = new Set<string>()
  private requests = new Map<string, AbortController>()
  private cache = new Map<string, Tile>()
  private pending: Request[] = []
  private failed = new Map<string, number>()
  private errors = { dem: 0, cover: 0 }
  private retryAfter = { dem: 0, cover: 0 }
  private life = new AbortController()
  private highLevel = 5
  private invalidate: () => void
  private release: (r: Raster) => void
  private maxTiles = 144
  private coverRequests = 0

  constructor(invalidate: () => void, release: (r: Raster) => void) {
    this.invalidate = invalidate
    this.release = release
    if (window.innerWidth < 740) this.maxTiles = 96
    window.addEventListener(
      "online",
      () => {
        this.errors = { dem: 0, cover: 0 }
        this.retryAfter = { dem: 0, cover: 0 }
        this.failed.clear()
        this.invalidate()
      },
      { signal: this.life.signal },
    )
  }

  get localOnly() {
    return this.detail && this.highLevel > 5 && this.errors.dem >= 5
  }

  async load() {
    const signal = this.life.signal
    const [color, height] = await Promise.all([
      raster("./earth/preview.webp", signal),
      raster("./earth/height.webp", signal, true),
    ])
    if (signal.aborted) return
    this.base = { id: "base", color, height, remote: false }
    this.invalidate()
    if (this.supportsLargeTexture()) {
      raster("./earth/globe.webp", signal)
        .then((fine) => {
          if (!this.base || signal.aborted) return
          this.release(color)
          this.base.color = fine
          this.invalidate()
        })
        .catch(() => {})
    }
    raster("./earth/clouds.webp", signal)
      .then((c) => {
        this.clouds = c
        this.invalidate()
      })
      .catch(() => {})
  }

  supportsLargeTexture = () => true

  private drop(t: Tile) {
    if ("cover" in t) {
      this.release(t.cover)
      return
    }
    if (t.color) this.release(t.color)
    this.release(t.height)
  }

  dispose() {
    this.life.abort()
    for (const a of this.requests.values()) a.abort()
    this.pending = []
    if (this.base) this.drop(this.base)
    this.base = undefined
    if (this.clouds) this.release(this.clouds)
    for (const tile of this.cache.values()) this.drop(tile)
    this.cache.clear()
  }

  plan(cells: Cell[], view: Projection, allowDownload: boolean) {
    const now = performance.now()
    const wants = new Map<string, Request>()
    this.highLevel = 5
    for (const [id, expiry] of this.failed) if (expiry < now) this.failed.delete(id)
    const put = (id: string, priority: number, type: JobType) => {
      const key = type === "cover" ? id.slice(6) : id
      const bundled =
        type !== "local" && guides[type].has(key)
          ? "./earth/guides/" + type + "-" + key.replaceAll("/", "-") + ".webp"
          : undefined
      if (!bundled && type !== "local" && !this.detail) return
      if (bundled) priority *= 0.28
      if (!wants.has(id) || wants.get(id)!.priority > priority) wants.set(id, { id, priority, type, bundled })
    }
    // Keep an already decoded parent when a flight or a zoom changes the
    // mesh. During a network outage this also reuses bundled regional maps.
    const request = (cell: Cell, priority: number, type: "cover" | "dem") => {
      const start = cell.z - (type === "cover" ? 1 : 0)
      const prefix = type === "cover" ? "cover/" : ""
      const id = prefix + ancestor(cell, start)
      put(id, priority, type)
      if (this.cache.has(id)) return
      for (let z = start - 1; z >= 7; z--) {
        const key = ancestor(cell, z)
        if (this.cache.has(prefix + key) || guides[type].has(key)) {
          put(prefix + key, priority * 0.73, type)
          break
        }
      }
    }
    for (const cell of cells) {
      if (cell.z < 5 || cell.cap !== 0) continue
      const { x, y, z } = cell
      const n = 2 ** z
      const { lon, lat } = fromWorld((x + 0.5) / n, (y + 0.5) / n)
      const pixel = view.project(lon, lat)
      const distance = Math.hypot(pixel.x - view.cx, pixel.y - view.cy)
      put(ancestor(cell, 5), distance * 0.2, "local")
      if (z >= 7 && this.relief && view.range < 2300) {
        const radius = ((R * 2 * Math.PI) / n) * Math.cos(lat * RAD) * 0.75
        if (angular(view.origin, { lon, lat }) * R > view.range * 2.6 + radius) continue
        request(cell, distance + 260, "dem")
        if (z >= 8 && view.range < 900 && lat > -60 && lat < 84) request(cell, distance + 450, "cover")
        this.highLevel = Math.max(this.highLevel, z)
      }
    }
    const ordered = Array.from(wants.values())
      .sort((a, b) => a.priority - b.priority)
      .slice(0, this.maxTiles)
    this.wanted = new Set(ordered.map((t) => t.id))
    this.pending = []
    for (const item of ordered) {
      const cached = this.cache.get(item.id)
      if (cached) {
        this.cache.delete(item.id)
        this.cache.set(item.id, cached)
      } else if (!this.requests.has(item.id) && (this.failed.get(item.id) ?? 0) <= now) {
        this.pending.push(item)
      }
    }
    if (!allowDownload) {
      this.pending = []
      if (!this.detail) for (const [id, req] of this.requests) if (!id.startsWith("5/")) req.abort()
      return
    }
    for (const [id, req] of this.requests) if (!this.wanted.has(id)) req.abort()
    this.pump()
  }

  private pump() {
    while (this.pending.length > 0 && this.requests.size < 6 && !this.life.signal.aborted) {
      const i = this.coverRequests >= 2 ? this.pending.findIndex((q) => q.type !== "cover" || q.bundled) : 0
      if (i < 0) break
      const { id, type, bundled } = this.pending.splice(i, 1)[0]
      if (this.requests.has(id) || this.cache.has(id)) continue
      if (!bundled && type !== "local" && this.retryAfter[type] > performance.now()) continue
      if (type === "cover" && !bundled) this.coverRequests++
      const controller = new AbortController()
      this.requests.set(id, controller)
      const signal = controller.signal
      const [, x, y] = id.split("/")
      const url = "./earth/tiles/" + x + "-" + y
      const timeout = setTimeout(() => controller.abort("timeout"), 12000)
      const request: Promise<Tile> =
        type === "cover"
          ? raster(bundled ?? coverUrl(id.slice(6)), signal, true).then((cover) => ({ cover, id }))
          : type === "dem"
            ? raster(
                bundled ?? "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" + id + ".png",
                signal,
                true,
              ).then((height) => ({ height, id, remote: true }))
            : Promise.all([raster(url + ".webp", signal), raster(url + "-h.webp", signal, true)]).then(
                ([color, height]) => ({ color, height, id, remote: false }),
              )
      request
        .then((tile) => {
          if (this.life.signal.aborted) {
            this.drop(tile)
            return
          }
          this.cache.set(id, tile)
          if (!bundled && type !== "local") {
            this.errors[type] = 0
            this.retryAfter[type] = 0
          }
          this.failed.delete(id)
          while (this.cache.size > this.maxTiles) {
            const oldest = this.cache.keys().next().value!
            this.drop(this.cache.get(oldest)!)
            this.cache.delete(oldest)
          }
          this.invalidate()
        })
        .catch(() => {
          if (signal.aborted && signal.reason !== "timeout") return
          this.failed.set(id, performance.now() + 45000)
          if (!bundled && type !== "local" && ++this.errors[type] >= 5)
            this.retryAfter[type] = performance.now() + 45000
          this.invalidate()
        })
        .finally(() => {
          clearTimeout(timeout)
          if (type === "cover" && !bundled) this.coverRequests--
          this.requests.delete(id)
          this.pump()
        })
    }
  }

  surface(cell: Cell) {
    const tile = cell.z >= 5 && !cell.cap && this.cache.get(ancestor(cell, 5))
    return tile && "height" in tile ? tile : this.base!
  }

  remote(cell: Cell) {
    if (!this.relief || cell.cap !== 0) return
    for (let z = cell.z; z >= 7; z--) {
      const id = ancestor(cell, z)
      if (!this.wanted.has(id)) continue
      const t = this.cache.get(id)
      if (t && "height" in t) return { height: t.height, z, y: Math.floor(cell.y / 2 ** (cell.z - z)) }
    }
  }

  cover(cell: Cell) {
    if (!this.relief || cell.cap !== 0 || cell.z < 8) return
    for (let z = cell.z - 1; z >= 7; z--) {
      const id = "cover/" + ancestor(cell, z)
      if (!this.wanted.has(id)) continue
      const t = this.cache.get(id)
      if (t && "cover" in t && t.cover.bitmap.width > 1) return { raster: t.cover, z }
    }
  }

  elevation(p: Position) {
    if (!this.base) return 0
    const { x, y } = toWorld(p)
    if (Math.abs(p.lat) < 85.0511287) {
      for (let z = this.highLevel; z >= 5; z--) {
        const n = 2 ** z
        const id = tileId(Math.floor(x * n), Math.floor(y * n), z)
        if (!this.wanted.has(id)) continue
        const tile = this.cache.get(id)
        if (tile && "height" in tile) {
          const h = tile.height.data!
          const u = (x * n) % 1,
            v = (y * n) % 1
          return tile.remote
            ? heightSample(h, u, v, true)
            : heightSample(h, (u * (h.w - 4) + 2) / h.w, (v * (h.h - 4) + 2) / h.h)
        }
      }
    }
    return heightSample(this.base.height.data!, x, 0.5 - p.lat / 180)
  }
}
