import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Data3DTexture,
  RedFormat,
  RGFormat,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Mesh,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three"
import { updateTerrainEdges } from "./terrain.ts"
import elevationShader from "./elevation.glsl?raw"
import { R, RAD, fromWorld, smooth, unit } from "../geo.ts"
import type { Vector } from "../geo.ts"
import { FOV } from "./camera.ts"
import type { Projection } from "./camera.ts"
import { TileCache, sourceCrop, summitCrop } from "./tiles.ts"
import { divisions, regionalGrid, overviewWeight } from "./relief.ts"
import { ReliefDecoder } from "./reliefDecoder.ts"
import { visibleCells, transitionEdges, skirtEdges } from "./quadtree.ts"
import type { Raster } from "./tiles.ts"
import type { Cell } from "./quadtree.ts"
import { textureGrain } from "./cover.ts"
import { ShadowField, vaporVolume } from "./lighting.ts"
import { Firmament } from "./firmament.ts"
import type { Heavens } from "../sky/heavens.ts"
import vertexShader from "./terrain.vert.glsl?raw"
import skyShader from "./sky.glsl?raw"
import airShader from "./air.glsl?raw"
import orbitShader from "./orbit.glsl?raw"
import regionalShader from "./regional.glsl?raw"
import centuriesShader from "./centuries.glsl?raw"
import closeShader from "./closeup.glsl?raw"
import { canopySurface, rockSurface } from "./ground.ts"
import GroundWorker from "./ground.worker.ts?worker&inline"
import fragmentShader from "./terrain.frag.glsl?raw"
import atmosphereShader from "./atmosphere.frag.glsl?raw"
import type { Sheet, Veil } from "../time/sheet.ts"
import type { Painted } from "./painted.ts"
import { Scenery } from "./scenery.ts"
import type { Cast } from "./scenery.ts"

const sky = skyShader + airShader

export type Layers = {
  clouds: boolean
  contours: boolean
  detail: boolean
  relief: boolean
  prominence: number
  motion: boolean
  natural: boolean
  ultra: boolean
  /** Fewer pixels and simpler light, for modest devices. */
  lite: boolean
  lamps: boolean
  aurora: boolean
  hour: number
  cycle: boolean
}
export const initialLayers: Layers = {
  clouds: true,
  contours: false,
  detail: true,
  relief: true,
  prominence: 1,
  motion: true,
  natural: true,
  ultra: false,
  lite: false,
  lamps: true,
  aurora: true,
  hour: 15,
  cycle: false,
}
export type RenderState = {
  view: Projection
  layers: Layers
  time: number
  moving: boolean
  allowDownload: boolean
  /** Share of the full resolution, below 1 while a modest device moves. */
  detail?: number
  refresh: boolean
  world?: Painted
  /** Territories of the past, one flat texture for each date. */
  past?: Veil
  cast?: Cast
  heavens: Heavens
  /** Even light over the whole disc, for maps read on the night side too. */
  studio?: boolean
}
export interface Painter {
  lowPower: boolean
  tiles: TileCache
  resize: (width: number, height: number, ratio: number) => void
  draw: (state: RenderState) => void
  destroy: () => void
}

// Four duplicated edges bend down to form skirts. They close the cracks
// where a fine mesh touches a coarser one on the curved surface.
function grid(res: number) {
  const vertices: number[] = [],
    triangles: number[] = []
  const n = res + 1
  for (let j = 0; j <= res; j++)
    for (let i = 0; i <= res; i++) {
      vertices.push(i / res, j / res, 0)
      if (i === res || j === res) continue
      const a = j * n + i
      triangles.push(a, a + n, a + 1, a + n, a + n + 1, a + 1)
    }
  for (const [start, step, edge] of [
    [0, 1, 3],
    [res, n, 2],
    [res * n, -n, 1],
    [res * n, 1, 4],
  ]) {
    for (let i = 0; i <= res; i++) {
      const a = start + i * step
      const b = vertices.length / 3
      vertices.push(vertices[a * 3], vertices[a * 3 + 1], edge)
      if (i) triangles.push(a - step, a, b, b, b - 1, a - step)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3))
  geo.setIndex(triangles)
  return geo
}

