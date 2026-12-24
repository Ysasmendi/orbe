import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector3,
  DoubleSide,
} from "three"
import type { IUniform } from "three"
import { R, RAD, clamp, smooth } from "../geo.ts"
import type { Vector } from "../geo.ts"
import type { Heavens } from "../sky/heavens.ts"
import type { Projection } from "./camera.ts"
import { raster } from "./tiles.ts"
import { planetArrived } from "../device.ts"
import { readStars } from "./stars.ts"
import domeShader from "./dome.frag.glsl?raw"
import auroraShader from "./aurora.glsl?raw"

const SHELLS = 9

// Aurora curtains hang between two latitudes around each magnetic pole.
// Every shell repeats the band a little higher up.
function curtains() {
  const across = 10,
    around = 160
  const points: number[] = [],
    index: number[] = []
  for (const pole of [1, -1])
    for (let s = 0; s < SHELLS; s++) {
      const start = points.length / 4
      for (let j = 0; j <= across; j++)
        for (let i = 0; i <= around; i++) {
          points.push((i / around) * Math.PI * 2, (55 + (j / across) * 29) * RAD, pole, s / (SHELLS - 1))
          if (i === around || j === across) continue
          const a = start + j * (around + 1) + i
          index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1)
        }
    }
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points.length * 0.75), 3))
  geometry.setAttribute("place", new BufferAttribute(new Float32Array(points), 4))
  geometry.setIndex(index)
  return geometry
}

/** Stars, Milky Way, sun, moon and auroras around the globe. */
export class Firmament {
  /** A still of the planet alone needs a transparent background. */
  enabled = true
  private stars?: Points<BufferGeometry, ShaderMaterial>
  private galaxy = new Texture()
  private readonly life = new AbortController()
  get complete() {
    return !!this.stars && !!this.galaxy.image
  }
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>
  private readonly flare: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly aurora: Mesh<BufferGeometry, ShaderMaterial>
  private readonly own = {
    aries: { value: 0 },
    galaxy: { value: this.galaxy },
    pixel: { value: 1 },
    strength: { value: 1 },
    centre: { value: new Vector3() },
    across: { value: new Vector3() },
    above: { value: new Vector3() },
  }

