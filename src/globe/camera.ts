import { same, t } from "../i18n.ts"
import { HOME, R, RAD, angular, arc, clamp, geographic, mix, smooth, unit, wrap } from "../geo.ts"
import type { Place, Position, Vector } from "../geo.ts"

export type Pose = Position & { range: number; bearing: number; tilt: number }
export type Pixel = { x: number; y: number }
// The remaining viewport can change while a story is open, e.g. when
// the reader is folded or a mobile timeline gains a second row.
export type Viewport = Pixel & { width: number; height: number }
/** Where the pilot's eyes are. Altitude is in kilometres above the sea. */
export type Seat = Position & { altitude: number; bearing: number; pitch: number; roll: number; fov: number }
export type ScreenPoint = Pixel & { visible: boolean; facing: number }
export const MIN_RANGE = 10
export const MAX_TILT = 81
export const FOV = 30
/** Reach of a pilot's view for detail, shadows and haze, in kilometres. */
export const REACH = 14
export const defaultTilt = (range: number) =>
  18 * (1 - smooth(15, 1400, range)) + 29 * (1 - smooth(4200, 8500, range))

export const reliefLevels = [
  { name: t("Real", "True"), value: 0 },
  { name: same("Atlas"), value: 1 },
  { name: t("Intenso", "Dramatic"), value: 1.4 },
] as const
// At continental scales a 3 km peak covers less than one pixel in profile.
// Gradually enlarge the vertical axis, then ease back towards a round globe
// in orbit. Raw DEM samples, elevations and contour intervals stay in km.
export function reliefScale(range: number, prominence = 1) {
  const rise =
    0.15 +
    1.55 * smooth(50, 480, range) +
    4.1 * smooth(340, 1250, range) +
    19.2 * smooth(950, 5000, range) +
    3 * smooth(5000, 9000, range)
  return 1 + prominence * (rise - 21.5 * smooth(9100, 22000, range))
}

export const panoramas = [
  { id: "europa", name: t("Europa", "Europe"), lat: 47.15, lon: 9.42, range: 4560, tilt: 41, bearing: 3 },
  {
    id: "andes",
    name: t("Los Andes", "The Andes"),
    lat: -19.3,
    lon: -70.75,
    range: 3190,
    tilt: 41,
    bearing: 40,
  },
  {
    id: "himalaya",
    name: t("El Himalaya", "The Himalayas"),
    lat: 29.45,
    lon: 86.22,
    range: 2190,
    tilt: 42,
    bearing: -7,
  },
] as const
export type Panorama = (typeof panoramas)[number]

export function panoramaPose(place: Panorama, aspect: number): Pose {
  const { lat, lon, range, tilt, bearing } = place
  // Keep the horizon out of the corners of landscape displays.
  const wide = clamp(aspect - 1.46, 0, 1.25)
  return { lat, lon, range: range * (1 - 0.18 * wide), tilt: tilt - 9 * wide, bearing }
}

export class Projection {
  eye: Vector = [0, 0, 0]
  back: Vector = [0, 0, 1]
  up: Vector = [0, 1, 0]
  right: Vector = [1, 0, 0]
  normal: Vector = [0, 0, 1]
  height = 1
  width = 1
  cx = 0
  cy = 0
  focal = 1
  lens = 1
  private planeScale = 1
  get opticalFocal() {
    return this.focal * this.lens
  }
  range = 0
  prominence = 1
  fov = FOV
  /** The view is from a seat in the air, not from an orbit around a target. */
  seated = false
  get verticalScale() {
    return reliefScale(this.range, this.prominence)
  }
  get overlayScale() {
    return this.verticalScale * (1 - smooth(11200, 18500, this.range))
  }
  targetZ = 0
  origin: Position = HOME

