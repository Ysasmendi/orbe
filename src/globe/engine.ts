import { t } from "../i18n.ts"
import { countryAt, types } from "../atlas.ts"
import type { Areas, Atlas, Segment, Selection } from "../atlas.ts"
import { clamp, smooth, wrap } from "../geo.ts"
import type { Place, Position } from "../geo.ts"
import { CameraRig } from "./camera.ts"
import type { Pixel, Pose } from "./camera.ts"
import { TouchPair, Trackpad } from "./navigation.ts"
import { CanvasRenderer } from "./fallback.ts"
import { pixelDensity } from "./lighting.ts"
import { Boundaries } from "./lines.ts"
import { Pacer } from "./pace.ts"
import { visibleCells } from "./quadtree.ts"
import type { BorderStyle } from "./lines.ts"
import { GlobeRenderer, initialLayers } from "./renderer.ts"
import type { Painter, Layers } from "./renderer.ts"

import type { Expedition } from "./flight.ts"
import { seatOf } from "./pilot.ts"
import type { Pilot } from "./pilot.ts"
import { Signs } from "./signs.ts"
import type { Named } from "./signs.ts"
import type { Tracer } from "./tracer.ts"
import type { Director } from "../films/director.ts"
import type { Lab } from "../worlds/lab.ts"
import type { March } from "../campaigns/march.ts"
import type { Machine } from "../time/machine.ts"
import { Veil } from "../invisible/veil.ts"
import type { Mosaic } from "../themes/mosaic.ts"
import type { Sketch } from "../quest/sketch.ts"
import type { Board } from "../studio/board.ts"
import { atlasLight, solarHour } from "../sky/heavens.ts"
import type { SkyClock } from "../sky/clock.ts"
import type { Pixels } from "./tiles.ts"
import type { Discovery } from "../layers.ts"
import { sense } from "../places.ts"

type Hover =
  | { point: Pixel; section: Segment; item?: never; stop?: never }
  | { point: Pixel; item: Discovery; section?: never; stop?: never }
  | { point: Pixel; stop: number; section?: never; item?: never }
type MapEvents = {
  ready: (hardware: boolean) => void
  change: (pose: Pose, localOnly: boolean, photo: boolean, edition?: string) => void
  pick: (selection?: Selection) => void
  discover: (item: Discovery) => void
  stop: (index: number) => void
  territory: (position?: Position) => void
  settle: (position?: Position) => void
  hover: (hover?: Hover) => void
  error: (message: string) => void
  interrupt: () => void
  /** Turning the globe is not smooth on this device. */
  slow: () => void
}
/** Longest pause between the two taps of a double tap, in milliseconds. */
const DOUBLE_TAP = 280
type Pointer = Pixel & {
  id: number
  started: number
  start: Pixel
  orbit: boolean
  moved: boolean
  touch: boolean
  /** Second touch of a double tap. Sliding it up and down zooms. */
  quick?: boolean
  /** What is left of a pinch. It neither picks a place nor nudges the map. */
  spent?: boolean
  /** This contact draws a line instead of moving the map. */
  pen?: boolean
  /** This contact only stopped a film. */
  stopped?: boolean
  /** This contact moves a point of a visitor's story. */
  grip?: boolean
}