  private readonly scene: Scene
  constructor(scene: Scene, shared: Record<string, IUniform>, sky: string, redraw: () => void) {
    this.scene = scene
    const uniforms = { ...shared, ...this.own }
    // Everything here is infinitely far away. Follow the camera and stay
    // behind the planet in the depth buffer.
    const far =
      "gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*turned,1.); gl_Position.z=gl_Position.w*.999999;"
    const turn = `uniform float aries;
      vec3 turnSky(vec3 v){float s=sin(aries),c=cos(aries);return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);}`
    this.dome = new Mesh(
      new SphereGeometry(50, 48, 32),
      new ShaderMaterial({
        uniforms,
        vertexShader: `varying vec3 vDir;void main(){vec3 turned=position;vDir=position;${far}}`,
        fragmentShader: sky + domeShader,
        side: BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    )
    this.flare = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 vAt;uniform vec3 centre;uniform vec3 across;uniform vec3 above;
          void main(){vAt=position.xy;vec3 turned=centre*50.+(across*position.x+above*position.y)*13.;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*turned,1.);}`,
        fragmentShader: `varying vec2 vAt;uniform float strength;
          void main(){
            float r=length(vAt);
            float edge=1.-smoothstep(.55,1.,r);
            float glow=.0016/(r*r+.0022)+.028/(r+.09)*edge;
            vec2 q=abs(vAt);
            float rays=exp(-q.y*150.)*exp(-q.x*6.)+exp(-q.x*150.)*exp(-q.y*6.);
            vec2 d=abs(vec2(vAt.x+vAt.y,vAt.x-vAt.y))*.7071;
            rays+=.45*(exp(-d.y*190.)*exp(-d.x*9.)+exp(-d.x*190.)*exp(-d.y*9.));
            vec3 tone=mix(vec3(1.,.72,.42),vec3(1.,.97,.9),clamp(glow,0.,1.));
            gl_FragColor=vec4(tone*(glow+rays*.5)*edge*strength,1.);
          }`,
        transparent: true,
        blending: AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.aurora = new Mesh(
      curtains(),
      new ShaderMaterial({
        uniforms,
        vertexShader: auroraShader.split("//---")[0],
        fragmentShader: "uniform sampler2D grain;\n" + auroraShader.split("//---")[1],
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    )
    this.dome.renderOrder = -1e9
    this.flare.renderOrder = 1e9
    this.aurora.renderOrder = 1e8
    for (const mesh of [this.dome, this.flare, this.aurora]) {
      mesh.frustumCulled = false
      scene.add(mesh)
    }
    const { signal } = this.life
    void planetArrived
      .then(() => raster("./earth/galaxy.webp", signal, false, "low"))
      .then(({ bitmap }) => {
        this.galaxy = new Texture(bitmap)
        this.galaxy.flipY = false
        this.galaxy.wrapS = RepeatWrapping
        this.galaxy.needsUpdate = true
        this.own.galaxy.value = this.galaxy
        redraw()
      })
      .catch(() => {})
    void planetArrived
      .then(() => fetch("./earth/stars.bin", { signal, priority: "low" }))
      .then((reply) => (reply.ok ? reply.arrayBuffer() : Promise.reject(new Error("stars.bin"))))
      .then((data) => {
        const { position, look } = readStars(data)
        const geometry = new BufferGeometry()
        geometry.setAttribute("position", new BufferAttribute(position, 3))
        geometry.setAttribute("look", new BufferAttribute(look, 2))
        this.stars = new Points(
          geometry,
          new ShaderMaterial({
            uniforms,
            vertexShader: `attribute vec2 look;varying vec3 vTint;varying float vSize;uniform float pixel;${turn}
              void main(){
                vec3 turned=turnSky(position)*50.;${far}
                // Each magnitude is 2.5 times fainter. Compress the range so
                // that the constellations stand out without hiding the rest.
                float flux=pow(10.,-.4*(look.x-1.));
                vSize=1.75+2.8*pow(flux,.36);
                gl_PointSize=vSize*pixel*2.;
                float light=clamp(.36+1.15*pow(flux,.27),0.,1.9);
                float t=clamp((look.y+.3)/1.9,0.,1.);
                vec3 tint=t<.35?mix(vec3(.62,.76,1.),vec3(1.),t/.35):mix(vec3(1.),vec3(1.,.70,.42),(t-.35)/.65);
                vTint=tint*light;
              }`,
            fragmentShader: `varying vec3 vTint;varying float vSize;
              void main(){
                float r=length(gl_PointCoord-.5)*2.;
                float core=exp(-r*r*11.);
                float wide=vSize>3.?.16*exp(-r*4.5)*(1.-r):0.;
                gl_FragColor=vec4(vTint*max(0.,core+wide),1.);
              }`,
            blending: AdditiveBlending,
            depthWrite: false,
            depthTest: false,
          }),
        )
        this.stars.renderOrder = -1e9 + 1
        this.stars.frustumCulled = false
        this.scene.add(this.stars)
        redraw()
      })
      .catch(() => {})
  }

  update(view: Projection, heavens: Heavens, options: { pixel: number; aurora: boolean }) {
    const { sun, aries } = heavens
    this.own.aries.value = aries * RAD
    this.own.pixel.value = options.pixel
    this.dome.visible = this.enabled && view.seesSky
    if (this.stars) this.stars.visible = this.dome.visible
    this.aurora.visible = options.aurora
    // How much of the sun rises above the limb, as seen from the camera.
    const { eye, right, up, back } = view
    const distance = Math.hypot(...eye)
    const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const angle = Math.acos(clamp(-dot(eye, sun) / distance, -1, 1))
    const limb = Math.asin(Math.min(1, (R * 1.008) / distance))
    const strength =
      smooth(-0.006, 0.02, angle - limb) * smooth(9000, 14000, view.range) * (dot(back, sun) < -0.5 ? 1 : 0)
    this.flare.visible = strength > 0
    this.own.strength.value = strength
    this.own.centre.value.fromArray(sun)
    this.own.across.value.fromArray(right)
    this.own.above.value.fromArray(up)
  }

  destroy() {
    this.life.abort()
    for (const mesh of [this.dome, this.flare, this.aurora, this.stars]) {
      mesh?.geometry.dispose()
      mesh?.material.dispose()
    }
    this.galaxy.dispose()
  }
}
