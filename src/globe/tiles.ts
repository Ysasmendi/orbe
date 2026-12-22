import { angular, clamp, fromWorld, R, RAD, toWorld } from "../geo.ts"
import type { Position } from "../geo.ts"
import type { Projection } from "./camera.ts"
import { ancestor, tileId } from "./quadtree.ts"
import { terrainElevation } from "./terrain.ts"
import type { Cell } from "./quadtree.ts"
import summits from "./summits.json" with { type: "json" }
import regions from "./regions.json" with { type: "json" }

const guides = {
  dem: new Set(regions.dem as string[]),
  cover: new Set(regions.cover as string[]),
  optical: new Set(regions.optical as string[]),
}

type Summit = (typeof summits)[number]

// The square is centred in Web Mercator and measured at the site's
// latitude. See tools/reflectance.py. A neighbouring cell outside the
// footprint should not even sample the high-resolution texture.
export function summitCrop(cell: Cell, mountain: Summit) {
  const pos = toWorld(mountain)
  const n = 2 ** cell.z
  const factor = (2 * Math.PI * 6378.137 * Math.cos(mountain.lat * RAD)) / mountain.span
  const size = factor / n
  const x = (cell.x / n - pos.x) * factor + 0.5,
    y = (cell.y / n - pos.y) * factor + 0.5
  return cell.cap || x >= 1 || y >= 1 || x + size <= 0 || y + size <= 0 ? undefined : { x, y, size }
}

export function nearbySummit(target: Position, range: number) {
  if (range > 160) return
  let nearest: Summit | undefined,
    distance = Infinity
  for (const summit of summits) {
    const d = angular(summit, target) * R
    if (d < summit.span * 0.73 + range * 0.84 && d < distance) {
      nearest = summit
      distance = d
    }
  }
  return nearest
}

export type Pixels = { w: number; h: number; rgba: Uint8ClampedArray }
export type Raster = { bitmap: ImageBitmap; data?: Pixels }
export type Surface = { color?: Raster; height: Raster; remote: boolean; id: string }
type JobType = "local" | "dem" | "cover" | "optical"
type Request = { id: string; priority: number; type: JobType; bundled?: string }
type Tile = Surface | { cover: Raster; id: string } | { optical: Raster; id: string }

// EOxCloudless 2016, CC BY 4.0. WMTS addresses rows before columns.
// The unsuffixed layer is intentional. Later vintages have different terms.
export function opticalUrl(id: string) {
  const [z, x, y] = id.split("/")
  return "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/" + z + "/" + y + "/" + x + ".jpg"
}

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

function heightSample(data: Pixels, u: number, v: number) {
  const { w, h, rgba } = data
  const x = clamp(w * u - 0.5, 0, w - 1.00001),
    y = clamp(h * v - 0.5, 0, h - 1.00001)
  const tx = x % 1,
    ty = y % 1
  const pos = (Math.floor(y) * w + Math.floor(x)) * 4
  function read(i: number) {
    return rgba[i] / 255
  }
  const a = read(pos) * (1 - tx) + read(pos + 4) * tx
  const b = read(pos + w * 4) * (1 - tx) + read(pos + w * 4 + 4) * tx
  const raw = a * (1 - ty) + b * ty
  return raw * raw * 9
}

/** Bounds CPU memory and GPU lifetime together. Never queue a pyramid on a flyby. */
export class TileCache {
  base?: Surface
  clouds?: Raster
  detail = true
  natural = false
  showingOptical = false
  summit?: { place: Summit; raster: Raster }
  private summitRequest?: { place: Summit; controller: AbortController }
  private settle?: ReturnType<typeof setTimeout>
  private preview = false
  sight?: (lon: number, lat: number, km: number) => boolean
  relief = true
  private wanted = new Set<string>()
  private requests = new Map<string, AbortController>()
  private cache = new Map<string, Tile>()
  private pending: Request[] = []
  private failed = new Map<string, number>()
  private errors = { dem: 0, cover: 0, optical: 0 }
  private retryAfter = { dem: 0, cover: 0, optical: 0 }
  private life = new AbortController()
  private highLevel = 5
  private invalidate: () => void
  private release: (r: Raster) => void
  private maxTiles = 194
  private loading = { dem: 0, cover: 0, optical: 0 }

