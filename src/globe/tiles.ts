import { angular, fromWorld, R, RAD, toWorld } from "../geo.ts"
import type { Position } from "../geo.ts"
import type { Projection } from "./camera.ts"
import { download, phone, planet, roomForDetail } from "../device.ts"
import { ancestor, tileId } from "./quadtree.ts"
import { RegionalMesh, heightSample } from "./relief.ts"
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

export type Pixels = { w: number; h: number; rgba: Uint8ClampedArray; packed?: Uint8Array }
export type TerrainMap = "regional" | "cover" | { row: number; zoom: number }
export type Raster = { bitmap: ImageBitmap; data?: Pixels }
export type Surface = { color?: Raster; height: Raster; remote: boolean; id: string }
type JobType = "local" | "dem" | "cover" | "optical"
type Request = { id: string; priority: number; type: JobType; bundled?: string }
type Tile = Surface | { cover: Raster; id: string } | { optical: Raster; id: string }

// Mercator tiles vary from 100² to 676² pixels. A count alone can retain
// over a gigabyte of old equatorial maps after a few continent-wide pans.
// Charge a raster for each source and derived map, using the decoded size
// for regional heights whose original bitmap has already been closed.
const rasterPixels = ({ data, bitmap }: Raster) => (data ? data.w * data.h : bitmap.width * bitmap.height)

function pixels(tile: Tile) {
  if ("optical" in tile) return rasterPixels(tile.optical)
  if ("cover" in tile) return 2 * rasterPixels(tile.cover)
  return rasterPixels(tile.height) + rasterPixels(tile.color ?? tile.height)
}

export function trimTileCache(
  cache: Map<string, Tile>,
  wanted: ReadonlySet<string>,
  budget: { tiles: number; pixels: number },
  release: (tile: Tile) => void,
) {
  // The working set wins over the budget, even on a very wide display.
  // Never start a download loop by discarding a visible height field.
  let total = 0
  for (const tile of cache.values()) total += pixels(tile)
  for (const [id, tile] of cache) {
    if (cache.size <= budget.tiles && total <= budget.pixels) break
    if (wanted.has(id)) continue
    total -= pixels(tile)
    cache.delete(id)
    release(tile)
  }
}

export const demUrl = (id: string) => "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" + id + ".png"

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

type HeightReader = (bitmap: ImageBitmap, map: TerrainMap) => Promise<Pixels>

export async function raster(
  url: string,
  signal: AbortSignal,
  read: boolean | HeightReader = false,
  priority: RequestPriority = "auto",
  map: TerrainMap = "regional",
): Promise<Raster> {
  const init: RequestInit = { signal, priority, credentials: "same-origin", referrerPolicy: "no-referrer" }
  let blob: Blob
  if (url.startsWith("./earth/") && !url.includes("/guides/")) blob = await download(url, init)
  else {
    const res = await fetch(url, init)
    if (!res.ok) throw new Error("No se pudo leer el mosaico")
    blob = await res.blob()
  }
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: "none" })
  if (signal.aborted) {
    bitmap.close()
    throw new DOMException("Cancelado", "AbortError")
  }
  if (typeof read !== "function") return { bitmap, data: read ? readImage(bitmap) : undefined }
  try {
    const data = await read(bitmap, map)
    signal.throwIfAborted()
    return { bitmap, data }
  } finally {
    // Packed DEMs live entirely in the shared CPU/GPU pixel buffer.
    bitmap.close()
  }
}

/** Some of the finest public height tiles have holes, along the Greenwich
 * meridian for one, stored as absurd depths. No dry land lies this low. */
export function hasVoid({ rgba }: Pixels, z: number) {
  const least = z < 12 ? -11500 : -450
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i] * 256 + rgba[i + 1] - 32768 < least) return true
  return false
}
class VoidTile extends Error {}

