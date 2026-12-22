import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three"
import { R, smooth, clamp, fromWorld, RAD } from "../geo.ts"
import { FOV, reliefScale } from "./camera.ts"
import type { Projection } from "./camera.ts"
import { TileCache, sourceCrop } from "./tiles.ts"
import { visibleCells, transitionEdges } from "./quadtree.ts"
import type { Raster } from "./tiles.ts"
import type { Cell } from "./quadtree.ts"
import { coverWeights, textureGrain } from "./cover.ts"
import vertexShader from "./terrain.vert.glsl?raw"
import fragmentShader from "./terrain.frag.glsl?raw"
import atmosphereShader from "./atmosphere.frag.glsl?raw"

export type Layers = { clouds: boolean; contours: boolean; detail: boolean; relief: boolean; motion: boolean }
export const initialLayers: Layers = {
  clouds: true,
  contours: false,
  detail: true,
  relief: true,
  motion: true,
}
export type RenderState = {
  view: Projection
  layers: Layers
  time: number
  moving: boolean
  allowDownload: boolean
  refresh: boolean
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
  for (const [start, step] of [
    [0, 1],
    [res, n],
    [res * n, -n],
    [res * n, 1],
  ]) {
    for (let i = 0; i <= res; i++) {
      const a = start + i * step
      const b = vertices.length / 3
      vertices.push(vertices[a * 3], vertices[a * 3 + 1], 1)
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
  private grids = [grid(13), grid(25), grid(46), grid(68)]
  readonly lowPower: boolean
  private ratio = 1
  private coarse = false
  private pool: Mesh<BufferGeometry, ShaderMaterial>[] = []
  private textures = new Map<Raster, Texture>()
  private empty = new Texture()
  private grain = new DataTexture(textureGrain(256), 256, 256)
  private halo: Mesh<SphereGeometry, ShaderMaterial>
  private visible: Cell[] = []
  private shared = {
    sun: { value: new Vector3() },
    localView: { value: 0 },
    cloudOpacity: { value: 0 },
    heightScale: { value: 1 },
    distanceToTarget: { value: 0 },
    weather: { value: this.empty },
    drift: { value: 0 },
    contours: { value: false },
    grain: { value: this.grain },
    showClouds: { value: true },
  }
  readonly tiles: TileCache

  constructor(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, redraw: () => void) {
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
    const debug = context.getExtension("WEBGL_debug_renderer_info")
    const driver = debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ""
    this.lowPower = /swiftshader|llvmpipe|software/i.test(driver)
    this.tiles = new TileCache(redraw, (r) => {
      this.textures.get(r)?.dispose()
      this.textures.delete(r)
      r.bitmap.close()
    })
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
        fragmentShader: atmosphereShader,
        uniforms: {
          sun: this.shared.sun,
          localView: this.shared.localView,
          grain: this.shared.grain,
          drift: this.shared.drift,
          showClouds: this.shared.showClouds,
        },
        transparent: true,
        depthWrite: false,
        side: BackSide,
      }),
    )
    this.halo.frustumCulled = false
    this.scene.add(this.halo)
  }

  resize(w: number, h: number, ratio: number) {
    this.ratio = this.lowPower ? Math.min(ratio, 1.35) : ratio
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(w, h, false)
    this.visible = []
  }

  private texture(r: Raster, altitude = false, global = false) {
    let t = this.textures.get(r)
    if (t) return t
    t = new Texture(r.bitmap)
    t.flipY = false
    if (global) t.wrapS = RepeatWrapping
    if (altitude) {
      t.generateMipmaps = false
      t.minFilter = LinearFilter
    } else {
      t.anisotropy = this.lowPower ? 1 : 4
    }
    t.needsUpdate = true
    this.textures.set(r, t)
    return t
  }

  private patch(i: number) {
    if (!this.pool[i]) {
      const material = new ShaderMaterial({
        uniforms: {
          ...this.shared,
          cell: { value: new Vector4() },
          crop: { value: new Vector3() },
          gutter: { value: 0 },
          colorMap: { value: this.empty },
          altitude: { value: this.empty },
          terrarium: { value: false },
          skirtDepth: { value: 0 },
          landCover: { value: this.empty },
          coverCrop: { value: new Vector3() },
          demCrop: { value: new Vector3() },
          mapAltitude: { value: this.empty },
          terrainEdges: { value: new Vector4() },
          coverEdges: { value: new Vector4() },
        },
        side: DoubleSide,
        vertexShader,
        fragmentShader,
      })
      const mesh = new Mesh(this.grids[0], material)
      mesh.frustumCulled = false
      this.scene.add(mesh)
      this.pool.push(mesh)
    }
    return this.pool[i]
  }

  private coverTexture(r: Raster) {
    const existing = this.textures.get(r)
    if (existing) return existing
    const { w, h } = r.data!
    const t = new DataTexture(coverWeights(r.data!), w, h)
    t.magFilter = LinearFilter
    t.minFilter = LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.needsUpdate = true
    this.textures.set(r, t)
    return t
  }

  // Store two filtered slopes alongside the height. Unlike a screen-space
  // derivative of the RGB-encoded DEM this stays stable as the camera moves.
  private terrainTexture(r: Raster, cell: Pick<Cell, "y" | "z">) {
    const existing = this.textures.get(r)
    if (existing) return existing
    const { w, h, rgba } = r.data!
    const packed = new Uint8Array(w * h * 4)
    const spacing = (2 * Math.PI * R * 1000) / (w * 2 ** cell.z)
    const get = (i: number) => rgba[i] * 256 + rgba[i + 1] + rgba[i + 2] / 256
    for (let y = 0; y < h; y++) {
      const { lat } = fromWorld(0, (cell.y + (y + 0.5) / h) / 2 ** cell.z)
      const step = spacing * Math.cos(lat * RAD)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const dx =
          (get(x < w - 1 ? i + 4 : i) - get(x > 0 ? i - 4 : i)) / (step * (x === 0 || x === w - 1 ? 1 : 2))
        const dy =
          (get(y < h - 1 ? i + 4 * w : i) - get(y > 0 ? i - 4 * w : i)) /
          (step * (y === 0 || y === h - 1 ? 1 : 2))
        packed[i] = rgba[i]
        packed[i + 1] = rgba[i + 1]
        packed[i + 2] = clamp(Math.round(dx * 74) + 128, 0, 255)
        packed[i + 3] = clamp(Math.round(dy * 74) + 128, 0, 255)
      }
    }
    const result = new DataTexture(packed, w, h)
    result.minFilter = result.magFilter = LinearFilter
    result.needsUpdate = true
    this.textures.set(r, result)
    return result
  }

  draw({ view, layers, time, moving, allowDownload, refresh }: RenderState) {
    if (!this.tiles.base) return
    const { width: w, height: h, cx, cy, range, eye, up, back, right } = view
    const camera = this.camera
    const coarse = this.lowPower && moving
    if (coarse !== this.coarse) {
      this.coarse = coarse
      this.renderer.setPixelRatio(coarse ? Math.min(this.ratio, 0.56) : this.ratio)
      refresh = true
    }
    camera.position.fromArray(eye)
    camera.up.fromArray(up)
    camera.lookAt(eye[0] - back[0], eye[1] - back[1], eye[2] - back[2])
    camera.near = Math.max(0.08, range * 0.008)
    camera.far = Math.hypot(...eye) + R * 2
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
    camera.updateProjectionMatrix()
    if (moving || refresh || this.visible.length === 0)
      this.visible = visibleCells(view, coarse && range >= 2300)
    this.tiles.detail = layers.detail && layers.relief
    this.tiles.relief = layers.relief
    if (refresh || moving) this.tiles.plan(this.visible, view, allowDownload)
    const u = this.shared
    u.localView.value = 1 - smooth(500, 6600, range)
    u.sun.value
      .fromArray(right)
      .multiplyScalar(-0.65)
      .addScaledVector(camera.up, 0.62)
      .addScaledVector(new Vector3(...back), 0.78)
      .normalize()
    u.weather.value = this.tiles.clouds ? this.texture(this.tiles.clouds, false, true) : this.empty
    u.cloudOpacity.value = this.tiles.clouds && layers.clouds ? smooth(780, 8000, range) : 0
    u.showClouds.value = layers.clouds
    u.drift.value = time / 2250000
    u.heightScale.value = layers.relief ? reliefScale(range) : 0
    u.distanceToTarget.value = range
    u.contours.value = layers.contours
    const terrain = new Set<string>(),
      vegetation = new Set<string>()
    const data = this.visible.map((cell) => {
      const fine = this.tiles.remote(cell)
      const cover = fine && range < 900 ? this.tiles.cover(cell) : undefined
      if (fine) terrain.add(cell.id)
      if (cover) vegetation.add(cell.id)
      return { fine, cover }
    })
    for (let i = 0; i < this.visible.length; i++) {
      const cell = this.visible[i]
      const { x, y, z, cap } = cell
      const surface = this.tiles.surface(cell)
      const { fine, cover } = data[i]
      const isBase = surface === this.tiles.base
      const patch = this.patch(i)
      patch.geometry =
        this.grids[
          cap
            ? 2
            : coarse
              ? fine
                ? 1
                : 0
              : z < 4
                ? 1
                : fine
                  ? this.lowPower
                    ? 2
                    : 3
                  : this.lowPower
                    ? 1
                    : 2
        ]
      patch.visible = true
      const p = patch.material.uniforms
      p.cell.value.set(x, y, 2 ** z, cap)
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
      p.terrarium.value = !!fine
      if (fine) {
        const dem = sourceCrop(cell, fine.z)
        p.demCrop.value.set(dem.x, dem.y, dem.scale)
        p.terrainEdges.value.fromArray(transitionEdges(cell, terrain))
      }
      p.landCover.value = cover ? this.coverTexture(cover.raster) : this.empty
      if (cover) {
        const tile = sourceCrop(cell, cover.z)
        p.coverCrop.value.set(tile.x, tile.y, tile.scale)
        p.coverEdges.value.fromArray(transitionEdges(cell, vegetation))
      } else p.coverCrop.value.set(0, 0, 0)
      p.skirtDepth.value = layers.relief
        ? Math.min(68, Math.max(3, range * 0.018))
        : Math.max(0.05, range * 0.0005)
    }
    for (let i = this.visible.length; i < this.pool.length; i++) this.pool[i].visible = false
    this.renderer.render(this.scene, camera)
    this.renderer.info.reset()
  }

  destroy() {
    this.tiles.dispose()
    this.pool.forEach((m) => m.material.dispose())
    this.grids.forEach((g) => g.dispose())
    this.empty.dispose()
    this.grain.dispose()
    this.halo.material.dispose()
    this.halo.geometry.dispose()
    this.scene.clear()
    this.renderer.dispose()
  }
}