  update(pose: Pose, width: number, height: number, dx: number, dy: number, elevation: number) {
    const { lon, lat, bearing, tilt, range } = pose
    this.origin = { lon, lat }
    this.seated = false
    this.fov = FOV
    this.width = width
    this.height = height
    this.cx = width / 2 + dx
    this.cy = height / 2 + dy
    this.focal = height / 2 / Math.tan((FOV * RAD) / 2)
    // A longer lens when looking obliquely across a continent preserves the
    // silhouettes of distant ranges. Pull back by exactly the same factor
    // to keep zoom, panning and the scale at the focal point unchanged.
    this.lens = 1 + 1.75 * smooth(1600, 4450, range) * (1 - smooth(5500, 11000, range)) * smooth(8, 44, tilt)
    this.planeScale = Math.hypot(
      this.opticalFocal,
      Math.max(this.cx, width - this.cx, this.cy, height - this.cy),
    )
    this.targetZ = elevation
    this.range = range
    const u = (this.normal = unit(lon, lat))
    const east = unit(lon + 90, 0),
      north = unit(lon, lat + 90)
    const b = bearing * RAD,
      a = tilt * RAD
    for (let i = 0; i < 3; i++) {
      const along = north[i] * Math.cos(b) + east[i] * Math.sin(b)
      this.right[i] = east[i] * Math.cos(b) - north[i] * Math.sin(b)
      this.up[i] = along * Math.cos(a) + u[i] * Math.sin(a)
      this.back[i] = u[i] * Math.cos(a) - along * Math.sin(a)
      this.eye[i] = u[i] * (R + elevation) + this.back[i] * range * this.lens
    }
  }

  // Level of detail, shadows and haze are all tuned by the distance to a
  // target. A pilot has none, so place it at a fixed reach straight ahead.
  sit(seat: Seat, width: number, height: number) {
    const { lon, lat, bearing, pitch, roll, fov } = seat
    this.seated = true
    this.fov = fov
    this.lens = 1
    this.range = REACH
    this.targetZ = 0
    this.width = width
    this.height = height
    this.cx = width / 2
    this.cy = height / 2
    this.focal = height / 2 / Math.tan((fov * RAD) / 2)
    this.planeScale = Math.hypot(this.focal, this.cx, this.cy)
    const u = unit(lon, lat)
    const east = unit(lon + 90, 0),
      north = unit(lon, lat + 90)
    const b = bearing * RAD,
      a = pitch * RAD,
      c = roll * RAD
    const r = R + seat.altitude * this.verticalScale
    for (let i = 0; i < 3; i++) {
      const along = north[i] * Math.cos(b) + east[i] * Math.sin(b)
      const side = east[i] * Math.cos(b) - north[i] * Math.sin(b)
      const over = u[i] * Math.cos(a) - along * Math.sin(a)
      this.back[i] = -along * Math.cos(a) - u[i] * Math.sin(a)
      this.right[i] = side * Math.cos(c) - over * Math.sin(c)
      this.up[i] = over * Math.cos(c) + side * Math.sin(c)
      this.eye[i] = u[i] * r
    }
    const ahead = (REACH * 0.55) / R
    const [x, y, z] = u.map((v, i) => {
      const along = north[i] * Math.cos(b) + east[i] * Math.sin(b)
      return v * Math.cos(ahead) + along * Math.sin(ahead)
    })
    this.origin = geographic(x, y, z)
    this.normal = [x, y, z]
  }

  project(lon: number, lat: number, km = 0): ScreenPoint {
    const p = unit(lon, lat)
    return this.projectUnit(p[0], p[1], p[2], km)
  }

  // Test a bounding sphere against the offset camera's four side planes.
  // Coordinates are kilometres from the planet's centre. Retain every
  // sphere that intersects the view, including one straddling the eye.
  visibleDepth(x: number, y: number, z: number, radius: number) {
    const { eye, back, right, up, opticalFocal: f, cx, cy, width, height } = this
    const dx = eye[0] - x,
      dy = eye[1] - y,
      dz = eye[2] - z
    const depth = back[0] * dx + back[1] * dy + back[2] * dz
    if (depth + radius < 0) return
    const padding = this.planeScale * radius
    const u = (right[0] * dx + right[1] * dy + right[2] * dz) * f
    const v = (up[0] * dx + up[1] * dy + up[2] * dz) * f
    if (
      u > cx * depth + padding ||
      -u > (width - cx) * depth + padding ||
      v > (height - cy) * depth + padding ||
      -v > cy * depth + padding
    )
      return
    return depth
  }

