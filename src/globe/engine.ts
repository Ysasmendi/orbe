import { countryAt, types } from "../atlas.ts"
import type { Areas, Atlas, Segment, Selection } from "../atlas.ts"
import { RAD, clamp, wrap } from "../geo.ts"
import type { Place } from "../geo.ts"
import { CameraRig, reliefScale } from "./camera.ts"
import type { Pixel, Pose } from "./camera.ts"
import { CanvasRenderer } from "./fallback.ts"
import { Boundaries } from "./lines.ts"
import type { BorderStyle } from "./lines.ts"
import { GlobeRenderer, initialLayers } from "./renderer.ts"
import type { Painter, Layers } from "./renderer.ts"

type Hover = { point: Pixel; section: Segment }
type MapEvents = {
  ready: (hardware: boolean) => void
  change: (pose: Pose, localOnly: boolean) => void
  pick: (selection?: Selection) => void
  hover: (hover?: Hover) => void
  error: (message: string) => void
  interrupt: () => void
}
type Pointer = Pixel & {
  id: number
  started: number
  start: Pixel
  orbit: boolean
  moved: boolean
  touch: boolean
}

/** Owns the animation clock, pointer gestures and the two synchronized canvases. */
export class Globe {
  readonly rig = new CameraRig()
  readonly hardware: boolean
  touring = false
  private node: HTMLElement
  private painter: Painter
  private borders: Boundaries
  private atlas?: Atlas
  private areas: Areas = []
  private style: BorderStyle = { enabled: true, shown: types, relief: true }
  private layers = initialLayers
  private events: MapEvents
  private frame = 0
  private last = 0
  private lastReport = 0
  private lastMove = 0
  private lastDraw = 0
  private lastPan = 0
  private clock = 0
  private dirty = true
  private linesDirty = true
  private ready = false
  private destroyed = false
  private pointers = new Map<number, Pointer>()
  private velocity = { lon: 0, lat: 0, t: 0 }
  private observer: ResizeObserver
  private controller = new AbortController()
  private hover?: Segment
  private lastTap?: { time: number; point: Pixel }
  private pickTimeout?: ReturnType<typeof setTimeout>