  constructor(invalidate: () => void, release: (r: Raster) => void) {
    this.invalidate = invalidate
    this.release = release
    if (window.innerWidth < 740) this.maxTiles = 132
    window.addEventListener(
      "online",
      () => {
        this.errors = { dem: 0, cover: 0, optical: 0 }
        this.retryAfter = { dem: 0, cover: 0, optical: 0 }
        this.failed.clear()
        this.invalidate()
      },
      { signal: this.life.signal },
    )
  }

  get localOnly() {
    return this.detail && this.highLevel > 5 && this.errors.dem >= 5
  }

  get streaming() {
    return this.requests.size > 0 || this.pending.length > 0
  }

  get previewing() {
    return this.streaming && this.preview
  }

  private settleSoon() {
    // Limit software GPU downsampling to active bursts of tile arrivals.
    // A stalled remote request should not blur an otherwise complete scene.
    this.preview = true
    clearTimeout(this.settle)
    this.settle = setTimeout(() => {
      this.preview = false
      if (this.streaming && !this.life.signal.aborted) this.invalidate()
    }, 1600)
  }

  private focus(place: Summit | undefined, allowDownload: boolean) {
    if (this.summit && this.summit.place !== place) {
      this.release(this.summit.raster)
      this.summit = undefined
    }
    if (this.summitRequest?.place !== place) {
      this.summitRequest?.controller.abort()
      this.summitRequest = undefined
    }
    if (!place || this.summit || !allowDownload || this.summitRequest || this.failed.has(place.id)) return
    const controller = new AbortController()
    this.summitRequest = { place, controller }
    const timeout = setTimeout(() => controller.abort("timeout"), 16000)
    raster("./earth/details/" + place.id + ".webp", controller.signal)
      .then((bitmap) => {
        if (this.life.signal.aborted || this.summitRequest?.controller !== controller) {
          this.release(bitmap)
          return
        }
        this.summit = { place, raster: bitmap }
        this.invalidate()
      })
      .catch(() => {
        if (!controller.signal.aborted || controller.signal.reason === "timeout")
          this.failed.set(place.id, performance.now() + 45000)
      })
      .finally(() => {
        clearTimeout(timeout)
        if (this.summitRequest?.controller === controller) this.summitRequest = undefined
      })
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
    if ("optical" in t) {
      this.release(t.optical)
      return
    }
    if ("cover" in t) {
      this.release(t.cover)
      return
    }
    if (t.color) this.release(t.color)
    this.release(t.height)
  }