  projectUnit(a: number, b: number, c: number, km = 0): ScreenPoint {
    const { eye, back, right, up } = this
    const r = R + km
    const x = eye[0] - r * a,
      y = eye[1] - r * b,
      z = eye[2] - r * c
    const depth = back[0] * x + back[1] * y + back[2] * z
    const facing = (a * x + b * y + c * z) / Math.hypot(x, y, z)
    const k = this.opticalFocal / depth
    return {
      visible: depth > 0 && facing > 0,
      facing,
      x: this.cx - k * (right[0] * x + right[1] * y + right[2] * z),
      y: this.cy + k * (up[0] * x + up[1] * y + up[2] * z),
    }
  }

  private ray({ x, y }: Pixel) {
    const u = (x - this.cx) / this.opticalFocal,
      v = (this.cy - y) / this.opticalFocal
    const { eye, right, up, back } = this
    const a = right[0] * u + up[0] * v - back[0],
      b = right[1] * u + up[1] * v - back[1],
      c = right[2] * u + up[2] * v - back[2]
    const len = a * a + b * b + c * c
    const dot = -(a * eye[0] + b * eye[1] + c * eye[2])
    const r2 = eye[0] ** 2 + eye[1] ** 2 + eye[2] ** 2
    const hit = (km: number) => dot * dot - len * (r2 - (R + km) ** 2)
    const at = (k: number) => geographic(eye[0] + k * a, eye[1] + k * b, eye[2] + k * c)
    return { dot, len, r2, hit, at }
  }

  pick(pixel: Pixel, km = this.targetZ): Position | null {
    const { dot, len, hit, at } = this.ray(pixel)
    const det = hit(km)
    return det < 0 || dot <= 0 ? null : at((dot - Math.sqrt(det)) / len)
  }

  // The planet projects to a convex disc. If all corners hit an inner
  // sphere (allowing for mesh chords), no atmosphere can show behind it.
  get seesSky() {
    for (const x of [0, this.width]) {
      for (const y of [0, this.height]) {
        const { dot, hit } = this.ray({ x, y })
        if (dot <= 0 || hit(-8) <= 0) return true
      }
    }
    return false
  }

  // A vertical fixed-point search can jump from one side of an exaggerated
  // ridge to the other. March *towards* the globe, and refine only the first
  // visible crossing. The ray can hit a summit even when it misses sea level.
  pickTerrain(pixel: Pixel, height: (p: Position) => number) {
    const scale = this.overlayScale
    if (!scale) return this.pick(pixel, 0)
    const { dot, len, r2, hit, at } = this.ray(pixel)
    const peak = hit(9 * scale)
    if (peak < 0 || dot <= 0) return null
    const start = Math.max(0, (dot - Math.sqrt(peak)) / len)
    const end = (dot - Math.sqrt(Math.max(0, hit(0)))) / len
    const steps = clamp(Math.ceil(((end - start) * this.focal) / this.range), 16, 192)
    const inside = (k: number) => Math.sqrt(r2 + k * (k * len - 2 * dot)) - R <= height(at(k)) * scale + 1e-7
    let left = start
    for (let i = 1; i <= steps; i++) {
      let right = mix(start, end, i / steps)
      if (inside(right)) {
        for (let j = 0; j < 10; j++) {
          const middle = (left + right) / 2
          if (inside(middle)) right = middle
          else left = middle
        }
        return at(right)
      }
      left = right
    }
    return null
  }
}

const phone = (width: number, height: number) => width < 730 && (width <= height || height > 500)

