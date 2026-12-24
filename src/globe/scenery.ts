import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three"
import type { Category, Segment } from "../atlas.ts"
import { categories } from "../atlas.ts"
import { R, RAD, angular, clamp, fromWorld, toWorld, unit, wrap } from "../geo.ts"
import type { Position, Vector } from "../geo.ts"
import type { Projection } from "./camera.ts"
import type { TileCache } from "./tiles.ts"

/** The aircraft as the camera outside it should draw it. */
export type Craft = Position & { altitude: number; bearing: number; pitch: number; roll: number }
/** What stands on the ground, or flies over it, around a pilot. */
export type Cast = { craft?: Craft; borders: Segment[]; walls: boolean }

const scatter = (x: number, y: number, k: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const axes = (p: Position) => ({
  east: unit(p.lon + 90, 0),
  north: unit(p.lon, p.lat + 90),
  up: unit(p.lon, p.lat),
})

// One pine and one broad crown, some twenty metres tall when drawn at scale 1.
function crown(rings: [number, number][], sides: number, wobble: number) {
  const vertices: number[] = [],
    index: number[] = []
  rings.forEach(([radius, z], j) => {
    for (let i = 0; i < sides; i++) {
      const a = ((i + (j % 2) * 0.5) * 2 * Math.PI) / sides
      const r = radius * (1 + wobble * (scatter(i, j, 5) - 0.5))
      vertices.push(Math.cos(a) * r, Math.sin(a) * r, z)
      if (!j) continue
      const b = (j - 1) * sides
      const next = (i + 1) % sides
      index.push(b + i, b + next, j * sides + i, b + next, j * sides + next, j * sides + i)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
/** Rounded heads of leaves of different sizes, joined into one crown. */
function clump(heads: [x: number, y: number, z: number, radius: number][]) {
  const vertices: number[] = [],
    normals: number[] = [],
    index: number[] = []
  const sides = 5
  heads.forEach(([x, y, z, radius], h) => {
    const base = vertices.length / 3
    const add = (a: number, tall: number) => {
      const n: Vector = [
        Math.cos(a) * Math.sqrt(1 - tall * tall),
        Math.sin(a) * Math.sqrt(1 - tall * tall),
        tall,
      ]
      const r = radius * (0.86 + 0.28 * scatter(Math.round(a * 9), Math.round(tall * 9), h))
      vertices.push(x + n[0] * r, y + n[1] * r, z + n[2] * r)
      normals.push(...n)
    }
    for (const [j, tall] of [-0.55, 0.32].entries())
      for (let i = 0; i < sides; i++) add(((i + j * 0.5 + h * 0.3) * 2 * Math.PI) / sides, tall)
    add(0, 1)
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides
      index.push(base + i, base + next, base + sides + i)
      index.push(base + next, base + sides + next, base + sides + i)
      index.push(base + sides + i, base + sides + next, base + 2 * sides)
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3))
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3))
  geometry.setIndex(index)
  return geometry
}
const shapes = () => ({
  pine: crown(
    [
      [0.3, 0.06],
      [0.17, 0.46],
      [0.21, 0.44],
      [0.0, 1.04],
    ],
    6,
    0.35,
  ),
  broad: clump([
    [0, 0, 0.5, 0.42],
    [0.26, 0.1, 0.34, 0.3],
    [-0.2, 0.2, 0.38, 0.29],
    [-0.04, -0.27, 0.31, 0.29],
  ]),
})

const plantVertex = `
attribute vec4 place;   // offset from the anchor and height, in kilometres
attribute vec2 trait;   // tint and shade
uniform mat3 axes;
varying vec3 vNormal;
varying vec2 vTrait;
varying float vHigh;
varying float vFade;
varying vec3 vLeaf;
varying vec3 vEye;
void main(){
  float turn=trait.x*40.;
  mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  vec3 p=vec3(spin*position.xy,position.z);
  vNormal=axes*vec3(spin*normal.xy,normal.z+.25);
  vec4 root=modelViewMatrix*vec4(place.xyz,1.);
  float far=length(root.xyz);
  vFade=1.-smoothstep(.8,1.18,far);
  vTrait=trait;
  vLeaf=position+trait.x*17.;
  vEye=-root.xyz;
  vHigh=position.z;
  gl_Position=projectionMatrix*(root+viewMatrix*vec4(axes*p*place.w*vFade,0.));
}`
const plantFragment = `
uniform vec3 sun;
uniform vec3 axisUp;
uniform vec3 leaf;
varying vec3 vNormal;
varying vec2 vTrait;
varying float vHigh;
varying float vFade;
varying vec3 vLeaf;
varying vec3 vEye;
float speck(vec3 p){
  p=fract(floor(p)*vec3(.1031,.1130,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void main(){
  if(vFade<=0.)discard;
  float leaves=speck(vLeaf*13.)*.6+speck(vLeaf*29.)*.4;
  // Leaves break up the outline, not a polygon.
  if(abs(dot(normalize(mat3(viewMatrix)*vNormal),normalize(vEye)))<leaves*.62-.13)discard;
  float h=dot(sun,axisUp);
  float day=smoothstep(-.15,.135,h);
  float light=max(0.,dot(normalize(vNormal),sun)*.8+.2)*smoothstep(-.03,.12,h)*vTrait.y;
  vec3 tone=leaf*(.72+.5*fract(vTrait.x*7.31))*(.58+.84*leaves);
  tone*=mix(vec3(1.),vec3(1.16,1.05,.85),step(.86,fract(vTrait.x*3.7)));
  vec3 warm=mix(vec3(1.25,.62,.32),vec3(1.3,1.24,1.1),smoothstep(-.02,.35,h));
  vec3 color=tone*(vec3(.42,.49,.56)*(.35+.65*vHigh)*(.25+.75*day)+warm*light);
  gl_FragColor=vec4(color,1.);
}`

const wallVertex = `
attribute vec3 trait;   // height along the curtain, distance run, tone
attribute vec3 tone;
varying vec3 vTone;
varying vec2 vPlace;
varying float vFar;
void main(){
  vTone=tone;
  vPlace=trait.xy;
  vec4 p=modelViewMatrix*vec4(position,1.);
  vFar=length(p.xyz);
  gl_Position=projectionMatrix*p;
}`
const wallFragment = `
uniform float clock;
uniform sampler2D grain;
varying vec3 vTone;
varying vec2 vPlace;
varying float vFar;
void main(){
  float along=vPlace.y;
  float wave=texture2D(grain,vec2(along*.021+clock*.004,.31)).r*.6
            +texture2D(grain,vec2(along*.083-clock*.009,.67)).g*.4;
  float h=max(0.,vPlace.x);
  float veil=pow(1.-h,2.4)*(.12+.27*wave);
  float foot=exp(-h*30.)*.95;
  float fade=smoothstep(.03,.28,vFar)*(1.-smoothstep(15.,29.,vFar));
  gl_FragColor=vec4(vTone*(veil+foot)*fade,1.);
}`

const craftFragment = `
uniform vec3 sun;
uniform vec3 axisUp;
varying vec3 vNormal;
varying vec3 vTone;
void main(){
  vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  float h=dot(sun,axisUp);
  float light=max(0.,dot(n,sun))*smoothstep(-.06,.12,h);
  vec3 warm=mix(vec3(1.2,.6,.33),vec3(1.,.97,.9),smoothstep(-.02,.35,h));
  vec3 color=vTone*(vec3(.40,.47,.57)*(.62+.38*dot(n,axisUp))*(.35+.65*smoothstep(-.2,.15,h))+warm*light*.78);
  gl_FragColor=vec4(color,1.);
}`

/** A sailplane with an eighteen-metre span. Units are metres, nose to +y. */
function glider() {
  const points: number[] = [],
    tones: number[] = [],
    index: number[] = []
  const white: Vector = [0.96, 0.97, 0.98],
    gold: Vector = [0.98, 0.68, 0.24],
    glass: Vector = [0.13, 0.24, 0.35]
  const quad = (corners: Vector[], tone: Vector) => {
    const a = points.length / 3
    for (const c of corners) {
      points.push(...c)
      tones.push(...tone)
    }
    index.push(a, a + 1, a + 2, a, a + 2, a + 3)
  }
  const rings: [number, number, number][] = [
    [3.6, 0.03, -0.1],
    [3.1, 0.27, -0.05],
    [2.1, 0.44, 0.03],
    [0.9, 0.46, 0.06],
    [-0.6, 0.31, 0.05],
    [-2.4, 0.17, 0.08],
    [-4.6, 0.12, 0.16],
  ]
  const sides = 8
  const at = (k: number, i: number): Vector => {
    const [y, r, z] = rings[k]
    const a = (i * 2 * Math.PI) / sides
    return [Math.sin(a) * r * 0.86, y, z + Math.cos(a) * r]
  }
  for (let k = 1; k < rings.length; k++)
    for (let i = 0; i < sides; i++)
      quad(
        [at(k - 1, i), at(k - 1, i + 1), at(k, i + 1), at(k, i)],
        (k === 2 || k === 3) && (i === 0 || i === sides - 1) ? glass : white,
      )
  const slab = (
    [x0, y0, z0, c0]: number[],
    [x1, y1, z1, c1]: number[],
    thickness: number,
    tone: Vector,
    upright = false,
  ) => {
    const t: Vector = upright ? [thickness, 0, 0] : [0, 0, thickness]
    const a: Vector = [x0, y0, z0],
      b: Vector = [x1, y1, z1]
    const side = (s: number): Vector[] => [
      a,
      b,
      [b[0] + s * t[0] * 0.4, b[1] - c1 * 0.35, b[2] + s * t[2] * 0.4],
      [a[0] + s * t[0], a[1] - c0 * 0.35, a[2] + s * t[2]],
    ]
    for (const s of [1, -1]) {
      const [p, q, r, o] = side(s)
      quad([p, q, r, o], tone)
      quad([o, r, [b[0], b[1] - c1, b[2]], [a[0], a[1] - c0, a[2]]], tone)
    }
  }
  for (const s of [-1, 1]) {
    slab([0, 0.9, 0.28, 1], [s * 5.4, 0.72, 0.46, 0.8], 0.09, white)
    slab([s * 5.4, 0.72, 0.46, 0.8], [s * 8.4, 0.42, 0.74, 0.46], 0.06, white)
    slab([s * 8.4, 0.42, 0.74, 0.46], [s * 8.9, 0.16, 1.24, 0.24], 0.03, gold)
    slab([0, -4.05, 1.42, 0.62], [s * 1.4, -4.2, 1.46, 0.4], 0.04, gold)
  }
  slab([0, -3.6, 0.16, 1], [0, -4.0, 1.42, 0.66], 0.05, white, true)
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3))
  geometry.setAttribute("tone", new BufferAttribute(new Float32Array(tones), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

type Uniforms = { sun: { value: Vector3 }; grain: { value: unknown } }
type Patch = {
  meshes: Mesh[]
  place: Position
  ground: number
  hour: Vector3
  scale: number
  revision: number
}

const LEVEL = 16
const PER_SIDE = 25

/** Trees, curtains of light on the borders and the aircraft itself. */
export class Scenery {
  readonly group = new Group()
  private shapes = shapes()
  private patches = new Map<string, Patch>()
  private shared: Uniforms
  private wall: Mesh<BufferGeometry, ShaderMaterial>
  private craft: Mesh<BufferGeometry, ShaderMaterial>
  private wallAt?: Position
  private wallKey = ""
  private wallTime = 0
  private pace: number
  private sparse: boolean

  constructor(shared: Uniforms, lowPower: boolean) {
    this.shared = shared
    this.sparse = lowPower
    this.pace = lowPower ? 1 : 2
    this.group.visible = false
    this.wall = new Mesh(
      new BufferGeometry(),
      new ShaderMaterial({
        vertexShader: wallVertex,
        fragmentShader: wallFragment,
        uniforms: { clock: { value: 0 }, grain: shared.grain as { value: null } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    )
    this.craft = new Mesh(
      glider(),
      new ShaderMaterial({
        vertexShader: `
        attribute vec3 tone;
        varying vec3 vNormal;
        varying vec3 vTone;
        void main(){
          vTone=tone;
          vNormal=mat3(modelMatrix)*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
        fragmentShader: craftFragment,
        uniforms: { sun: shared.sun, axisUp: { value: new Vector3() } },
        side: DoubleSide,
      }),
    )
    this.craft.matrixAutoUpdate = false
    for (const mesh of [this.wall, this.craft]) {
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
    // Transparent objects sort by depth. Draw the curtain after the sky.
    this.wall.renderOrder = 1e7
    this.craft.renderOrder = -1
  }

  update(view: Projection, tiles: TileCache, cast: Cast, seconds: number) {
    this.group.visible = true
    const eye = cast.craft ?? view.origin
    this.plant(eye, view, tiles)
    this.hang(eye, view, tiles, cast)
    this.wall.material.uniforms.clock.value = seconds
    const { craft } = cast
    this.craft.visible = !!craft
    if (!craft) return
    const { east, north, up } = axes(craft)
    const b = craft.bearing * RAD,
      a = craft.pitch * RAD,
      c = craft.roll * RAD
    const mix = (u: Vector, v: Vector, p: number, q: number) => u.map((n, i) => n * p + v[i] * q) as Vector
    const flat = mix(north, east, Math.cos(b), Math.sin(b))
    const side = mix(east, north, Math.cos(b), -Math.sin(b))
    const nose = mix(flat, up, Math.cos(a), Math.sin(a))
    const over = mix(up, flat, Math.cos(a), -Math.sin(a))
    const x = mix(side, over, Math.cos(c), -Math.sin(c)),
      z = mix(over, side, Math.cos(c), Math.sin(c))
    const r = R + craft.altitude * view.verticalScale
    const k = 0.001
    const m = new Matrix4()
    // prettier-ignore
    m.set(
      x[0] * k, nose[0] * k, z[0] * k, up[0] * r,
      x[1] * k, nose[1] * k, z[1] * k, up[1] * r,
      x[2] * k, nose[2] * k, z[2] * k, up[2] * r,
      0, 0, 0, 1,
    )
    this.craft.matrix.copy(m)
    this.craft.matrixWorldNeedsUpdate = true
    this.craft.material.uniforms.axisUp.value.fromArray(up)
  }

  hide() {
    if (!this.group.visible) return
    this.group.visible = false
    this.clear()
  }

  private clear() {
    for (const [key, patch] of this.patches) this.drop(key, patch)
    this.wallAt = undefined
  }

  private drop(key: string, patch: Patch) {
    for (const mesh of patch.meshes) {
      this.group.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as ShaderMaterial).dispose()
    }
    this.patches.delete(key)
  }

  // Woods grow in squares of about four hundred metres. A few squares per
  // frame keep a fast turn over a forest smooth.
  private plant(eye: Position, view: Projection, tiles: TileCache) {
    const n = 2 ** LEVEL
    const { x, y } = toWorld(eye)
    const cos = Math.cos(eye.lat * RAD)
    const side = (2 * Math.PI * R * cos) / n
    const reach = Math.min(6, Math.ceil(1.12 / side))
    const cx = Math.floor(x * n),
      cy = Math.floor(y * n)
    const near: { key: string; i: number; j: number; d: number }[] = []
    for (let j = cy - reach; j <= cy + reach; j++)
      for (let i = cx - reach; i <= cx + reach; i++) {
        const d = Math.hypot(i + 0.5 - x * n, j + 0.5 - y * n) * side
        if (d < 1.12 + side * 0.7) near.push({ key: i + "/" + j, i, j, d })
      }
    const keep = new Set(near.map((c) => c.key))
    for (const [key, patch] of this.patches) if (!keep.has(key)) this.drop(key, patch)
    near.sort((a, b) => a.d - b.d)
    let built = 0
    for (const { key, i, j } of near) {
      const old = this.patches.get(key)
      const sun = this.shared.sun.value
      if (old) {
        const same =
          Math.abs(tiles.elevation(old.place) - old.ground) < 0.0015 &&
          old.scale === view.verticalScale &&
          // A hill that arrived late may now shade this wood.
          (old.revision === tiles.revision || tiles.streaming) &&
          old.hour.distanceToSquared(sun) < 0.002
        if (same) continue
      }
      if (built++ >= this.pace) break
      if (old) this.drop(key, old)
      this.patches.set(key, this.grow(i, j, view.verticalScale, tiles))
    }
  }

  private grow(i: number, j: number, scale: number, tiles: TileCache): Patch {
    const n = 2 ** LEVEL
    const place = fromWorld((i + 0.5) / n, (j + 0.5) / n)
    const ground = tiles.elevation(place)
    const { east, north, up } = axes(place)
    const sun = this.shared.sun.value
    const height = Math.max(0.001, sun.x * up[0] + sun.y * up[1] + sun.z * up[2])
    const run = (v: Vector) => (sun.x * v[0] + sun.y * v[1] + sun.z * v[2]) / height
    const sx = run(east),
      sy = run(north)
    const lit = (p: Position, km: number) => {
      if (height < 0.02) return 0
      for (let k = 1; k < 7; k++) {
        const rise = 0.09 * 1.9 ** k
        const q = {
          lon: p.lon + (sx * rise) / (R * RAD * Math.cos(p.lat * RAD)),
          lat: p.lat + (sy * rise) / (R * RAD),
        }
        if (tiles.elevation(q) > km + rise) return 0.12
      }
      return 1
    }
    const kinds = { pine: [] as number[], broad: [] as number[] }
    const count = this.sparse ? 7 : PER_SIDE
    const shade: number[] = []
    for (let v = 0; v < 3; v++)
      for (let u = 0; u < 3; u++) {
        const p = fromWorld((i + (u + 0.5) / 3) / n, (j + (v + 0.5) / 3) / n)
        shade.push(lit(p, tiles.elevation(p) + 0.01))
      }
    // Trees stand tallest where it is warm and wet all year.
    const lush = Math.abs(place.lat) < 27 && ground < 0.6 ? 1.15 : 0.72
    const cold = Math.abs(place.lat) * 60 + ground * 1000 > 3300 && Math.abs(place.lat) > 23
    for (let v = 0; v < count; v++)
      for (let u = 0; u < count; u++) {
        const gx = i * count + u,
          gy = j * count + v
        const px = (u + 0.1 + 0.8 * scatter(gx, gy, 1)) / count,
          py = (v + 0.1 + 0.8 * scatter(gx, gy, 2)) / count
        const p = fromWorld((i + px) / n, (j + py) / n)
        const kind = tiles.growth(p)
        if (!kind) continue
        const chance = scatter(gx, gy, 3)
        if (kind === "shrub" && chance > 0.32) continue
        const km = tiles.elevation(p) * scale
        const at = unit(p.lon, p.lat)
        const size =
          (kind === "tree" ? (0.013 + 0.012 * scatter(gx, gy, 4)) * lush : 0.003 + 0.003 * chance) *
          (this.sparse ? 1.5 : 1)
        const list = cold && kind === "tree" && chance < 0.86 ? kinds.pine : kinds.broad
        for (let k = 0; k < 3; k++) list.push(at[k] * (R + km) - up[k] * R)
        list.push(size, chance, shade[Math.floor(py * 3) * 3 + Math.floor(px * 3)])
      }
    const meshes: Mesh[] = []
    for (const kind of ["pine", "broad"] as const) {
      const values = kinds[kind]
      if (!values.length) continue
      const geometry = new InstancedBufferGeometry()
      const shape = this.shapes[kind]
      geometry.index = shape.index
      geometry.setAttribute("position", shape.getAttribute("position"))
      geometry.setAttribute("normal", shape.getAttribute("normal"))
      const total = values.length / 6
      const where = new Float32Array(total * 4),
        trait = new Float32Array(total * 2)
      for (let k = 0; k < total; k++) {
        where.set(values.slice(k * 6, k * 6 + 4), k * 4)
        trait.set(values.slice(k * 6 + 4, k * 6 + 6), k * 2)
      }
      geometry.setAttribute("place", new InstancedBufferAttribute(where, 4))
      geometry.setAttribute("trait", new InstancedBufferAttribute(trait, 2))
      geometry.instanceCount = total
      const warm = Math.abs(place.lat) < 24
      const material = new ShaderMaterial({
        vertexShader: plantVertex,
        fragmentShader: plantFragment,
        uniforms: {
          sun: this.shared.sun,
          axisUp: { value: new Vector3(...up) },
          axes: { value: [...east, ...north, ...up] },
          leaf: {
            value:
              kind === "pine"
                ? new Vector3(0.1, 0.17, 0.1)
                : warm
                  ? new Vector3(0.115, 0.2, 0.085)
                  : new Vector3(0.155, 0.21, 0.095),
          },
        },
      })
      const mesh = new Mesh(geometry, material)
      mesh.frustumCulled = false
      mesh.position.set(up[0] * R, up[1] * R, up[2] * R)
      this.group.add(mesh)
      meshes.push(mesh)
    }
    return { meshes, place, ground, scale, hour: sun.clone(), revision: tiles.revision }
  }

  // A translucent wall stands on the drawn line. Unlike a stripe on the map
  // it can be seen side on, disappears behind a ridge and can be crossed.
  private hang(eye: Position, view: Projection, tiles: TileCache, cast: Cast) {
    this.wall.visible = cast.walls && !!this.wall.geometry.index?.count
    if (!cast.walls) return
    const now = performance.now()
    const key = view.verticalScale + ":" + cast.borders.length + ":" + tiles.revision
    const moved = !this.wallAt || angular(this.wallAt, eye) * R > 2.2
    if (!moved && (key === this.wallKey || now - this.wallTime < 900)) return
    this.wallAt = { lon: eye.lon, lat: eye.lat }
    this.wallKey = key
    this.wallTime = now
    const { up } = axes(eye)
    const points: number[] = [],
      traits: number[] = [],
      tones: number[] = [],
      index: number[] = []
    const range = 30
    const cos = Math.cos(eye.lat * RAD)
    for (const { points: line, type, frame } of cast.borders) {
      if (angular(frame, eye) * R > range + frame.span) continue
      const tone = colour(type)
      let previous = -1,
        run = 0
      const post = (lon: number, lat: number, d: number) => {
        const p = { lon, lat }
        const km = tiles.elevation(p) * view.verticalScale
        const tall = 0.07 + 0.013 * d
        const at = unit(lon, lat)
        const a = points.length / 3
        for (const [h, share] of [
          [km - 0.09, 0],
          [km, 0],
          [km + tall, 1],
        ]) {
          for (let k = 0; k < 3; k++) points.push(at[k] * (R + h) - up[k] * R)
          traits.push(share, run, 0)
          tones.push(...tone)
        }
        if (previous >= 0)
          for (const o of [0, 1])
            index.push(previous + o, a + o, previous + o + 1, a + o, a + o + 1, previous + o + 1)
        previous = a
      }
      for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i - 1]
        const dx = wrap(line[i][0] - x),
          dy = line[i][1] - y
        const length = Math.hypot(dx * cos, dy) * RAD * R
        // Walk in steps that widen with the distance to the eye.
        for (let at = 0; at < length;) {
          const t = at / length
          const lon = x + dx * t,
            lat = y + dy * t
          const d = Math.hypot(wrap(lon - eye.lon) * cos, lat - eye.lat) * RAD * R
          const step = clamp(d * 0.035, 0.05, 0.4) + Math.max(0, d - range) * 0.8
          if (d < range) post(lon, lat, d)
          else previous = -1
          run += Math.min(step, length - at)
          at += step
        }
      }
      const [lon, lat] = line[line.length - 1]
      const d = Math.hypot(wrap(lon - eye.lon) * cos, lat - eye.lat) * RAD * R
      if (d < range) post(lon, lat, d)
    }
    this.wall.geometry.dispose()
    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3))
    geometry.setAttribute("trait", new BufferAttribute(new Float32Array(traits), 3))
    geometry.setAttribute("tone", new BufferAttribute(new Float32Array(tones), 3))
    geometry.setIndex(index)
    this.wall.geometry = geometry
    this.wall.visible = index.length > 0
    this.wall.position.set(up[0] * R, up[1] * R, up[2] * R)
  }

  dispose() {
    this.clear()
    for (const mesh of [this.wall, this.craft]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.shapes.pine.dispose()
    this.shapes.broad.dispose()
  }
}

const colour = (type: Category): Vector => {
  const hex = parseInt(categories[type].color.slice(1), 16)
  return [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]
}