/** Bounds CPU memory and GPU lifetime together. Never queue a pyramid on a flyby. */
export class TileCache {
  readonly mesh = new RegionalMesh()
  readHeight: HeightReader | true = true
  base?: Surface
  clouds?: Raster
  /** City lights, on the same grid as the clouds. */
  night?: Raster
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
  private voids = new Set<string>()
  private errors = { dem: 0, cover: 0, optical: 0 }
  private retryAfter = { dem: 0, cover: 0, optical: 0 }
  private life = new AbortController()
  private highLevel = 5
  /** Grows with every tile that arrives. */
  revision = 0
  /** Neighbour samples can also change when a cached DEM is evicted. */
  demRevision = 0
  private invalidate: () => void
  private release: (r: Raster) => void
  private budget = { tiles: 194, pixels: 32 * 1024 ** 2 }
  private loading = { dem: 0, cover: 0, optical: 0 }

  constructor(invalidate: () => void, release: (r: Raster) => void) {
    this.invalidate = invalidate
    this.release = release
    if (window.innerWidth < 740) this.budget = { tiles: 132, pixels: 14 * 1024 ** 2 }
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

  get loadingTerrain() {
    // The local summit photograph can finish after the last terrain tile.
    return this.streaming || !!this.summitRequest
  }

  /** How long without a new tile before a sharp picture is drawn anyway. A
   * slow frame holds back the tiles too, so it must not count as a pause. */
  patience = 1600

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
    }, this.patience)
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
    raster("./earth/details/" + place.id + ".webp", controller.signal, false, "low")
      .then((bitmap) => {
        if (this.life.signal.aborted || this.summitRequest?.controller !== controller) {
          this.release(bitmap)
          return
        }
        this.summit = { place, raster: bitmap }
      })
      .catch(() => {
        if (!controller.signal.aborted || controller.signal.reason === "timeout")
          this.failed.set(place.id, performance.now() + 45000)
      })
      .finally(() => {
        clearTimeout(timeout)
        if (this.summitRequest?.controller === controller) {
          this.summitRequest = undefined
          if (!this.life.signal.aborted) this.invalidate()
        }
      })
  }

  private refining = false

  async load(deferOrbit = false) {
    const signal = this.life.signal
    const [color, height] = await this.pair(planet("preview"), "./earth/height.webp", signal)
    if (signal.aborted) return
    this.base = { id: "base", color, height, remote: false }
    this.invalidate()
    if (!deferOrbit) this.prepareOrbit()
  }

  // A cancellation can catch just one half of a regional tile. Release
  // the other bitmap even if its download finished before the abort.
  private async pair(color: string, height: string, signal: AbortSignal) {
    const [a, b] = await Promise.allSettled([raster(color, signal), raster(height, signal, this.readHeight)])
    if (a.status === "fulfilled" && b.status === "fulfilled" && !signal.aborted)
      return [a.value, b.value] as const
    if (a.status === "fulfilled") this.release(a.value)
    if (b.status === "fulfilled") this.release(b.value)
    if (a.status === "rejected") throw a.reason
    if (b.status === "rejected") throw b.reason
    throw signal.reason
  }

  prepareOrbit() {
    if (this.refining || !this.base) return
    this.refining = true
    const color = this.base.color!
    const { signal } = this.life
    void roomForDetail.then(() => {
      if (!signal.aborted) this.refine(color, signal)
    })
  }

  private refine(color: Raster, signal: AbortSignal) {
    if (this.supportsLargeTexture()) {
      raster(planet("globe"), signal, false, "low")
        .then((fine) => {
          if (!this.base || signal.aborted) return
          this.release(color)
          this.base.color = fine
          this.invalidate()
        })
        .catch(() => {})
    }
    raster("./earth/night.webp", signal, false, "low")
      .then((lights) => {
        this.night = lights
        this.invalidate()
      })
      .catch(() => {})
    raster(planet("clouds"), signal, false, "low")
      .then((c) => {
        this.clouds = c
        this.invalidate()
      })
      .catch(() => {})
  }

  supportsLargeTexture = () => true

  private drop = (t: Tile) => {
    if ("optical" in t) {
      this.release(t.optical)
      return
    }
    if ("cover" in t) {
      this.release(t.cover)
      return
    }
    if (t.color) this.release(t.color)
    if (t.remote) this.demRevision++
    this.release(t.height)
  }

  dispose() {
    this.life.abort()
    this.mesh.reset(0)
    clearTimeout(this.settle)
    this.focus(undefined, false)
    for (const a of this.requests.values()) a.abort()
    this.pending = []
    if (this.base) this.drop(this.base)
    this.base = undefined
    if (this.clouds) this.release(this.clouds)
    if (this.night) this.release(this.night)
    for (const tile of this.cache.values()) this.drop(tile)
    this.cache.clear()
  }

  /** A film's next shot or a flight's landing. During a flight use existing
   * coverage along the way and reserve the network for the destination. */
  ahead?: { cells: Cell[]; view: Projection; urgent: boolean; landing?: boolean }

  plan(cells: Cell[], view: Projection, allowDownload: boolean) {
    const now = performance.now()
    const wants = new Map<string, Request>()
    this.highLevel = 5
    for (const [id, expiry] of this.failed) if (expiry < now) this.failed.delete(id)
    const { ahead } = this
    const target = ahead?.landing ? ahead.view : view
    this.focus(
      this.relief && this.natural ? nearbySummit(target.origin, target.range) : undefined,
      allowDownload,
    )
    let residentOnly = false
    const put = (id: string, priority: number, type: JobType) => {
      if (residentOnly && !this.cache.has(id)) return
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
      let start = cell.z - (type === "cover" ? 1 : 0)
      const prefix = type === "dem" ? "" : type + "/"
      while (start > 7 && this.voids.has(prefix + ancestor(cell, start))) start--
      const child = ancestor(cell, start)
      const id = prefix + child
      put(id, priority, type)
      if (this.cache.has(id)) return
      // A guaranteed local child doesn't need a second download for its
      // parent. Keep a resident fallback and fetch one if the child fails.
      const fallback = !guides[type].has(child) || this.failed.has(id)
      for (let z = start - 1; z >= 7; z--) {
        const key = ancestor(cell, z)
        if (
          this.cache.has(prefix + key) ||
          (fallback && guides[type].has(key) && !this.failed.has(prefix + key))
        ) {
          put(prefix + key, priority * 0.73, type)
          break
        }
      }
    }
    const include = (cells: Cell[], view: Projection, delay = 0, shown = false) => {
      const centre = toWorld(view.origin)
      for (const cell of cells) {
        if (cell.z < 5 || cell.cap !== 0) continue
        const { x, y, z } = cell
        const n = 2 ** z
        const { lon, lat } = fromWorld((x + 0.5) / n, (y + 0.5) / n)
        const pixel = view.project(lon, lat, view.targetZ)
        const central = x === Math.floor(centre.x * n) && y === Math.floor(centre.y * n)
        const distance = delay + (central ? 0 : Math.hypot(pixel.x - view.cx, pixel.y - view.cy))
        put(ancestor(cell, 5), distance * 0.2, "local")
        if (z >= 7 && this.relief && view.range < 2300) {
          const radius = ((R * 2 * Math.PI) / n) * Math.cos(lat * RAD) * 0.75
          if (angular(view.origin, { lon, lat }) * R > view.range * (view.seated ? 7 : 2.6) + radius) continue
          request(cell, distance + (central ? 1 : 260), "dem")
          if (z >= 8 && view.range < 900 && lat > -60 && lat < 84) {
            request(cell, distance + 366, "cover")
            if (this.natural && view.range < 760 && Math.abs(lat) < 82)
              request(cell, distance + 404, "optical")
          }
          if (shown) this.highLevel = Math.max(this.highLevel, z)
        }
      }
    }
    if (ahead) include(ahead.cells, ahead.view, ahead.urgent ? 0 : 4000)
    residentOnly = !!ahead?.landing
    include(cells, view, ahead?.urgent ? 4000 : 0, true)
    const ordered = Array.from(wants.values())
      .sort((a, b) => a.priority - b.priority)
      .slice(0, this.budget.tiles)
    this.wanted = new Set(ordered.map((t) => t.id))
    this.pending = []
    for (const item of ordered) {
      const cached = this.cache.get(item.id)
      if (cached) {
        this.cache.delete(item.id)
        this.cache.set(item.id, cached)
      } else if (
        this.requests.get(item.id)?.signal.aborted !== false &&
        (this.failed.get(item.id) ?? 0) <= now
      ) {
        this.pending.push(item)
      }
    }
    if (!allowDownload) {
      this.pending = []
      if (!this.detail) for (const [id, req] of this.requests) if (!id.startsWith("5/")) req.abort()
      return
    }
    for (const [id, req] of this.requests) if (!this.wanted.has(id)) req.abort()
    // A wide view may have exceeded the pixel budget. Reclaim it even
    // when the next view (e.g. orbit) doesn't need to fetch any tiles.
    trimTileCache(this.cache, this.wanted, this.budget, this.drop)
    if (!this.requests.size && this.pending.length) this.settleSoon()
    this.pump()
  }

  private pump() {
    // Keep headroom for same-origin tiles when several external services
    // are slow. Preserve the smaller mobile pool and per-provider limits.
    while (this.pending.length > 0 && this.requests.size < (phone ? 6 : 9) && !this.life.signal.aborted) {
      const i = this.pending.findIndex(
        (q) =>
          !this.requests.has(q.id) &&
          (q.type === "local" || q.bundled || this.loading[q.type] < (q.type === "dem" ? 4 : 2)),
      )
      if (i < 0) break
      const { id, type, bundled } = this.pending.splice(i, 1)[0]
      if (this.cache.has(id)) continue
      if (!bundled && type !== "local" && this.retryAfter[type] > performance.now()) continue
      if (type !== "local" && !bundled) this.loading[type]++
      const controller = new AbortController()
      this.requests.set(id, controller)
      const signal = controller.signal
      const [z, x, y] = id.split("/")
      const url = "./earth/tiles/" + x + "-" + y
      const timeout = setTimeout(() => controller.abort("timeout"), 12000)
      const request: Promise<Tile> =
        type === "optical"
          ? raster(bundled ?? opticalUrl(id.slice(8)), signal).then((optical) => ({ optical, id }))
          : type === "cover"
            ? raster(bundled ?? coverUrl(id.slice(6)), signal, this.readHeight, "auto", "cover").then(
                (cover) => ({ cover, id }),
              )
            : type === "dem"
              ? raster(bundled ?? demUrl(id), signal, this.readHeight, "auto", { row: +y, zoom: +z }).then(
                  (height) => {
                    if (!bundled && hasVoid(height.data!, +z)) {
                      height.bitmap.close()
                      throw new VoidTile()
                    }
                    return { height, id, remote: true }
                  },
                )
              : this.pair(url + ".webp", url + "-h.webp", signal).then(([color, height]) => ({
                  color,
                  height,
                  id,
                  remote: false,
                }))
      request
        .then((tile) => {
          if (this.life.signal.aborted || signal.aborted) {
            this.drop(tile)
            return
          }
          this.cache.set(id, tile)
          if (type === "dem") this.demRevision++
          this.revision++
          this.settleSoon()
          if (!bundled && type !== "local") {
            this.errors[type] = 0
            this.retryAfter[type] = 0
          }
          this.failed.delete(id)
          trimTileCache(this.cache, this.wanted, this.budget, this.drop)
          this.invalidate()
        })
        .catch((error) => {
          if (error instanceof VoidTile) {
            this.voids.add(id)
            this.invalidate()
            return
          }
          if (signal.aborted && signal.reason !== "timeout") return
          this.failed.set(id, performance.now() + 45000)
          if (type === "local") this.prepareOrbit()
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
      if (t && "cover" in t && t.cover.data!.w > 1) return { raster: t.cover, z }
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
    const c = this.coverAt(p)
    if (!c) return
    if (c[0] === 0 && c[1] === 100 && c[2] === 200) return "water" as const
    if (c[0] === 240 && c[2] === 240) return "snow" as const
    return "land" as const
  }

  /** What grows at a place, by the same classes as the ground texture. */
  growth(p: Position) {
    const c = this.coverAt(p)
    if (!c) return
    if (c[0] === 0 && (c[1] === 207 || (c[1] === 100 && c[2] === 0))) return "tree" as const
    if (c[0] === 255 && c[1] === 187) return "shrub" as const
  }

  private coverAt(p: Position) {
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
      return [rgba[i], rgba[i + 1], rgba[i + 2]] as const
    }
  }

  displayedElevation(p: Position) {
    return this.elevation(p, true)
  }

  elevation(p: Position, displayed = false) {
    if (!this.base) return 0
    const { x, y } = toWorld(p)
    if (Math.abs(p.lat) < 85.0511287) {
      if (displayed) {
        const height = this.mesh.elevation(x, y)
        if (height !== undefined) return height
      }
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