export function homeRange(width: number, height: number) {
  const focal = height / 2 / Math.tan((FOV * RAD) / 2)
  const topBottom = height <= 500 && width > height ? 119 : height <= 780 ? 158 : 188
  const diameter = Math.min(
    height * 0.805,
    Math.max(height * 0.54, height - topBottom),
    width * (width < 730 ? 0.915 : 0.816),
    phone(width, height) ? Math.max(height * 0.39, height - 328) : height,
  )
  return R * (Math.hypot(1, (2 * focal) / diameter) - 1)
}

export type Flight = { from: Pose; to: Pose; start: number; duration: number; lift: number }

export class CameraRig {
  readonly projection = new Projection()
  pose: Pose = { ...HOME, range: 0, bearing: 0, tilt: 0 }
  width = 1
  height = 1
  home = 1
  far = 1
  reducedMotion = false
  autoSpin = false
  sheet = false
  /** The sheet of a phone is folded to a strip and leaves the map free. */
  peeking = false
  readingArea?: Viewport
  /** While someone is at the controls, this places the camera. */
  seat?: () => Seat
  sampleGround?: (p: Position) => number
  /** How far the camera may go from a place while somebody looks for it. */
  leash?: Position & { km: number; range: number }
  flying?: Flight
  private anchored?: Pixel
  private zoomTarget = 0
  private offset = { x: 0, y: 0 }
  private altitude = 0
  private velocity = { lon: 0, lat: 0 }
  private tiltLock = false
  private turn = 0
  private pitch = 0
  private lastControl = -Infinity
  private held?: { step: (seconds: number) => void; last: number }
  private destinationHeight = 0

  private get bottomSheet() {
    return phone(this.width, this.height)
  }

  // Keep the focus in the unobstructed map between the sheet and the
  // camera controls. The desktop sheet is 264–284 px wide.
  private get sideInset() {
    return this.height <= 500 && this.width > this.height
      ? Math.min(256, this.width * 0.39)
      : clamp(this.width * 0.22, 264, 284)
  }

  resize(w: number, h: number) {
    const home = homeRange(w, h)
    if (!this.pose.range && phone(w, h)) this.offset.y = -33
    const wasHome = !this.pose.range || Math.abs(this.home - this.pose.range) < 2
    this.width = w
    this.height = h
    this.home = home
    this.far = home * 1.48
    if (wasHome) this.pose.range = home
    this.pose.range = this.zoomTarget = clamp(this.pose.range, MIN_RANGE, this.far)
    this.refresh()
  }

  private restrain({ lon, lat, km, range }: Position & { km: number; range: number }) {
    const { pose } = this
    pose.range = Math.min(pose.range, range)
    this.zoomTarget = Math.min(this.zoomTarget, range)
    const away = angular(pose, { lon, lat }) * R
    if (away > km) Object.assign(pose, arc({ lon, lat }, pose, km / away))
  }

  refresh() {
    if (this.seat) {
      this.projection.sit(this.seat(), this.width, this.height)
      return
    }
    if (this.leash && !this.flying) this.restrain(this.leash)
    const effective = { ...this.pose }
    const update = () =>
      this.projection.update(effective, this.width, this.height, this.offset.x, this.offset.y, this.altitude)
    update()
    // On a low pass the camera can be over a much higher ridge than
    // the object of interest. Lift it along its orbit, keeping the focus.
    if (this.sampleGround && this.pose.range < 150 && this.pose.tilt > 20) {
      for (let i = 0; i < 3; i++) {
        const eye = this.projection.eye
        const ground = this.sampleGround(geographic(...eye))
        const clearance = Math.hypot(...eye) - R - ground * this.projection.verticalScale
        if (clearance >= 0.35) break
        effective.tilt = Math.max(0, effective.tilt - Math.max(2, (0.48 - clearance) / this.pose.range / RAD))
        update()
      }
    }
  }

  cancel() {
    this.flying = undefined
    this.held = undefined
    this.turn = this.pitch = 0
    this.velocity = { lon: 0, lat: 0 }
    this.zoomTarget = this.pose.range
    this.anchored = undefined
  }

  follow(pose: Pose) {
    this.pose = pose
    this.zoomTarget = pose.range
    this.refresh()
  }