  constructor(node: HTMLElement, canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, events: MapEvents) {
    this.node = node
    this.events = events
    const { signal } = this.controller
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      powerPreference: "high-performance",
    })
    this.hardware = !!gl
    this.painter = gl ? new GlobeRenderer(canvas, gl, this.redraw) : new CanvasRenderer(canvas, this.redraw)
    if (gl) this.rig.sampleGround = (p) => (this.layers.relief ? this.painter.tiles.elevation(p) : 0)
    node.classList.toggle("software", this.painter.lowPower)
    this.borders = new Boundaries(overlay, this.painter.lowPower)
    this.rig.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(node)
    this.resize()
    node.addEventListener("pointerdown", this.down, { signal })
    node.addEventListener("pointermove", this.move, { signal })
    node.addEventListener("pointerup", this.up, { signal })
    node.addEventListener("pointercancel", this.cancel, { signal })
    node.addEventListener("pointerleave", this.hideHover, { signal })
    node.addEventListener("wheel", this.wheel, { passive: false, signal })
    node.addEventListener("contextmenu", (e) => e.preventDefault(), { signal })
    node.addEventListener("keydown", this.key, { signal })
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault()
        this.events.error("Se ha interrumpido la vista 3D.")
      },
      { signal },
    )
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.events.error("")
        this.redraw()
      },
      { signal },
    )
    document.addEventListener(
      "visibilitychange",
      () => {
        this.last = 0
        if (!document.hidden) this.redraw()
      },
      { signal },
    )
    this.painter.tiles.load().catch(() => {
      if (!this.destroyed) this.events.error("No se pudo cargar el relieve de la Tierra.")
    })
    this.frame = requestAnimationFrame(this.tick)
  }

  private redraw = () => {
    this.dirty = true
    this.linesDirty = true
  }
  private resize = () => {
    const w = this.node.clientWidth,
      h = this.node.clientHeight
    if (!w || !h) return
    const ratio = clamp(Math.min(window.devicePixelRatio, Math.sqrt(4200000 / (w * h))), 1, 2.25)
    this.rig.resize(w, h)
    this.borders.resize(w, h, Math.min(Math.max(1.5, ratio), Math.sqrt(5000000 / (w * h))))
    this.painter.resize(w, h, ratio)
    this.redraw()
  }

  private tick = (now: number) => {
    if (this.destroyed) return
    this.frame = requestAnimationFrame(this.tick)
    const elapsed = this.last ? Math.max(1, now - this.last) : 16
    const dt = Math.min(170, elapsed)
    this.last = now
    if (document.hidden) return
    const { rig, painter } = this
    if (!painter.tiles.base) return
    const terrain = this.hardware && this.layers.relief
    if (this.dirty && rig.pose.range < 150) rig.refresh()
    rig.setTerrainElevation(terrain ? painter.tiles.elevation(rig.pose) : 0)
    const moved = rig.tick(now, dt)
    // A very slow orbit for unattended stops. Tile loading still runs at
    // full detail. Respect reduced motion and skip software GPU drivers.
    if (
      this.touring &&
      !moved &&
      !rig.reducedMotion &&
      !painter.lowPower &&
      !this.pointers.size &&
      now - this.lastPan >= 33
    ) {
      rig.pose.bearing = wrap(rig.pose.bearing + Math.min(now - this.lastPan, 80) * 0.00044)
      rig.refresh()
      this.lastPan = now
      this.redraw()
    }
    if (moved) this.lastMove = now
    const settling = this.lastMove !== 0 && !moved && !this.pointers.size && now - this.lastMove > 120
    if (settling) {
      this.lastMove = 0
      this.redraw()
    }
    const drifting = this.layers.motion && this.layers.clouds && (rig.pose.range > 800 || rig.pose.tilt > 68)
    if (drifting) this.clock += elapsed
    const interval = painter.lowPower
      ? rig.pose.range < 2500
        ? 1800
        : 970
      : rig.pose.range < 2500
        ? 620
        : 270
    const drawWeather = drifting && this.hardware && now - this.lastDraw > interval
    const view = rig.projection
    const updated = this.dirty
    if (this.dirty || moved || drawWeather) {
      this.lastDraw = now
      painter.draw({
        view,
        layers: this.layers,
        time: this.clock,
        moving: !!(this.lastMove || rig.flying) && !rig.reducedMotion,
        refresh: this.dirty || moved,
        allowDownload: !rig.flying && (!this.lastMove || rig.reducedMotion) && !this.pointers.size,
      })
      this.dirty = false
      if (!this.ready) {
        this.ready = true
        this.events.ready(this.hardware)
      }
    }
    if (this.linesDirty || moved) {
      this.borders.draw(this.atlas, this.areas, view, painter.tiles, {
        ...this.style,
        hover: this.hover,
        relief: terrain,
      })
      this.linesDirty = false
    }
    if (
      (now - this.lastReport > 70 && (moved || now - this.lastMove < 180)) ||
      !this.lastReport ||
      settling ||
      updated
    ) {
      this.events.change({ ...rig.pose }, painter.tiles.localOnly)
      this.lastReport = now
    }
  }

  private point(e: MouseEvent): Pixel {
    const box = this.node.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  private hideHover = () => {
    if (!this.hover) return
    this.hover = undefined
    this.node.classList.remove("on-border")
    this.linesDirty = true
    this.events.hover()
  }

  private down = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return
    this.events.interrupt()
    this.hideHover()
    this.rig.cancel()
    this.velocity = { lon: 0, lat: 0, t: performance.now() }
    const pt = this.point(e)
    this.node.setPointerCapture(e.pointerId)
    this.node.classList.add("dragging")
    this.pointers.set(e.pointerId, {
      ...pt,
      id: e.pointerId,
      start: pt,
      started: performance.now(),
      orbit: e.button === 2 || e.shiftKey,
      touch: e.pointerType === "touch",
      moved: false,
    })
    if (this.pointers.size > 1) for (const p of this.pointers.values()) p.moved = true
  }

  private move = (e: PointerEvent) => {
    const point = this.point(e)
    const original = this.pointers.get(e.pointerId)
    if (!original) {
      if (this.pointers.size || e.pointerType === "touch" || this.rig.flying || !this.style.enabled) return
      const section = this.borders.near(point)
      if (!section) {
        this.hideHover()
        return
      }
      if (this.hover !== section) {
        this.hover = section
        this.linesDirty = true
        this.node.classList.add("on-border")
      }
      this.events.hover({ point, section })
      return
    }
    if (!original.moved && Math.hypot(point.x - original.start.x, point.y - original.start.y) < 4) return
    original.moved = true
    const { rig } = this
    const dx = point.x - original.x,
      dy = point.y - original.y
    if (this.pointers.size === 2) {
      const other = Array.from(this.pointers.values()).find((p) => p.id !== original.id)!
      const a = original.x - other.x,
        b = original.y - other.y,
        c = point.x - other.x,
        d = point.y - other.y
      const distance = Math.hypot(a, b)
      if (distance > 12) {
        const rotation = wrap((Math.atan2(d, c) - Math.atan2(b, a)) / RAD)
        rig.pinch(
          clamp(distance / Math.max(1, Math.hypot(c, d)), 0.72, 1.36),
          { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 },
          rotation,
        )
        rig.drag(dx * 0.5, dy * 0.5)
      }
      this.velocity = { lon: 0, lat: 0, t: 0 }
    } else if (original.orbit) {
      rig.orbit(dx, dy)
    } else {
      const { lon, lat } = rig.pose
      const now = performance.now()
      const v = this.velocity
      const dt = clamp(now - v.t, 8, 90)
      rig.drag(dx, dy, original, point)
      v.lon = v.lon * 0.58 + (wrap(rig.pose.lon - lon) / dt) * 0.42
      v.lat = v.lat * 0.58 + ((rig.pose.lat - lat) / dt) * 0.42
      v.t = now
    }
    Object.assign(original, point)
    this.lastMove = performance.now()
    this.redraw()
  }

  private cancel = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId)
    if (!this.pointers.size) this.node.classList.remove("dragging")
    this.lastMove = performance.now()
    this.redraw()
  }

  private up = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId)
    if (!p) return
    this.cancel(e)
    const now = performance.now()
    if (this.pointers.size || p.orbit) return
    if (p.moved) {
      const v = this.velocity
      if (now - v.t < 70) this.rig.inertia(v.lon, v.lat)
      return
    }
    const point = this.point(e)
    if (
      this.lastTap &&
      now - this.lastTap.time < 300 &&
      Math.hypot(point.x - this.lastTap.point.x, point.y - this.lastTap.point.y) < 20
    ) {
      clearTimeout(this.pickTimeout)
      this.lastTap = undefined
      this.zoom(0.43, point)
      return
    }
    this.lastTap = { point, time: now }
    clearTimeout(this.pickTimeout)
    this.pickTimeout = setTimeout(() => {
      if (!this.style.enabled) {
        this.events.pick()
        return
      }
      const hit = this.borders.near(point, p.touch ? 10 : 5)
      if (hit) {
        this.events.pick({
          kind: "border",
          id: hit.pair,
          section: this.style.byOrigin ? undefined : hit.index,
        })
        return
      }
      const view = this.rig.projection
      let place = view.pick(point)
      if (this.hardware && this.layers.relief && view.range < 3000) {
        for (let i = 0; i < 3 && place; i++) {
          place = view.pick(point, this.painter.tiles.elevation(place) * reliefScale(view.range))
        }
      }
      const country = place && countryAt(this.areas, place)
      this.events.pick(country ? { kind: "country", id: country } : undefined)
    }, 250)
  }

  private wheel = (e: WheelEvent) => {
    e.preventDefault()
    const delta = e.deltaMode === 1 ? e.deltaY * 22 : e.deltaY
    this.zoom(Math.exp(clamp(delta * (e.ctrlKey ? 0.009 : 0.0027), -0.73, 0.73)), this.point(e))
  }

  private key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const distance = Math.min(this.rig.width, this.rig.height) * 0.14
    const direction: Record<string, [number, number]> = {
      ArrowLeft: [1, 0],
      ArrowRight: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }
    if (direction[e.key]) {
      e.preventDefault()
      this.events.interrupt()
      const [x, y] = direction[e.key]
      if (e.shiftKey) this.rig.orbit(x * 36, -y * 36)
      else this.rig.drag(x * distance, y * distance)
      this.redraw()
    }
  }

  zoom(factor: number, point?: Pixel) {
    this.hideHover()
    this.events.interrupt()
    this.rig.zoomBy(factor, point)
  }

  fly(place: Place, tilt?: number, bearing?: number) {
    this.hideHover()
    this.rig.fly(place, tilt, bearing)
  }

  setAtlas(atlas: Atlas, areas: Areas) {
    this.areas = areas
    this.atlas = atlas
    this.linesDirty = true
  }

  styleMap(style: BorderStyle, layers: Layers, sheet: boolean, spin: boolean) {
    this.style = style
    this.layers = layers
    this.rig.autoSpin = spin
    this.rig.sheet = sheet
    this.hideHover()
    this.redraw()
  }

  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.frame)
    clearTimeout(this.pickTimeout)
    this.controller.abort()
    this.observer.disconnect()
    this.painter.destroy()
  }
}