  dispose() {
    this.life.abort()
    clearTimeout(this.settle)
    this.focus(undefined, false)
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
    this.focus(this.relief && this.natural ? nearbySummit(view.origin, view.range) : undefined, allowDownload)
    const put = (id: string, priority: number, type: JobType) => {
      const key = type === "cover" || type === "optical" ? id.slice(type.length + 1) : id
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
    const request = (cell: Cell, priority: number, type: "cover" | "dem" | "optical") => {
      const start = cell.z - (type === "cover" ? 1 : 0)
      const prefix = type === "dem" ? "" : type + "/"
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
        if (z >= 8 && view.range < 900 && lat > -60 && lat < 84) {
          request(cell, distance + 366, "cover")
          if (this.natural && view.range < 760 && Math.abs(lat) < 82) request(cell, distance + 404, "optical")
        }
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
    if (!this.requests.size && this.pending.length) this.settleSoon()
    this.pump()
  }

  private pump() {
    while (this.pending.length > 0 && this.requests.size < 6 && !this.life.signal.aborted) {
      const i = this.pending.findIndex(
        (q) => q.type === "local" || q.bundled || this.loading[q.type] < (q.type === "dem" ? 4 : 2),
      )
      if (i < 0) break
      const { id, type, bundled } = this.pending.splice(i, 1)[0]
      if (this.requests.has(id) || this.cache.has(id)) continue
      if (!bundled && type !== "local" && this.retryAfter[type] > performance.now()) continue
      if (type !== "local" && !bundled) this.loading[type]++
      const controller = new AbortController()
      this.requests.set(id, controller)
      const signal = controller.signal
      const [, x, y] = id.split("/")
      const url = "./earth/tiles/" + x + "-" + y
      const timeout = setTimeout(() => controller.abort("timeout"), 12000)
      const request: Promise<Tile> =
        type === "optical"
          ? raster(bundled ?? opticalUrl(id.slice(8)), signal).then((optical) => ({ optical, id }))
          : type === "cover"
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
          this.settleSoon()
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
          if (type !== "local" && !bundled) this.loading[type]--
          this.requests.delete(id)
          this.pump()
          // A cancellation can be the last job in the queue, too.
          if (!this.streaming && signal.aborted && !this.life.signal.aborted) this.invalidate()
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
      if (t && "height" in t) {
        const d = 2 ** (cell.z - z)
        return { height: t.height, z, x: Math.floor(cell.x / d), y: Math.floor(cell.y / d) }
      }
    }
  }

  // Only use resident neighbours. A late arrival changes the mask and
  // triggers one rebuild without requesting any extra maps.
  neighbours(x: number, y: number, z: number, data: Pixels) {
    const n = 2 ** z
    const samples: (Pixels | undefined)[] = []
    let mask = 0
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const tile = this.cache.get(tileId((x + dx + n) % n, y + dy, z))
        const image = tile && "height" in tile ? tile.height.data : undefined
        if (image && image.w === data.w && image.h === data.h) {
          mask |= 1 << samples.length
          samples.push(image)
        } else samples.push(undefined)
      }
    return { mask, samples }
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

  optical(cell: Cell) {
    if (!this.natural || !this.relief || cell.cap !== 0 || cell.z < 8) return
    for (let z = cell.z; z >= 8; z--) {
      const id = "optical/" + ancestor(cell, z)
      if (!this.wanted.has(id)) continue
      const t = this.cache.get(id)
      if (t && "optical" in t && t.optical.bitmap.width > 1) return { raster: t.optical, z }
    }
  }

  // Sample the material at the camera target, including lakes at elevation.
  // Fall back to the height estimate wherever WorldCover is unavailable.
  material(p: Position) {
    if (Math.abs(p.lat) >= 85.0511287 || !this.relief) return
    const { x, y } = toWorld(p)
    for (let z = this.highLevel - 1; z >= 7; z--) {
      const n = 2 ** z
      const id = "cover/" + tileId(Math.floor(x * n), Math.floor(y * n), z)
      if (!this.wanted.has(id)) continue
      const tile = this.cache.get(id)
      if (!tile || !("cover" in tile) || !tile.cover.data) continue
      const { rgba, w, h } = tile.cover.data
      const i = 4 * (Math.floor(((y * n) % 1) * h) * w + Math.floor(((x * n) % 1) * w))
      if (!rgba[i + 3]) continue
      if (rgba[i] === 0 && rgba[i + 1] === 100 && rgba[i + 2] === 200) return "water" as const
      if (rgba[i] === 240 && rgba[i + 2] === 240) return "snow" as const
      return "land" as const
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
          if (tile.remote) {
            const edge = Math.min(u, 1 - u) * h.w < 0.5 || Math.min(v, 1 - v) * h.h < 0.5
            return terrainElevation(
              h,
              u,
              v,
              edge ? this.neighbours(Math.floor(x * n), Math.floor(y * n), z, h).samples : undefined,
            )
          }
          return heightSample(h, (u * (h.w - 4) + 2) / h.w, (v * (h.h - 4) + 2) / h.h)
        }
      }
    }
    return heightSample(this.base.height.data!, x, 0.5 - p.lat / 180)
  }
}