  fly(place: Place, angle?: number, bearing = 0) {
    const available = this.bottomSheet
      ? Math.min(this.width * 0.82, this.height * (this.sheet ? 0.42 : 0.68))
      : Math.min(
          this.sheet ? Math.max(this.width * 0.34, this.width - this.sideInset - 154) : this.width * 0.8,
          this.height * 0.7,
        )
    const range = clamp((this.projection.focal * place.span) / available, MIN_RANGE, this.home * 0.975)
    this.tiltLock = angle !== undefined
    this.move({ ...place, range, bearing, tilt: angle ?? defaultTilt(range) })
  }

  // Fit a set of places on the visible spherical cap. Unlike a flat
  // longitude box this also works across the Pacific or over a pole.
  frame(center: Position, points: Position[]) {
    const { lon, lat } = center
    const basis = unit(lon, lat),
      east = unit(lon + 90, 0),
      north = unit(lon, lat + 90)
    const { width, height } = this.readingArea ?? this
    const kx = this.projection.focal / Math.max(50, width / 2 - 26)
    const ky = this.projection.focal / Math.max(50, height / 2 - 26)
    let range = MIN_RANGE
    for (const point of points) {
      const p = unit(point.lon, point.lat)
      const dot = (v: Vector) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]
      const z = dot(basis)
      const extent = Math.max(Math.abs(dot(east)) * kx, Math.abs(dot(north)) * ky)
      // Depth is range + R*(1-z). Keep every pin both inside the
      // rectangle and slightly in front of the horizon.
      range = Math.max(range, R * (extent - 1 + z), R * (1.09 / Math.max(0.05, z) - 1))
    }
    this.tiltLock = true
    this.move({ lat, lon, range, tilt: 0, bearing: 0 })
  }

  reset() {
    this.tiltLock = false
    this.move({ ...HOME, range: this.home, tilt: 0, bearing: 0 })
  }

  panorama(place: Panorama) {
    this.tiltLock = true
    this.sheet = false
    this.move(panoramaPose(place, this.width / this.height))
  }

  orient(tilt = 0, bearing = 0) {
    if (tilt !== this.pose.tilt) this.tiltLock = true
    this.move({ ...this.pose, tilt, bearing }, 500)
  }

  /** Go to an exact view and keep its tilt when the zoom changes. */
  show(pose: Pose) {
    this.tiltLock = true
    this.move(pose)
    return this.flying!.to
  }

  move(target: Pose, duration?: number) {
    this.cancel()
    const to = {
      lon: wrap(target.lon),
      lat: clamp(target.lat, -89.999, 89.999),
      tilt: clamp(target.tilt, 0, MAX_TILT),
      bearing: wrap(target.bearing),
      range: clamp(target.range, MIN_RANGE, this.far),
    }
    const angle = angular(this.pose, to)
    const lift = Math.max(0, Math.min(this.home, R * angle * 1.25) - Math.max(this.pose.range, to.range))
    const time =
      duration ??
      clamp(
        850 + angular(this.pose, to) * 480 + Math.abs(Math.log(to.range / this.pose.range)) * 180,
        850,
        3300,
      )
    this.flying = {
      from: { ...this.pose },
      to,
      lift,
      start: performance.now(),
      duration: this.reducedMotion ? 0 : time,
    }
  }

  zoomBy(factor: number, anchor?: Pixel) {
    if (this.flying || this.velocity.lon || this.velocity.lat) this.cancel()
    this.lastControl = performance.now()
    this.anchored = anchor
    this.zoomTarget = clamp(this.zoomTarget * factor, MIN_RANGE, this.far)
  }

  // Sample a held button in the same frame that applies the motion. A
  // separate animation loop can queue one last increment after drawing,
  // which then lands on screen after the user has released the button.
  hold(step: (seconds: number) => void, now = performance.now()) {
    const held = { step, last: now + 260 }
    this.held = held
    return () => {
      if (this.held === held) this.held = undefined
    }
  }

  get holding() {
    return !!this.held
  }

  // Queue angular increments, not absolute headings. This keeps rotation
  // continuous across north and lets a held button and zoom work together.
  turnBy(turn: number, pitch: number) {
    if (this.flying || this.velocity.lon || this.velocity.lat) this.cancel()
    this.lastControl = performance.now()
    this.turn += turn
    if (pitch) {
      this.tiltLock = true
      this.pitch = clamp(this.pose.tilt + this.pitch + pitch, 0, MAX_TILT) - this.pose.tilt
    }
  }

  private setRange(range: number, anchor?: Pixel, from = anchor) {
    const before = from && this.projection.pick(from)
    this.pose.range = clamp(range, MIN_RANGE, this.far)
    if (!this.tiltLock) this.pose.tilt = defaultTilt(this.pose.range)
    this.refresh()
    if (before && anchor) this.align(before, anchor)
  }

  private align(before: Position, pixel: Pixel) {
    for (let i = 0; i < 3; i++) {
      const after = this.projection.pick(pixel)
      if (!after) break
      const x = wrap(before.lon - after.lon),
        y = before.lat - after.lat
      if (Math.abs(x) > 75 || Math.abs(y) > 55) break
      this.shift(x, y)
      this.refresh()
      if (Math.abs(x) + Math.abs(y) < 0.00001) break
    }
  }

  private shift(lon: number, lat: number) {
    this.pose.lon = wrap(this.pose.lon + lon)
    this.pose.lat = clamp(this.pose.lat + lat, -89.995, 89.995)
  }

  drag(dx: number, dy: number, origin?: Pixel, after?: Pixel) {
    this.cancel()
    const p = origin && this.projection.pick(origin)
    const a = this.pose.bearing * RAD,
      scale = this.pose.range / this.projection.focal / (R * RAD)
    if (p && after && this.projection.pick(after) && Math.abs(p.lat) < 85) {
      this.align(p, after)
    } else {
      const k = scale / Math.max(0.15, Math.cos(this.pose.lat * RAD))
      this.shift((-dx * Math.cos(a) + dy * Math.sin(a)) * k, (dx * Math.sin(a) + dy * Math.cos(a)) * scale)
      this.refresh()
    }
  }

  inertia(lon: number, lat: number) {
    if (!this.reducedMotion) this.velocity = { lon, lat }
  }

  orbit(dx: number, dy: number) {
    this.cancel()
    this.pose.bearing = wrap(this.pose.bearing + dx * 0.32)
    if (dy) {
      this.pose.tilt = clamp(this.pose.tilt - dy * 0.27, 0, MAX_TILT)
      this.tiltLock = true
    }
    this.refresh()
  }

  pinch(factor: number, pixel: Pixel, rotation: number, from = pixel) {
    this.cancel()
    this.pose.bearing = wrap(this.pose.bearing - rotation)
    this.setRange(this.pose.range * factor, pixel, from)
    this.zoomTarget = this.pose.range
  }

  // Start loading as soon as the view is predictable. Easing the height
  // or moving a sheet must not suspend the queue with every new DEM.
  readyForTiles(now: number) {
    if (this.flying || this.reducedMotion) return true
    if (
      this.held ||
      this.velocity.lon ||
      this.velocity.lat ||
      (this.autoSpin && !this.sheet && this.pose.range > 2000)
    )
      return false
    if (!this.turn && !this.pitch && this.pose.range === this.zoomTarget) return true
    return (
      now - this.lastControl > 90 &&
      Math.abs(Math.log(this.zoomTarget / this.pose.range)) < 0.06 &&
      Math.abs(this.turn) + Math.abs(this.pitch) < 1
    )
  }

  private targetHeight(km: number, range: number) {
    return km * reliefScale(range, this.projection.prominence) * (1 - smooth(1200, 8500, range))
  }

  setTerrainElevation(km: number) {
    this.destinationHeight = this.targetHeight(km, this.pose.range)
  }

  private framing() {
    const slim = this.bottomSheet
    const area = this.sheet ? this.readingArea : undefined
    const dx = area ? area.x - this.width / 2 : this.sheet && !slim ? (this.sideInset - 50) / 2 : 0
    const dy = area
      ? area.y - this.height / 2
      : slim
        ? this.sheet && !this.peeking
          ? 26 - Math.min(this.height * 0.22, 210)
          : -33
        : 0
    return { dx, dy }
  }

  destination(pose: Pose, km: number) {
    const view = new Projection()
    view.prominence = this.projection.prominence
    const { dx, dy } = this.framing()
    view.update(pose, this.width, this.height, dx, dy, this.targetHeight(km, pose.range))
    return view
  }

  tick(now: number, dt: number) {
    let dirty = false
    const pose = this.pose,
      f = this.flying
    const easing = this.reducedMotion ? 1 : 1 - Math.exp(-dt / 110)
    const adjust = (a: number, b: number) => (Math.abs(a - b) < 0.08 ? b : mix(a, b, easing))
    const { dx, dy } = this.framing()
    if (this.offset.x !== dx || this.offset.y !== dy) {
      this.offset = { x: adjust(this.offset.x, dx), y: adjust(this.offset.y, dy) }
      dirty = true
    }
    if (f) {
      const t = f.duration === 0 ? 1 : clamp((now - f.start) / f.duration, 0, 1)
      const value = smooth(0, 1, t)
      const center = arc(f.from, f.to, value)
      const range =
        Math.exp(mix(Math.log(f.from.range), Math.log(f.to.range), value)) +
        Math.sin(value * Math.PI) * f.lift
      const tilt = mix(f.from.tilt, f.to.tilt, value)
      const bearing = wrap(f.from.bearing + wrap(f.to.bearing - f.from.bearing) * value)
      this.pose = { ...center, range, bearing, tilt }
      if (t >= 1) {
        this.pose = f.to
        this.flying = undefined
        this.zoomTarget = f.to.range
      }
      dirty = true
    } else {
      const held = this.held
      const repeating = held && now > held.last
      if (repeating) {
        held.step(Math.min(100, now - held.last) / 1000)
        held.last = now
      }
      if (this.turn || this.pitch) {
        const ratio = this.reducedMotion || repeating ? 1 : 1 - Math.exp(-dt / 67)
        const consume = (a: number) => (Math.abs(a) < 0.015 ? a : a * ratio)
        const turn = consume(this.turn),
          pitch = consume(this.pitch)
        this.turn -= turn
        this.pitch -= pitch
        pose.bearing = wrap(pose.bearing + turn)
        pose.tilt = clamp(pose.tilt + pitch, 0, MAX_TILT)
        dirty = true
      }
      if (pose.range !== this.zoomTarget) {
        const delta = Math.log(this.zoomTarget / pose.range)
        const ratio = this.reducedMotion ? 1 : 1 - Math.exp(-dt / 105)
        const next =
          repeating || Math.abs(delta) < 0.0008 ? this.zoomTarget : pose.range * Math.exp(delta * ratio)
        this.setRange(next, this.anchored)
        dirty = true
      }
      if (this.velocity.lon || this.velocity.lat) {
        const k = Math.exp(-dt / 245)
        this.shift(this.velocity.lon * dt, this.velocity.lat * dt)
        this.velocity.lon *= k
        this.velocity.lat *= k
        if (Math.hypot(this.velocity.lon, this.velocity.lat) * 1e6 < pose.range * 0.035)
          this.velocity = { lon: 0, lat: 0 }
        dirty = true
      } else if (this.autoSpin && !this.sheet && pose.range > 2000) {
        this.shift(0.00095 * dt * smooth(2000, 11000, pose.range), 0)
        dirty = true
      }
    }
    if (this.altitude !== this.destinationHeight) {
      this.altitude =
        Math.abs(this.altitude - this.destinationHeight) < 0.001
          ? this.destinationHeight
          : mix(this.altitude, this.destinationHeight, easing)
      dirty = true
    }
    if (dirty) this.refresh()
    return dirty
  }
}