/** Owns the animation clock, pointer gestures and the two synchronized canvases. */
export class Globe {
  readonly rig = new CameraRig()
  readonly hardware: boolean
  /** Global heights, once they have arrived. */
  readonly relief: Promise<Pixels | undefined>
  touring = false
  /** Something hides the map, so its clouds need not move. */
  covered = false
  /** Remembers between visits how many pixels this device can move. */
  pacer = new Pacer()
  expedition?: Expedition
  film?: Director
  private heading?: Pose
  private openingLink = false
  private pilot?: Pilot
  private signs?: Signs
  private tracer?: Tracer
  private unsubscribe?: () => void
  private lab?: Lab | Veil | Mosaic | March
  private machine?: Machine
  private forget?: () => void
  private quest?: Sketch
  private board?: Board
  // Apart from the others: a story is put away after the next thing has opened.
  private leaveBoard?: () => void
  private sky?: SkyClock
  private skyMoved = false
  /** Degrees the visitor has turned the globe under a sun that stays put. */
  private turned = 0
  private sunHour = initialLayers.hour
  private sunLon = NaN
  private readonly today = Date.now()
  private slowness = { frames: 0, time: 0, told: false }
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
  /** Milliseconds between the last picture and the frame after it. */
  private frameCost = 0
  private drawn = false
  private lastDraw = 0
  private lastPan = 0
  private clock = 0
  private dirty = true
  private resizePending = false
  private tilesChanged = false
  private linesDirty = true
  private lineRatio = 1
  private lineDetail = 1
  private ready = false
  private destroyed = false
  private pointers = new Map<number, Pointer>()
  private readonly trackpad = new Trackpad()
  private pair?: TouchPair
  private gesture?: { scale: number; rotation: number; anchor: Pixel }
  private velocity = { lon: 0, lat: 0, t: 0 }
  private observer: ResizeObserver
  private controller = new AbortController()
  private hover?: Segment
  private hotspot?: Discovery
  private stopIndex?: number
  private twoFingers?: { time: number; center: Pixel }
  private pinching = { factor: 0, turn: 0, t: 0, point: { x: 0, y: 0 } }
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
    const onTile = () => {
      this.tilesChanged = true
    }
    this.painter = gl ? new GlobeRenderer(canvas, gl, onTile) : new CanvasRenderer(canvas, onTile)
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
    node.addEventListener("lostpointercapture", this.cancel, { signal })
    node.addEventListener("pointerleave", this.hideHover, { signal })
    // Browsers may take a drag for a scroll when a page is busy, and cut it
    // short. Styles already ask them not to. This makes sure.
    node.addEventListener("touchmove", (e) => e.cancelable && e.preventDefault(), { passive: false, signal })
    node.addEventListener("wheel", this.wheel, { passive: false, signal })
    for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
      node.addEventListener(type, this.webkitGesture, { passive: false, signal })
    }
    window.addEventListener("blur", this.clearInput, { signal })
    node.addEventListener("auxclick", (e) => e.preventDefault(), { signal })
    node.addEventListener("contextmenu", (e) => e.preventDefault(), { signal })
    node.addEventListener("keydown", this.key, { signal })
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault()
        this.events.error(t("Se ha interrumpido la vista 3D.", "The 3D view was interrupted."))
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
    const { tiles } = this.painter
    this.openingLink = this.hardware && !!location.hash
    this.relief = tiles.load(this.openingLink).then(() => tiles.base?.height.data)
    this.relief.catch(() => {
      if (!this.destroyed)
        this.events.error(
          t("No se pudo cargar el relieve de la Tierra.", "The Earth’s relief could not be loaded."),
        )
    })
    this.frame = requestAnimationFrame(this.tick)
  }

  soundscape() {
    const { range, lat, lon, bearing } = this.rig.pose
    return {
      ...sense(this.rig.pose, this.ground),
      range,
      lat,
      lon,
      bearing,
      hour: solarHour(this.light().sun, lon),
      surface: this.painter.tiles.material(this.rig.pose),
      height: this.painter.tiles.elevation(this.rig.pose),
      moving: !!(
        this.pilot ||
        this.film?.playing ||
        this.expedition?.playing ||
        this.touring ||
        this.rig.flying
      ),
    }
  }

  /** The country and the border at the centre of the map, for those who
   * travel with the keyboard. */
  centre() {
    const { cx: x, cy: y } = this.rig.projection
    const border = this.style.enabled ? this.borders.near({ x, y }, 22)?.pair : undefined
    return { x, y, border, country: countryAt(this.areas, this.rig.pose) }
  }

  /** Hide every border and let the visitor draw one. */
  trace(tracer?: Tracer) {
    this.unsubscribe?.()
    this.sky = undefined
    this.tracer = tracer
    this.unsubscribe = tracer?.subscribe(() => {
      this.linesDirty = true
    })
    this.node.classList.toggle("tracing", !!tracer)
    this.hideHover()
    this.linesDirty = true
  }

  /** Colour the globe with a simulated world, or with borders that other
   * maps leave out, instead of today's countries. */
  simulate(lab?: Lab | Veil | Mosaic | March) {
    this.unsubscribe?.()
    this.sky = undefined
    this.lab = lab
    const stop = lab && [lab.subscribe(this.redraw), lab.watch(this.redraw)]
    this.unsubscribe = stop && (() => stop.forEach((f) => f()))
    this.hideHover()
    this.redraw()
  }

  /** Wear the territories that the time machine has open. */
  travel(machine?: Machine) {
    this.forget?.()
    this.machine = machine
    this.forget = machine?.onPaint(this.redraw)
    this.redraw()
  }
  private get past() {
    return this.style.overlay?.epoch ? this.machine?.veiled() : undefined
  }

  /** Replace every border with what the game wants to show. */
  play(quest?: Sketch) {
    if (!quest !== !this.quest) this.hideHover()
    this.quest = quest
    this.linesDirty = true
  }

  /** Put someone at the controls, or bring the camera back into orbit. */
  takeOff(pilot?: Pilot, places: Named[] = []) {
    const last = this.pilot
    this.pilot = pilot
    this.signs = pilot && new Signs(pilot, places)
    this.clearInput()
    this.hideHover()
    this.rig.seat = undefined
    if (pilot) {
      pilot.steady = this.rig.reducedMotion
      this.rig.move(pilot.approach())
    } else if (last?.seated) {
      this.rig.cancel()
      this.rig.follow(last.pose())
      this.lastMove = performance.now()
    }
    this.node.classList.toggle("piloting", !!pilot)
    this.redraw()
  }

  countryAt = (p: Position) => countryAt(this.areas, p)

  // The orbit first carries the camera to the start. Then the pilot sits.
  private fly3d(dt: number) {
    const { rig, pilot } = this
    if (!pilot || (!pilot.seated && rig.flying)) return
    if (!pilot.seated) {
      pilot.board(seatOf(rig.projection.eye, rig.pose, rig.projection.fov, this.layers.prominence))
      rig.seat = pilot.seat
    }
    pilot.portrait = rig.height > rig.width
    const moved = pilot.tick(dt)
    if (moved) rig.follow(pilot.pose())
    return moved
  }

  /** Put the marks of a visitor's story on the globe. */
  compose(board?: Board) {
    this.leaveBoard?.()
    this.board = board
    this.leaveBoard = board?.subscribe(() => {
      this.linesDirty = true
      this.node.classList.toggle("tracing", board.drawing || board.tapping)
    })
    if (!this.tracer) this.node.classList.remove("tracing")
    this.hideHover()
    this.linesDirty = true
  }

  /** Light the planet as it is at a real instant. */
  watchSky(sky?: SkyClock) {
    this.sky = sky
    this.unsubscribe?.()
    this.unsubscribe = sky?.subscribe(() => {
      this.linesDirty = true
    })
    this.turned = 0
    this.hideHover()
    this.redraw()
  }

  /** Bring the sun back to the hour chosen for the centre of the map. */
  relight() {
    // A flight brings it back little by little.
    if (this.rig.flying) return
    this.turned = 0
    this.sunLon = NaN
    this.redraw()
  }

  private get studio() {
    return !!(this.tracer || this.lab || this.quest || this.board || this.style.overlay?.epoch?.year)
  }

  // Up close, the solar hour belongs to the centre of the map. From orbit the
  // sun stays where it is, so that turning the globe leads to the night side.
  private light() {
    if (this.sky) return this.sky.heavens()
    const { lon, range } = this.rig.pose
    const free = this.studio ? 0 : smooth(9500, 12500, range)
    if (this.sunHour !== this.layers.hour) {
      this.sunHour = this.layers.hour
      this.turned = 0
    }
    const wanted = lon + 15 * (12 - this.layers.hour)
    if (free && !Number.isNaN(this.sunLon)) {
      const step = wrap(lon - this.sunLon)
      if (!this.rig.flying) this.turned = wrap(this.turned + step)
      else this.turned *= 0.93
    }
    this.sunLon = lon
    if (!free) this.turned = 0
    return atlasLight(wanted - this.turned * free, this.today)
  }

  // Count only frames in a row while the globe turns on a real graphics card.
  private judge(elapsed: number, turning: boolean) {
    const s = this.slowness
    if (!turning || s.told || this.painter.lowPower || this.layers.lite || elapsed > 400) {
      s.frames = s.time = 0
      return
    }
    s.frames++
    s.time += elapsed
    if (s.frames < 45) return
    if (s.time / s.frames > 42) {
      s.told = true
      this.events.slow()
    }
    s.frames = s.time = 0
  }

  get reach() {
    return this.areas
  }
  get loadingTerrain() {
    return this.hardware && this.painter.tiles.loadingTerrain
  }
  ground = (p: Position) => this.painter.tiles.elevation(p)

  private locate(point: Pixel) {
    const view = this.rig.projection
    return this.hardware && this.layers.relief
      ? view.pickTerrain(point, (p) => this.painter.tiles.displayedElevation(p))
      : view.pick(point)
  }

  /** Distance in pixels from the pointer to a place on the ground. */
  private away(point: Pixel, [lon, lat]: [number, number]) {
    const scale = this.hardware && this.layers.relief ? this.rig.projection.overlayScale : 0
    const km = scale ? this.painter.tiles.displayedElevation({ lon, lat }) * scale : 0
    const p = this.rig.projection.project(lon, lat, km)
    return p.visible ? Math.hypot(p.x - point.x, p.y - point.y) : Infinity
  }

  private pen(point: Pixel, first: boolean, touch: boolean) {
    const { tracer, board } = this
    const place = this.locate(point)
    if (board) {
      if (place && first) board.begin(place)
      else if (place) board.extend(place)
      return
    }
    if (!tracer?.drawing || !place) return
    if (first) {
      const [a, b] = tracer.ends
      if (tracer.untouched && this.away(point, b) < this.away(point, a)) tracer.startFrom(true)
      tracer.begin(place)
    } else tracer.extend(place)
    tracer.measure(this.ground(place))
    if (this.away(point, tracer.ends[1]) < (touch ? 24 : 15)) tracer.snap()
  }

  /** Both canvases as they are now. The WebGL buffer can only be read in
   * the same task that draws it. */
  picture() {
    const { rig, painter } = this
    const view = rig.projection
    painter.draw({
      view,
      layers: this.layers,
      time: this.clock,
      moving: false,
      refresh: true,
      allowDownload: false,
      world: this.lab,
      past: this.past,
      cast: this.cast(),
      heavens: this.light(),
      studio: this.studio,
    })
    const [map, lines] = this.node.querySelectorAll("canvas")
    const copy = document.createElement("canvas")
    copy.width = map.width
    copy.height = map.height
    const ctx = copy.getContext("2d")!
    ctx.drawImage(map, 0, 0)
    ctx.drawImage(lines, 0, 0, map.width, map.height)
    this.redraw()
    return { image: copy, ratio: map.width / view.width, view }
  }

  private redraw = () => {
    this.dirty = true
    this.linesDirty = true
  }
  private resize = () => {
    const w = this.node.clientWidth,
      h = this.node.clientHeight
    if (!w || !h) return
    this.rig.resize(w, h)
    this.heading = undefined
    this.resizePending = true
    this.redraw()
  }

  private resizeBuffers() {
    const { width: w, height: h } = this.rig
    const ratio = pixelDensity(w, h, window.devicePixelRatio, this.layers.ultra, this.layers.lite)
    this.lineRatio = Math.min(
      Math.max(1.5, ratio),
      Math.sqrt((this.layers.ultra ? 10000000 : 6400000) / (w * h)),
    )
    this.borders.resize(w, h, this.lineRatio)
    this.lineDetail = 1
    this.painter.resize(w, h, ratio)
    this.resizePending = false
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
    // On a software GPU, drawing every small batch can stall the very
    // decoders feeding the view. Show progress, but keep the input path
    // immediate and present the final frame as soon as the queue drains.
    // A machine that needs a second for each frame would do nothing else.
    // Leave it three times as long to decode as it spends on drawing.
    if (this.drawn) {
      this.frameCost = elapsed
      if (painter.lowPower) painter.tiles.patience = Math.min(8000, Math.max(1600, elapsed * 3))
    }
    this.drawn = false
    if (
      this.tilesChanged &&
      (!this.ready ||
        !painter.lowPower ||
        !painter.tiles.previewing ||
        now - this.lastDraw > Math.max(540, Math.min(6000, this.frameCost * 4)))
    ) {
      this.tilesChanged = false
      this.redraw()
    }
    const terrain = this.hardware && this.layers.relief
    if (this.dirty && rig.pose.range < 150) rig.refresh()
    rig.setTerrainElevation(terrain ? painter.tiles.elevation(rig.pose) : 0)
    const wasFlying = !!rig.flying
    const piloted = this.fly3d(dt)
    const motion = !this.pilot?.seated && rig.tick(now, dt)
    // A recording continues during the camera flight back to a film.
    const following =
      piloted || (this.expedition ? !wasFlying && this.expedition.tick(dt) : this.film?.tick(dt))
    const moved = motion || !!following
    // A very slow orbit for unattended stops. Tile loading still runs at
    // full detail. Respect reduced motion and skip software GPU drivers.
    if (
      this.touring &&
      !moved &&
      !rig.reducedMotion &&
      !painter.lowPower &&
      this.pacer.scale > 0.7 &&
      !this.pointers.size &&
      now - this.lastPan >= 33
    ) {
      rig.pose.bearing = wrap(rig.pose.bearing + Math.min(now - this.lastPan, 80) * 0.00044)
      rig.refresh()
      this.lastPan = now
      this.redraw()
    }
    if (moved) this.lastMove = now
    this.lab?.tick(Math.min(1000, elapsed))
    this.machine?.tick(Math.min(1000, elapsed))
    if (this.sky?.tick(Math.min(1000, elapsed))) this.skyMoved = true
    const turning = !!this.sky?.snapshot().playing
    // Time whole movements only. A frame without changes costs nothing.
    if (!painter.lowPower) {
      if (moved || turning || (this.pointers.size && this.dirty)) this.pacer.frame(elapsed)
      else if (!this.pointers.size) this.pacer.rest()
    }
    const strained = this.pacer.scale < 0.7
    if (this.skyMoved && (!painter.lowPower || now - this.lastDraw > 700)) {
      this.skyMoved = false
      this.redraw()
    }
    this.judge(elapsed, moved && rig.pose.range > 2500)
    const settling = this.lastMove !== 0 && !moved && !this.pointers.size && now - this.lastMove > 120
    if (settling) {
      this.lastMove = 0
      this.redraw()
    }
    // Without a graphics card one picture can take a second, and pictures one
    // after another leave no moment to attend to a button. Rest in between.
    if (
      painter.lowPower &&
      this.ready &&
      moved &&
      !this.pointers.size &&
      this.frameCost > 250 &&
      now - this.lastDraw < Math.min(3000, this.frameCost * 1.7)
    ) {
      this.redraw()
      return
    }
    const drifting = !this.covered && this.layers.motion && (this.layers.clouds || rig.pose.range < 2000)
    if (drifting) this.clock += elapsed
    const interval =
      painter.lowPower || strained ? (rig.pose.range < 2500 ? 1800 : 970) : rig.pose.range < 2500 ? 130 : 260
    // Software rasterizers can take longer to draw one cloud frame than
    // the entire weather interval. Leave time for input and tile decodes.
    const weatherDelay = painter.lowPower ? Math.max(interval, this.frameCost * 3) : interval
    const drawWeather = drifting && this.hardware && now - this.lastDraw > weatherDelay
    const view = rig.projection
    const updated = this.dirty
    const detail = this.lastMove || rig.flying || turning ? this.pacer.scale : 1
    // The picture that stays on the screen is always the sharp one.
    if (detail !== this.lineDetail) this.dirty = true
    if (this.dirty || moved || drawWeather) {
      this.lastDraw = now
      this.drawn = true
      this.prepare()
      // Resizing clears both canvases. Keep the previous frame until we can replace it.
      if (this.resizePending) this.resizeBuffers()
      painter.draw({
        view,
        layers: this.layers,
        time: this.clock,
        moving: !!(this.lastMove || rig.flying) && (painter.lowPower || !rig.reducedMotion || !!following),
        detail,
        refresh: this.dirty || moved,
        allowDownload:
          (rig.readyForTiles(now) || !!following) &&
          (!rig.flying || this.hardware) &&
          ((!this.pointers.size && !this.gesture) || !!this.pilot),
        world: this.lab,
        past: this.past,
        cast: this.cast(),
        heavens: this.light(),
        studio: this.studio,
      })
      this.dirty = false
      if (!this.ready) {
        this.ready = true
        this.events.ready(this.hardware)
      }
    }
    // The real line is unrolled over a couple of seconds after comparing.
    const reveal = this.tracer?.progress(now) ?? 0
    if (detail !== this.lineDetail) {
      this.lineDetail = detail
      this.borders.resize(
        rig.width,
        rig.height,
        Math.max(Math.min(this.lineRatio, 1.5), this.lineRatio * detail),
      )
      this.linesDirty = true
    }
    const appearing = !!this.board && this.board.progress(now) < 1
    if (this.pilot?.seated) {
      if (this.linesDirty || moved) this.borders.sign(this.signs!, view, this.pilot, this.ground)
      this.linesDirty = false
    } else if (this.linesDirty || this.film?.playing || moved || appearing || (reveal > 0 && reveal < 1)) {
      this.borders.draw(this.atlas, this.areas, view, painter.tiles, {
        ...this.style,
        hover: this.hover,
        cursor: this.expedition?.course.at(this.expedition.distance),
        hotspot: this.hotspot,
        relief: terrain,
        tracer: this.tracer,
        world: this.lab,
        readingArea: rig.sheet ? rig.readingArea : undefined,
        machine: this.machine,
        quest: this.quest,
        film: this.film?.scenery(),
        sky: this.sky,
      })
      if (this.board) this.borders.sketch(view, painter.tiles, terrain, this.board)
      this.linesDirty = appearing || (reveal > 0 && reveal < 1)
    }
    if (
      (now - this.lastReport > 70 && (moved || now - this.lastMove < 180)) ||
      !this.lastReport ||
      settling ||
      updated
    ) {
      this.events.change(
        { ...rig.pose },
        painter.tiles.localOnly,
        painter.tiles.showingOptical,
        painter.tiles.summit?.place.scenes[0].split("_")[2].slice(0, 4),
      )
      this.lastReport = now
    }
  }

  private cast() {
    if (!this.pilot?.seated) return
    return {
      craft: this.pilot.craft(),
      borders: this.atlas?.sections ?? [],
      walls: this.style.enabled,
    }
  }

  private point(e: MouseEvent): Pixel {
    const box = this.node.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  private hideHover = () => {
    if (!this.hover && !this.hotspot && this.stopIndex === undefined) return
    this.stopIndex = undefined
    this.hotspot = undefined
    this.hover = undefined
    this.node.classList.remove("on-border")
    this.linesDirty = true
    this.events.hover()
  }

  /** A known landing takes precedence over the next stop of a film. */
  private prepare() {
    const { tiles } = this.painter
    const flight = this.rig.flying
    // On a direct link to a valley, keep orbital maps off the connection.
    // Night lights are the first global layer to come back, at 260 km.
    const target = flight?.to ?? this.rig.pose
    if (!this.openingLink && (target.range > 250 || Math.abs(target.lat) > 80)) tiles.prepareOrbit()
    const next = flight ? { pose: flight.to, urgent: true } : this.film?.next()
    if (!next || !this.hardware) {
      tiles.ahead = undefined
      this.heading = undefined
      return
    }
    if (this.heading !== next.pose) {
      this.heading = next.pose
      const view = this.rig.destination(next.pose, this.layers.relief ? tiles.elevation(next.pose) : 0)
      tiles.ahead = { cells: visibleCells(view, false, this.layers.ultra), view, urgent: next.urgent }
    }
    tiles.ahead!.urgent = next.urgent
    tiles.ahead!.landing = !!flight
  }

  private down = (e: PointerEvent) => {
    if (e.button < 0 || e.button > 2) return
    if (e.button === 1) e.preventDefault()
    if (this.pilot) return this.grip(e)
    const stopped = this.film?.playing
    this.expedition?.interrupt()
    this.film?.interrupt()
    this.events.interrupt()
    this.hideHover()
    this.rig.cancel()
    const orbit = e.button !== 0 || e.shiftKey || e.ctrlKey
    const pen = !!(this.tracer?.drawing || this.board?.drawing) && !orbit && !this.pointers.size
    this.velocity = { lon: 0, lat: 0, t: performance.now() }
    const pt = this.point(e)
    const grip = !orbit && !this.pointers.size && !!this.board?.grip(pt, e.pointerType === "touch" ? 9 : 0)
    const touch = e.pointerType === "touch"
    const quick =
      touch &&
      !pen &&
      !grip &&
      !this.pointers.size &&
      !!this.lastTap &&
      e.timeStamp - this.lastTap.time < DOUBLE_TAP &&
      Math.hypot(pt.x - this.lastTap.point.x, pt.y - this.lastTap.point.y) < 40
    if (quick) clearTimeout(this.pickTimeout)
    this.node.setPointerCapture(e.pointerId)
    this.node.classList.add("dragging")
    this.pointers.set(e.pointerId, {
      ...pt,
      id: e.pointerId,
      start: pt,
      started: e.timeStamp,
      orbit,
      pen,
      stopped,
      grip,
      quick,
      touch,
      moved: false,
    })
    if (this.pointers.size > 1) {
      const [a, b] = this.pointers.values()
      // Two quick fingers that touch and leave step back from the map.
      this.twoFingers =
        this.pointers.size === 2 && a.touch && !a.moved && b.started - a.started < 200
          ? { time: e.timeStamp, center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
          : undefined
      this.pinching.t = 0
      this.gesture = undefined
      this.stopTap()
      for (const p of this.pointers.values()) {
        // A second finger means a pinch. Take back the mark of the first.
        if (p.pen && p.moved) this.tracer?.undo()
        if (p.pen || p.grip) this.board?.abort()
        p.pen = p.grip = false
        p.moved = true
      }
      this.startPair()
    }
  }

  // One finger or the main button is the stick. Any other turns the head.
  private grip(e: PointerEvent) {
    if (!this.pilot?.seated) return
    const pt = this.point(e)
    this.node.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, {
      ...pt,
      id: e.pointerId,
      start: pt,
      started: e.timeStamp,
      orbit: e.button !== 0 || e.shiftKey || e.ctrlKey || this.pointers.size > 0,
      touch: e.pointerType === "touch",
      moved: false,
    })
  }
  private steer(p: Pointer, point: Pixel) {
    const { pilot } = this
    if (p.orbit) pilot?.glance((point.x - p.x) * 0.3, (p.y - point.y) * 0.22)
    else {
      const reach = Math.min(170, this.rig.width * 0.22)
      const axis = (d: number) => (Math.sign(d) * Math.max(0, Math.abs(d) - 5)) / reach
      pilot?.steer("pointer", axis(point.x - p.start.x), axis(p.start.y - point.y))
    }
    Object.assign(p, point)
  }

  private startPair() {
    const [a, b] = this.pointers.values()
    this.pair = this.pointers.size === 2 ? new TouchPair(a, b) : undefined
  }

  private clearInput = () => {
    this.pilot?.release()
    this.stopTap()
    this.gesture = this.pair = undefined
    this.twoFingers = undefined
    this.pointers.clear()
    this.node.classList.remove("dragging")
  }

  private stopTap() {
    clearTimeout(this.pickTimeout)
    this.lastTap = undefined
  }

  private move = (e: PointerEvent) => {
    const point = this.point(e)
    const original = this.pointers.get(e.pointerId)
    if (this.pilot) return original && this.steer(original, point)
    if (!original) {
      if (this.pointers.size || e.pointerType === "touch" || this.rig.flying || this.expedition) return
      if (this.lab || this.quest || this.sky || this.film?.playing) return
      if (this.board) {
        this.node.classList.toggle("on-border", this.board.editing && !!this.board.near(point))
        return
      }
      if (this.tracer) {
        const place = this.tracer.drawing ? this.locate(point) : undefined
        if (place) this.tracer.measure(this.ground(place))
        return
      }
      const stop = this.borders.overlays.nearStop(point, 5)
      if (stop !== undefined) {
        this.stopIndex = stop
        this.node.classList.add("on-border")
        this.events.hover({ point, stop })
        return
      }
      if (this.stopIndex !== undefined) this.hideHover()
      const item = this.borders.overlays.near(point, 5)
      if (item) {
        if (item !== this.hotspot) {
          this.hotspot = item
          this.hover = undefined
          this.linesDirty = true
          this.node.classList.add("on-border")
        }
        this.events.hover({ point, item })
        return
      }
      if (this.hotspot) this.hideHover()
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
    if (original.spent) {
      if (Math.hypot(point.x - original.start.x, point.y - original.start.y) < 14) return
      original.spent = false
      original.moved = true
      Object.assign(original, point)
      return
    }
    if (!original.moved) this.stopTap()
    if (original.quick) {
      original.moved = true
      this.rig.pinch(Math.exp(clamp((original.y - point.y) * 0.0085, -2, 2)), original.start, 0)
      Object.assign(original, point)
      this.lastMove = performance.now()
      this.redraw()
      return
    }
    if (original.pen) {
      if (!original.moved) this.pen(original.start, true, original.touch)
      original.moved = true
      if (Math.hypot(point.x - original.x, point.y - original.y) < 3) return
      Object.assign(original, point)
      this.pen(point, false, original.touch)
      return
    }
    original.moved = true
    if (original.grip) {
      const place = this.locate(point)
      if (place) this.board?.drag(place)
      return
    }
    const { rig } = this
    const dx = point.x - original.x,
      dy = point.y - original.y
    if (this.pointers.size > 1) {
      Object.assign(original, point)
      const [a, b] = this.pointers.values()
      const change = this.pair?.update(a, b)
      if (!change) return
      this.twoFingers = undefined
      if (change.tilt === undefined) this.trackPinch(change.factor, change.rotation, change.to)
      if (change.tilt !== undefined) rig.turnBy(0, change.tilt)
      else rig.pinch(change.factor, change.to, change.rotation, change.from)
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
    const ended = this.pointers.get(e.pointerId)
    if (!ended) return
    this.pointers.delete(e.pointerId)
    if (this.pilot) {
      if (ended.orbit) this.pilot.settle()
      else this.pilot.steer("pointer", 0, 0)
      return
    }
    if (this.pointers.size === 1 && this.pair) {
      this.glidePinch()
      // Fingers never leave at once. Ignore the last one until it moves away.
      for (const p of this.pointers.values()) {
        p.start = { x: p.x, y: p.y }
        p.moved = false
        p.spent = p.touch
      }
    }
    if (ended.pen) this.board?.end()
    if (ended.grip) this.board?.drop()
    this.startPair()
    if (!this.pointers.size) this.node.classList.remove("dragging")
    this.lastMove = performance.now()
    this.redraw()
  }

  private up = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId)
    if (!p) return
    this.cancel(e)
    const now = performance.now()
    if (this.pilot || this.pointers.size || p.orbit || (p.stopped && !p.moved)) return
    const two = this.twoFingers
    this.twoFingers = undefined
    if (two && e.timeStamp - two.time < 320) return this.zoom(1 / 0.43, two.center)
    if (p.spent || (p.quick && p.moved)) return
    if (this.board && !p.moved) {
      const at = this.point(e)
      const touched = this.board.near(at, p.touch ? 9 : 0)
      if (this.board.tapping) {
        const place = this.locate(at)
        if (place) this.board.tap(place, touched)
        return
      }
      if (touched && this.board.editing && !p.pen) {
        this.board.pick(touched.id)
        return
      }
    }
    if (p.pen) {
      if (this.board) return
      if (!p.moved) this.pen(p, true, p.touch)
      return
    }
    if (p.moved) {
      const v = this.velocity
      if (now - v.t < 70) this.rig.inertia(v.lon, v.lat)
      return
    }
    const point = this.point(e)
    if (
      this.lastTap &&
      e.timeStamp - this.lastTap.time < DOUBLE_TAP &&
      Math.hypot(point.x - this.lastTap.point.x, point.y - this.lastTap.point.y) < 20
    ) {
      clearTimeout(this.pickTimeout)
      this.lastTap = undefined
      this.zoom(0.43, point)
      return
    }
    // The contact's own time: a slow frame delivers events late.
    this.lastTap = { point, time: e.timeStamp }
    clearTimeout(this.pickTimeout)
    // After a slow frame this timer can run before a second tap that already
    // happened. Going round once more lets the waiting touch arrive first.
    this.pickTimeout = setTimeout(() => {
      this.pickTimeout = setTimeout(() => this.choose(point, p.touch ? 10 : 5))
    }, DOUBLE_TAP)
  }

  /** What there is at a point of the screen: a mark, a line or a country. */
  private choose(point: Pixel, reach: number) {
    if (this.expedition || this.tracer) return
    if (this.board) {
      this.board.pick()
      return
    }
    if (this.lab || this.quest || this.sky) {
      const story = this.lab instanceof Veil ? this.lab.near(point, reach - 2) : undefined
      if (story !== undefined) {
        this.events.stop(story)
        return
      }
      this.events.settle(this.locate(point) ?? undefined)
      return
    }
    const stop = this.borders.overlays.nearStop(point, reach)
    if (stop !== undefined) {
      this.events.stop(stop)
      return
    }
    const discovery = this.borders.overlays.near(point, reach)
    if (discovery) {
      this.events.discover(discovery)
      return
    }
    if (!this.style.enabled && !this.style.overlay?.epoch?.year) {
      this.events.pick()
      return
    }
    const hit = this.borders.near(point, reach)
    if (hit) {
      this.events.pick({
        kind: "border",
        id: hit.pair,
        section: this.style.byOrigin ? undefined : hit.index,
      })
      return
    }
    const place = this.locate(point)
    const extra = this.style.overlay
    if (extra?.epoch?.year) {
      this.events.territory(place ?? undefined)
      return
    }
    const country = place && countryAt(this.areas, place)
    this.events.pick(country ? { kind: "country", id: country } : undefined)
  }

  private trackPinch(factor: number, rotation: number, point: Pixel) {
    const p = this.pinching
    const now = performance.now()
    if (!p.t) p.factor = p.turn = 0
    const dt = clamp(now - p.t, 4, 90)
    p.factor = p.factor * 0.6 + (Math.log(factor) / dt) * 0.4
    p.turn = p.turn * 0.6 + (rotation / dt) * 0.4
    p.point = point
    p.t = now
  }

  /** A pinch released on the move slows down instead of stopping dead. */
  private glidePinch() {
    const { factor, turn, t, point } = this.pinching
    this.pinching.t = 0
    if (this.rig.reducedMotion || performance.now() - t > 70) return
    if (Math.abs(factor) > 0.0004) this.rig.zoomBy(Math.exp(clamp(factor * 150, -0.9, 0.9)), point)
    if (Math.abs(turn) > 0.03) this.rig.turnBy(clamp(-turn * 110, -45, 45), 0)
  }

  private wheel = (e: WheelEvent) => {
    e.preventDefault()
    if (this.pilot) return this.pilot.accelerate(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0016))
    if (this.gesture || this.pointers.size) return
    const action = this.trackpad.read(e, this.rig.height)
    if (!action) return
    if ("zoom" in action) this.zoom(action.zoom, this.point(e))
    else this.turn(action.turn, action.tilt)
  }

  // Safari reports a trackpad twist and pinch as one cumulative gesture.
  // Touchscreen contacts are handled above and must not be applied twice.
  private webkitGesture = (event: Event) => {
    event.preventDefault()
    if (this.pilot) return
    if (event.type === "gestureend" || this.pointers.size) {
      this.gesture = undefined
      this.redraw()
      return
    }
    const e = event as MouseEvent & { scale: number; rotation: number }
    const scale = Number.isFinite(e.scale) && e.scale > 0 ? e.scale : 1
    const rotation = Number.isFinite(e.rotation) ? e.rotation : 0
    if (event.type === "gesturestart") {
      this.manual()
      this.rig.cancel()
      const { cx, cy } = this.rig.projection
      const anchor = e.clientX || e.clientY ? this.point(e) : { x: cx, y: cy }
      this.gesture = { scale, rotation, anchor }
    } else if (this.gesture) {
      const last = this.gesture
      this.rig.pinch(last.scale / scale, last.anchor, wrap(rotation - last.rotation))
      this.gesture = { scale, rotation, anchor: last.anchor }
      this.lastMove = performance.now()
      this.redraw()
    }
  }

  private key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || this.pilot) return
    const distance = Math.min(this.rig.width, this.rig.height) * 0.14
    const direction: Record<string, [number, number]> = {
      ArrowLeft: [1, 0],
      ArrowRight: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }
    if (e.key === "Enter" && (this.lab || this.quest || this.sky)) {
      e.preventDefault()
      this.events.settle(this.rig.pose)
      return
    }
    if (e.key === "Enter" && this.board?.tapping) {
      e.preventDefault()
      this.board.tap(this.rig.pose, this.board.near({ x: this.rig.projection.cx, y: this.rig.projection.cy }))
      return
    }
    if (e.key === "Enter" && !this.tracer && !this.expedition) {
      e.preventDefault()
      const { cx: x, cy: y } = this.rig.projection
      this.choose({ x, y }, 22)
      return
    }
    if (e.key === "Enter" && this.tracer?.drawing) {
      e.preventDefault()
      const { cx: x, cy: y } = this.rig.projection
      this.pen({ x, y }, true, true)
      return
    }
    if (direction[e.key]) {
      e.preventDefault()
      this.manual()
      const [x, y] = direction[e.key]
      if (e.shiftKey) this.rig.turnBy(-x * 15, y * 10)
      else this.rig.drag(x * distance, y * distance)
      this.redraw()
    }
  }

  private manual() {
    this.stopTap()
    this.hideHover()
    this.expedition?.interrupt()
    this.film?.interrupt()
    this.events.interrupt()
  }

  turn(bearing: number, tilt: number) {
    if (this.pilot) return
    this.manual()
    this.rig.turnBy(bearing, tilt)
  }

  orient(tilt: number, bearing: number) {
    if (this.pilot) return
    this.manual()
    this.rig.orient(tilt, bearing)
  }

  zoom(factor: number, point?: Pixel) {
    if (this.pilot) return
    this.manual()
    this.rig.zoomBy(factor, point)
  }

  fly(place: Place, tilt?: number, bearing?: number) {
    this.hideHover()
    this.rig.fly(place, tilt, bearing)
  }

  linkOpened() {
    this.openingLink = false
    this.redraw()
  }

  setAtlas(atlas: Atlas, areas: Areas) {
    this.areas = areas
    this.atlas = atlas
    this.linesDirty = true
  }

  styleMap(style: BorderStyle, layers: Layers, sheet: boolean, spin: boolean) {
    this.style = style
    const resize = layers.ultra !== this.layers.ultra || layers.lite !== this.layers.lite
    if (
      this.rig.sheet !== sheet ||
      this.layers.prominence !== layers.prominence ||
      this.layers.relief !== layers.relief
    )
      this.heading = undefined
    if (this.layers !== layers || this.rig.sheet !== sheet) this.dirty = true
    this.layers = layers
    this.rig.projection.prominence = layers.prominence
    if (resize) this.resize()
    this.rig.autoSpin = spin
    this.rig.sheet = sheet
    this.hideHover()
    // Picking a marker, filtering borders and comparing epochs only change
    // the overlay. Camera easing schedules terrain frames on its own.
    this.linesDirty = true
  }

  destroy() {
    this.destroyed = true
    this.unsubscribe?.()
    this.forget?.()
    cancelAnimationFrame(this.frame)
    clearTimeout(this.pickTimeout)
    this.controller.abort()
    this.observer.disconnect()
    this.painter.destroy()
  }
}