export class GlobeRenderer implements Painter {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 0.1, R * 40)
  private grids = new Map<number, BufferGeometry>()
  private decoder = new ReliefDecoder()
  readonly lowPower: boolean
  private ratio = 1
  private coarse = false
  private density = 0
  private sharpness = 1
  private pool: Mesh<BufferGeometry, ShaderMaterial>[] = []
  private textures = new Map<Raster, Texture>()
  private empty = new Texture()
  private grain = new DataTexture(textureGrain(256), 256, 256)
  private field = new ShadowField()
  private heights = new DataTexture(this.field.pixels, this.field.size, this.field.size, RGFormat)
  private vapor = new Data3DTexture(vaporVolume(), 64, 64, 64)
  private halo: Mesh<SphereGeometry, ShaderMaterial>
  private firmament: Firmament
  private visible: Cell[] = []
  private worldPixels?: Uint8Array
  private canopy = this.empty
  private groundWorker?: Worker
  private asyncGround: boolean
  private redraw: () => void
  private worldPlates: [Texture, Texture] = [this.empty, this.empty]
  private pastSheets = new Map<Sheet, Texture>()
  private scenery?: Scenery
  private shared = {
    overview: { value: 0 },
    worldColor: { value: this.empty },
    worldHeight: { value: this.empty },
    sun: { value: new Vector3() },
    shadowField: { value: this.heights },
    shadowWidth: { value: 0 },
    highQuality: { value: false },
    interactive: { value: false },
    vapor: { value: this.vapor },
    localView: { value: 0 },
    cloudOpacity: { value: 0 },
    heightScale: { value: 1 },
    soften: { value: 0 },
    regional: { value: 0 },
    lens: { value: 1 },
    distanceToTarget: { value: 0 },
    weather: { value: this.empty },
    summitMap: { value: this.empty },
    drift: { value: 0 },
    contours: { value: false },
    grain: { value: this.grain },
    rockMap: { value: this.empty },
    crags: { value: 0 },
    showClouds: { value: true },
    worldMap: { value: this.empty },
    worldPalette: { value: this.empty },
    worldFront: { value: -1 },
    worldChosen: { value: -1 },
    pastSoft: { value: new Vector2() },
    pastMix: { value: -1 },
    pastSplit: { value: -1 },
    worldGround: { value: 0 },
    fine: { value: 1 },
    moon: { value: new Vector4() },
    studio: { value: 0 },
    orbital: { value: 0 },
    nightMap: { value: this.empty },
    lamps: { value: 0 },
  }
  readonly tiles: TileCache

  constructor(
    canvas: HTMLCanvasElement,
    context: WebGL2RenderingContext,
    redraw: () => void,
    { still = false, backdrop = true } = {},
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      context,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    })
    this.renderer.setClearColor(0, 0)
    this.grain.minFilter = LinearMipmapLinearFilter
    this.grain.magFilter = LinearFilter
    this.grain.wrapT = this.grain.wrapS = RepeatWrapping
    this.grain.generateMipmaps = true
    this.grain.needsUpdate = true
    this.heights.magFilter = this.heights.minFilter = LinearFilter
    this.heights.needsUpdate = true
    this.vapor.format = RedFormat
    this.vapor.wrapS = this.vapor.wrapT = this.vapor.wrapR = RepeatWrapping
    this.vapor.magFilter = this.vapor.minFilter = LinearFilter
    this.vapor.needsUpdate = true
    const debug = context.getExtension("WEBGL_debug_renderer_info")
    const driver = debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ""
    // Still-image exports have no frame budget. Use the same mesh density
    // as a hardware-accelerated browser even on a headless build machine.
    this.lowPower = !still && /swiftshader|llvmpipe|software/i.test(driver)
    this.asyncGround = !still
    this.redraw = redraw
    this.tiles = new TileCache(redraw, (r) => {
      this.textures.get(r)?.dispose()
      this.textures.delete(r)
      r.bitmap.close()
    })
    this.tiles.readHeight = this.decoder.read
    this.tiles.supportsLargeTexture = () => this.renderer.capabilities.maxTextureSize >= 5400
    this.halo = new Mesh(
      new SphereGeometry(R * 1.52, 88, 64),
      new ShaderMaterial({
        vertexShader: `
        varying vec3 vPosition;
        void main(){
          vPosition = position;
          gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0);
        }`,
        fragmentShader: sky + atmosphereShader,
        uniforms: {
          sun: this.shared.sun,
          vapor: this.shared.vapor,
          highQuality: this.shared.highQuality,
          interactive: this.shared.interactive,
          localView: this.shared.localView,
          grain: this.shared.grain,
          drift: this.shared.drift,
          showClouds: this.shared.showClouds,
          fine: this.shared.fine,
          moon: this.shared.moon,
          studio: this.shared.studio,
          orbital: this.shared.orbital,
        },
        transparent: true,
        depthWrite: false,
        side: BackSide,
      }),
    )
    this.halo.frustumCulled = false
    this.scene.add(this.halo)
    this.firmament = new Firmament(this.scene, this.shared, sky, redraw)
    this.firmament.enabled = backdrop
  }

  private sizeBuffer(w: number, h: number, density: number) {
    // At fractional densities Three floors the canvas but rounds the
    // viewport. Size both in whole device pixels so the last row/column
    // of terrain is never cropped against the border canvas.
    this.density = density
    const pixels = (length: number) => Math.max(1, Math.floor(length * density))
    this.renderer.setSize(pixels(w), pixels(h), false)
    // Stars keep their size on the screen at any density.
    this.sharpness = Math.max(0.8, density)
  }

  resize(w: number, h: number, ratio: number) {
    this.ratio = this.lowPower ? Math.min(ratio, 1.18) : ratio
    this.coarse = false
    this.sizeBuffer(w, h, this.ratio)
    this.visible = []
  }

  private texture(r: Raster, altitude = false, global = false) {
    let t = this.textures.get(r)
    if (t) return t
    if (altitude) {
      const { w, h, rgba } = r.data!
      t = new DataTexture(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length), w, h)
    } else t = new Texture(r.bitmap)
    t.flipY = false
    if (global) t.wrapS = RepeatWrapping
    if (altitude) {
      t.generateMipmaps = !global
      t.magFilter = LinearFilter
      t.minFilter = global ? LinearFilter : LinearMipmapLinearFilter
    } else {
      t.anisotropy = this.lowPower ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    }
    t.needsUpdate = true
    this.textures.set(r, t)
    return t
  }

  private geometry(index: number) {
    let mesh = this.grids.get(index)
    if (!mesh) {
      mesh = grid(divisions[index])
      this.grids.set(index, mesh)
    }
    return mesh
  }

  private patch(i: number, detailed: boolean) {
    // Let the driver eliminate the unused DEM decoder, material and
    // occlusion paths. Only two compiled programs are shared by all tiles.
    const terrarium = String(detailed)
    if (!this.pool[i]) {
      const material = new ShaderMaterial({
        defines: { terrarium },
        uniforms: {
          ...this.shared,
          cell: { value: new Vector4() },
          crop: { value: new Vector3() },
          gutter: { value: 0 },
          colorMap: { value: this.empty },
          altitude: { value: this.empty },
          skirtDepth: { value: new Vector4() },
          anchor: { value: new Vector3() },
          frame: { value: new Matrix3() },
          anchorLat: { value: new Vector3() },
          plot: { value: new Vector3() },
          landCover: { value: this.empty },
          shadowCrop: { value: new Vector3() },
          demWidth: { value: 0 },
          opticalMap: { value: this.empty },
          summitCrop: { value: new Vector3() },
          opticalCrop: { value: new Vector3() },
          opticalEdges: { value: new Vector4() },
          coverCrop: { value: new Vector3() },
          demCrop: { value: new Vector3() },
          mapAltitude: { value: this.empty },
          terrainEdges: { value: new Vector4() },
          coverEdges: { value: new Vector4() },
        },
        side: DoubleSide,
        vertexShader: elevationShader + vertexShader,
        fragmentShader:
          elevationShader +
          sky +
          regionalShader +
          centuriesShader +
          closeShader +
          fragmentShader.replace("//#orbit", orbitShader),
      })
      const mesh = new Mesh(this.geometry(0), material)
      mesh.frustumCulled = false
      this.scene.add(mesh)
      this.pool.push(mesh)
    }
    const mesh = this.pool[i]
    if (mesh.material.defines.terrarium !== terrarium) {
      mesh.material.defines.terrarium = terrarium
      mesh.material.needsUpdate = true
    }
    return mesh
  }

  /** Everything the vertex shader needs to place a tile without rounding. */
  private anchor(p: ShaderMaterial["uniforms"], { x, y, z, cap }: Cell, eye: Vector) {
    const n = 2 ** z
    if (cap || z < 8) {
      p.anchorLat.value.set(0, 0, 0)
      return
    }
    const { lon, lat } = fromWorld((x + 0.5) / n, (y + 0.5) / n)
    const up = unit(lon, lat),
      east = unit(lon + 90, 0),
      north = unit(lon, lat + 90)
    p.anchor.value.set(R * up[0] - eye[0], R * up[1] - eye[1], R * up[2] - eye[2])
    p.frame.value.fromArray([...east, ...north, ...up])
    p.anchorLat.value.set(Math.sin(lat * RAD), Math.cos(lat * RAD), (2 * Math.PI) / n)
    const step = 2 ** (18 - z)
    p.plot.value.set((x * step) % 64, (y * step) % 64, step)
  }

  // Start during the approach. Still-image exports need the pixels on
  // the first frame, as do browsers that cannot run an inline worker.
  private groundTextures(close: boolean) {
    if (this.canopy !== this.empty || this.groundWorker) return
    const size = this.lowPower ? 128 : 512
    if (this.asyncGround) {
      try {
        const worker = (this.groundWorker = new GroundWorker())
        const stop = () => {
          worker.terminate()
          this.groundWorker = undefined
          this.asyncGround = false
          this.redraw()
        }
        worker.onmessage = ({ data }) => {
          this.installGround(size, data.rock, data.canopy)
          stop()
        }
        worker.onerror = (error) => {
          error.preventDefault()
          stop()
        }
        worker.onmessageerror = stop
        worker.postMessage(size)
        return
      } catch {
        this.groundWorker?.terminate()
        this.groundWorker = undefined
        this.asyncGround = false
      }
    }
    if (close) this.installGround(size, rockSurface(size), canopySurface(size))
  }

  private installGround(size: number, stone: Uint8Array, trees: Uint8Array) {
    const [rock, canopy] = [stone, trees].map((pixels) => {
      const t = new DataTexture(pixels, size, size)
      t.wrapS = t.wrapT = RepeatWrapping
      t.magFilter = LinearFilter
      t.minFilter = LinearMipmapLinearFilter
      t.generateMipmaps = true
      t.anisotropy = this.lowPower ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
      t.needsUpdate = true
      return t
    })
    this.shared.rockMap.value = rock
    this.canopy = canopy
  }

  private coverTexture(r: Raster) {
    const existing = this.textures.get(r)
    if (existing) return existing
    const { w, h } = r.data!
    const t = new DataTexture(r.data!.packed!, w, h)
    t.magFilter = LinearFilter
    t.minFilter = LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.needsUpdate = true
    this.textures.set(r, t)
    return t
  }

  private terrainTexture(r: Raster, cell: Pick<Cell, "x" | "y" | "z">) {
    const existing = this.textures.get(r)
    const revision = this.tiles.demRevision
    if (existing?.userData.revision === revision) return existing
    const { w, h } = r.data!
    const { mask, samples } = this.tiles.neighbours(cell.x, cell.y, cell.z, r.data!)
    if (existing instanceof DataTexture) {
      existing.userData.revision = revision
      if (existing.userData.mask !== mask) {
        updateTerrainEdges(existing.image.data as Uint8Array, r.data!, cell.y, cell.z, samples)
        existing.userData.mask = mask
        existing.needsUpdate = true
      }
      return existing
    }
    const pixels = r.data!.packed!
    // The worker has already filled the gutters with edge samples. The
    // centre bit in the mask is the tile itself.
    if (mask & ~(1 << 4)) updateTerrainEdges(pixels, r.data!, cell.y, cell.z, samples)
    const result = new DataTexture(pixels, w + 2, h + 2)
    result.userData.revision = revision
    result.userData.mask = mask
    result.minFilter = result.magFilter = LinearFilter
    result.needsUpdate = true
    this.textures.set(r, result)
    return result
  }

  /** A painted map is uploaded once. Playing it only moves a number. */
  private settle(world?: Painted) {
    const u = this.shared
    const pixels = world?.pixels
    if (pixels !== this.worldPixels) {
      for (const plate of this.worldPlates) plate.dispose()
      this.worldPlates = [this.empty, this.empty]
      this.worldPixels = pixels
      if (world && pixels) {
        const colours = new Uint8Array(256 * 4)
        world.tints().forEach((tint, i) => colours.set(tint, (i + 1) * 4))
        this.worldPlates = [
          new DataTexture(pixels, world.width, world.height),
          new DataTexture(colours, 256, 1),
        ]
        for (const plate of this.worldPlates) plate.needsUpdate = true
      }
    }
    u.worldFront.value = pixels ? world!.progress() : -1
    u.worldChosen.value = world?.chosen ?? -1
    u.worldGround.value = world ? ["land", "all", "sea"].indexOf(world.covers) : 0
  }

  /** Each date is uploaded once and leaves when it is no longer worn. The
   * simulated world and the past take turns in the same two pictures. */
  private wear(veil?: Veil) {
    const u = this.shared
    if (u.worldFront.value >= 0) veil = undefined
    for (const [sheet, texture] of this.pastSheets)
      if (sheet !== veil?.a && sheet !== veil?.b) {
        texture.dispose()
        this.pastSheets.delete(sheet)
      }
    const texture = (sheet?: Sheet) => {
      if (!sheet) return this.empty
      let t = this.pastSheets.get(sheet)
      if (!t) {
        t = new Texture(sheet.canvas)
        t.flipY = false
        t.premultiplyAlpha = true
        t.wrapS = RepeatWrapping
        t.anisotropy = this.lowPower ? 1 : 4
        t.needsUpdate = true
        this.pastSheets.set(sheet, t)
      }
      return t
    }
    u.worldMap.value = veil ? texture(veil.a) : this.worldPlates[0]
    u.worldPalette.value = veil ? texture(veil.b) : this.worldPlates[1]
    u.pastSoft.value.set(veil?.a?.soft ?? 0, veil?.b?.soft ?? 0)
    u.pastMix.value = veil?.mix ?? -1
  }

  draw({
    view,
    layers,
    time,
    moving,
    detail = 1,
    allowDownload,
    refresh,
    world,
    past,
    cast,
    heavens,
    studio,
  }: RenderState) {
    if (!this.tiles.base) return
    this.settle(world)
    this.wear(past)
    const { width: w, height: h, cx, cy, range, eye, up, back } = view
    const camera = this.camera
    const active = this.lowPower && (moving || layers.cycle)
    camera.position.fromArray(eye)
    camera.zoom = view.lens
    camera.fov = view.fov
    camera.up.fromArray(up)
    camera.lookAt(eye[0] - back[0], eye[1] - back[1], eye[2] - back[2])
    camera.near = view.seated ? 0.012 : Math.max(0.08, range * 0.008)
    camera.far = Math.hypot(...eye) + R * 2
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
    camera.updateProjectionMatrix()
    this.halo.visible = view.seesSky
    if (moving || refresh || this.visible.length === 0)
      this.visible = visibleCells(
        view,
        active && range >= 2300 && (!allowDownload || !!this.tiles.ahead?.landing),
        layers.ultra,
      )
    this.tiles.detail = layers.detail && layers.relief
    this.tiles.relief = layers.relief
    this.tiles.natural = layers.natural
    if (refresh || moving) this.tiles.plan(this.visible, view, allowDownload)
    // Keep the full set of requested tiles even when we temporarily reduce
    // the render buffer. Otherwise changing resolution restarts the queue.
    const coarse = active || (this.lowPower && this.tiles.previewing)
    const liveDensity = Math.min(this.ratio, Math.max(0.36, Math.min(0.72, Math.sqrt(201000 / (w * h)))))
    const density = coarse ? liveDensity : Math.max(Math.min(this.ratio, 0.6), this.ratio * detail)
    if (coarse !== this.coarse || density !== this.density) {
      this.coarse = coarse
      this.sizeBuffer(w, h, density)
      refresh = true
    }
    const u = this.shared
    u.pastSplit.value = past?.split === undefined ? -1 : past.split * this.renderer.domElement.width
    u.localView.value = 1 - smooth(500, 6600, range)
    u.regional.value = smooth(240, 1100, range) * (1 - smooth(9800, 20700, range))
    u.sun.value.fromArray(heavens.sun)
    u.moon.value.set(...(heavens.moon ?? [0, 0, 0]), heavens.moon ? 1 : 0)
    u.studio.value = studio ? 1 : 0
    u.orbital.value = smooth(8800, 15500, range)
    const night = this.tiles.night
    u.nightMap.value = night ? this.texture(night, false, true) : this.empty
    u.lamps.value = night && layers.lamps ? 1 : 0
    u.highQuality.value = layers.ultra && !coarse && !this.lowPower
    u.fine.value = this.lowPower || layers.lite || coarse || detail < 0.5 ? 0 : u.highQuality.value ? 2 : 1
    this.firmament.update(view, heavens, {
      pixel: this.sharpness,
      aurora: layers.aurora && u.fine.value > 0 && u.orbital.value > 0 && !studio,
    })
    u.interactive.value = coarse || detail < 0.7 || (moving && range > 1600 && !u.highQuality.value)
    u.weather.value = this.tiles.clouds ? this.texture(this.tiles.clouds, false, true) : this.empty
    u.cloudOpacity.value = this.tiles.clouds && layers.clouds ? smooth(1300, 10700, range) : 0
    u.showClouds.value = layers.clouds
    u.drift.value = time / 2250000
    u.heightScale.value = layers.relief ? view.verticalScale : 0
    u.soften.value = u.regional.value * smooth(2, 19, u.heightScale.value)
    u.overview.value = overviewWeight(range)
    const base = this.tiles.base
    u.worldColor.value = u.overview.value ? this.texture(base.color!, false, true) : this.empty
    u.worldHeight.value = this.texture(base.height, true, true)
    this.tiles.mesh.reset(u.soften.value, base.height.data, u.overview.value)
    u.lens.value = view.lens
    u.distanceToTarget.value = range
    u.contours.value = layers.contours
    if (layers.relief && (range < 60 || (this.tiles.ahead?.view.range ?? Infinity) < 60))
      this.groundTextures(range < 60)
    if (range < 60) u.nightMap.value = this.canopy
    u.crags.value = layers.relief && this.canopy !== this.empty ? 1 - smooth(24, 60, range) : 0
    const terrain = new Set<string>(),
      vegetation = new Set<string>(),
      satellite = new Set<string>()
    const data = this.visible.map((cell) => {
      const fine = this.tiles.remote(cell)
      const cover = fine && range < 900 ? this.tiles.cover(cell) : undefined
      if (fine) terrain.add(cell.id)
      if (cover) vegetation.add(cell.id)
      const optical = cover && range < 760 ? this.tiles.optical(cell) : undefined
      if (optical) satellite.add(cell.id)
      return { fine, cover, optical }
    })
    const joined = new Map<string, { level: number; fade: number[] }>()
    for (let i = 0; i < data.length; i++) {
      const { fine } = data[i]
      const cell = this.visible[i]
      if (fine) joined.set(cell.id, { level: fine.z, fade: transitionEdges(cell, terrain) })
    }
    const summit = this.tiles.summit
    u.summitMap.value = summit ? this.texture(summit.raster) : this.empty
    this.tiles.showingOptical = satellite.size > 0 || !!(summit && vegetation.size)
    // A device that struggles also moves a lighter mesh.
    const lean = detail < 0.7
    const shadows = !coarse && terrain.size > 0 && range < 1300
    if (
      shadows &&
      (moving || refresh) &&
      this.field.rebuild(
        view.origin,
        range,
        this.visible,
        data.map((d) => d.fine),
      )
    ) {
      this.heights.needsUpdate = true
    }
    u.shadowWidth.value = shadows ? this.field.span : 0
    const cosine = view.normal.reduce((a, b, i) => a + b * view.back[i], 0)
    this.tiles.sight =
      shadows && range < 220 && cosine < 0.51 ? this.field.sight(eye, u.heightScale.value) : undefined
    for (let i = 0; i < this.visible.length; i++) {
      const cell = this.visible[i]
      const { x, y, z, cap } = cell
      const surface = this.tiles.surface(cell)
      const { fine, cover, optical } = data[i]
      const isBase = surface === this.tiles.base
      const patch = this.patch(i, !!fine)
      // Fill the depth buffer from the front so hidden valleys do not
      // spend time computing textures, cast shadows and aerial haze.
      patch.renderOrder = cell.depth ?? 0
      const regional = !fine && !isBase && layers.relief && range >= 550
      let index: number
      if (regional) index = regionalGrid(surface.height.data!, z, layers.ultra, this.lowPower, coarse || lean)
      else if (cap) index = this.lowPower && range > 2200 ? 1 : 2
      else if (coarse) index = fine ? 1 : 0
      else if (lean) index = fine ? (detail < 0.5 ? 1 : 2) : 1
      else if (!fine) index = this.lowPower || z < 4 ? 1 : 2
      else if (this.lowPower) index = 2
      else index = layers.ultra && z >= 8 ? 4 : 3
      patch.geometry = this.geometry(index)
      if (regional) this.tiles.mesh.add(cell, surface.height.data!, divisions[index])
      patch.visible = true
      const p = patch.material.uniforms
      p.cell.value.set(x, y, 2 ** z, cap)
      this.anchor(p, cell, eye)
      p.crop.value.set(0, 0, -1)
      p.gutter.value = 0
      if (!isBase) {
        const tile = sourceCrop(cell, 5)
        p.crop.value.set(tile.x, tile.y, tile.scale)
        p.gutter.value = 2 / surface.color!.bitmap.width
      }
      p.colorMap.value = this.texture(surface.color!, false, isBase)
      p.mapAltitude.value = this.texture(surface.height, true, isBase)
      p.altitude.value = fine ? this.terrainTexture(fine.height, fine) : p.mapAltitude.value
      if (fine) {
        const dem = sourceCrop(cell, fine.z)
        p.demCrop.value.set(dem.x, dem.y, dem.scale)
        p.demWidth.value = (2 * Math.PI * R) / 2 ** fine.z
        p.terrainEdges.value.fromArray(joined.get(cell.id)!.fade)
        if (shadows) p.shadowCrop.value.fromArray(this.field.crop(cell))
      }
      p.landCover.value = cover ? this.coverTexture(cover.raster) : this.empty
      if (cover) {
        const tile = sourceCrop(cell, cover.z)
        p.coverCrop.value.set(tile.x, tile.y, tile.scale)
        p.coverEdges.value.fromArray(transitionEdges(cell, vegetation))
      } else p.coverCrop.value.set(0, 0, 0)
      const footprint = summit && cover && summitCrop(cell, summit.place)
      if (footprint) p.summitCrop.value.set(footprint.x, footprint.y, footprint.size)
      else p.summitCrop.value.set(0, 0, 0)
      p.opticalMap.value = optical ? this.texture(optical.raster) : this.empty
      if (optical) {
        const tile = sourceCrop(cell, optical.z)
        p.opticalCrop.value.set(tile.x, tile.y, tile.scale)
        p.opticalEdges.value.fromArray(transitionEdges(cell, satellite))
      } else p.opticalCrop.value.set(0, 0, 0)
      const skirt = layers.relief ? Math.min(68, Math.max(3, range * 0.018)) : Math.max(0.05, range * 0.0005)
      // Near the ground each patch has its own origin, and rounding leaves
      // pinholes along shared edges. A lip of two metres is enough there.
      if (fine)
        p.skirtDepth.value.fromArray(
          skirtEdges(cell, joined).map((need) => (need ? skirt : p.anchorLat.value.z && 0.002)),
        )
      else p.skirtDepth.value.setScalar(skirt)
    }
    for (let i = this.visible.length; i < this.pool.length; i++) {
      const patch = this.pool[i]
      if (!patch.visible) continue
      patch.visible = false
      // Disposing a GPU texture alone leaves its CPU height buffer alive
      // while a hidden material still references the DataTexture.
      const p = patch.material.uniforms
      p.altitude.value = p.mapAltitude.value = p.colorMap.value = this.empty
      p.landCover.value = p.opticalMap.value = this.empty
    }
    if (cast && !this.scenery) {
      this.scenery = new Scenery(this.shared, this.lowPower)
      this.scene.add(this.scenery.group)
    }
    if (cast) this.scenery!.update(view, this.tiles, cast, time / 1000)
    else this.scenery?.hide()
    this.renderer.render(this.scene, camera)
    this.renderer.info.reset()
  }

  /** Only the stars, for the picture shown while the globe loads. */
  drawSky(view: Projection, heavens: Heavens) {
    this.shared.sun.value.fromArray(heavens.sun)
    this.halo.visible = false
    this.pool.forEach((patch) => {
      patch.visible = false
    })
    this.firmament.update(view, heavens, { pixel: this.sharpness * 3.2, aurora: false })
    this.renderer.render(this.scene, this.camera)
  }

  destroy() {
    this.settle()
    this.wear()
    this.scenery?.dispose()
    this.tiles.dispose()
    this.groundWorker?.terminate()
    this.decoder.dispose()
    this.pool.forEach((m) => m.material.dispose())
    this.grids.forEach((g) => g.dispose())
    this.shared.rockMap.value.dispose()
    this.canopy.dispose()
    this.empty.dispose()
    this.grain.dispose()
    this.heights.dispose()
    this.vapor.dispose()
    this.firmament.destroy()
    this.halo.material.dispose()
    this.halo.geometry.dispose()
    this.scene.clear()
    this.renderer.dispose()
  }
}
